// Public CBU disclosure feed. No caller-supplied URLs, keys or credentials.
const CBU_URL="https://cbu.uz/upload/open_data/0054/4-009-0054_eng.json";
const CBU_PAGE="https://cbu.uz/en/services/open_data/portal/";
const DAY=86400000, RETRY=3600000, MAX_BYTES=2*1024*1024;
const compact=v=>String(v??"").replace(/\s+/g," ").trim();
function normalizeCBU(raw){
 if(!Array.isArray(raw)||!raw.length||raw.length>20000)throw Error("Unexpected feed shape");
 const valid=[], counts=new Map();let summary=0,invalid=0;
 const keys=["LotRaqami","Predmeti","Kategoriyasi","ShartnomaRaqamiVaSanasi","XaridAmalgaOshirilganQiymatmingsomda"];
 for(const r of raw){
  if(!r||keys.some(k=>!Object.hasOwn(r,k)))throw Error("Unexpected feed columns");
  const lot=compact(r.LotRaqami);
  if(lot==="0"||!lot){summary++;continue}
  counts.set(lot,(counts.get(lot)||0)+1);
  let match=compact(r.ShartnomaRaqamiVaSanasi).match(/(?:^|\D)(\d{2})[.,](\d{2})[.,](20\d{2})(?!\d)/);
  const original=compact(r.XaridAmalgaOshirilganQiymatmingsomda);
  const amount=Math.round(Number(original)*100000)/100;
  if((typeof r.LotRaqami==="number"&&!Number.isSafeInteger(r.LotRaqami))||!/^\d{10,17}$/.test(lot)||!compact(r.Predmeti)||!match||!/^\d+(?:\.\d+)?$/.test(original)||!Number.isFinite(amount)||amount<=0||amount>Number.MAX_SAFE_INTEGER/100){invalid++;continue}
  const date=match[3]+"-"+match[2]+"-"+match[1];
  if(!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date){invalid++;continue}
  valid.push({lot,date,item:compact(r.Predmeti).slice(0,500),category:compact(r.Kategoriyasi).slice(0,300),amount,sourceAmountThousandUZS:original});
 }
 const records=valid.filter(r=>counts.get(r.lot)===1).sort((a,b)=>a.date.localeCompare(b.date)||a.lot.localeCompare(b.lot));
 const conflicting=valid.length-records.length;
 if(records.length<1)throw Error("No valid unique lots");
 return {source:CBU_URL,sourcePage:CBU_PAGE,sourceRows:raw.length,summary,invalid,conflicting,records};
}
async function fetchCBU(fetcher=fetch){
 const res=await fetcher(CBU_URL,{redirect:"error",signal:AbortSignal.timeout(12000),headers:{Accept:"application/json"}});
 if(!res.ok||!res.body)throw Error("Feed HTTP "+res.status);
 const reader=res.body.getReader();let len=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;len+=value.length;if(len>MAX_BYTES)throw Error("Feed exceeds size limit");chunks.push(value)}}finally{await reader.cancel().catch(()=>{})}
 const bytes=new Uint8Array(len);let i=0;for(const b of chunks){bytes.set(b,i);i+=b.length}
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
 return {...normalizeCBU(JSON.parse(new TextDecoder().decode(bytes))),sha256:digest,checkedAt:new Date().toISOString()};
}
async function cbuFeed(env,{fetcher=fetch,now=Date.now()}={}){
 const fallback={...CBU_SEED,storage:"bundled snapshot",refreshStatus:"database unavailable",lastAttempt:null,nextCheck:null};
 if(!env.DB)return fallback;
 const db=env.DB,id="central-bank-0054";
 try{
  await db.prepare("INSERT OR IGNORE INTO public_feed_cache(id,payload,next_check,last_attempt,status) VALUES(?,?,?,?,?)").bind(id,JSON.stringify(CBU_SEED),0,null,"seeded").run();
  const read=()=>db.prepare("SELECT payload,next_check,last_attempt,status FROM public_feed_cache WHERE id=?").bind(id).first();
  let row=await read();
  if(row.next_check<=now){
   const lease=now+RETRY;
   const claim=await db.prepare("UPDATE public_feed_cache SET next_check=?,last_attempt=?,status=? WHERE id=? AND next_check<=?").bind(lease,now,"checking",id,now).run();
   if(claim.meta?.changes===1){
    try{
     const next=await fetchCBU(fetcher),prior=JSON.parse(row.payload);
     if(next.records.length<prior.records.length*.7)throw Error("Coverage drop requires review");
     const same=next.sha256===prior.sha256;
     await db.prepare("UPDATE public_feed_cache SET payload=?,next_check=?,status=? WHERE id=? AND next_check=?").bind(JSON.stringify(next),now+DAY,same?"unchanged":"updated",id,lease).run();
    }catch(e){
     console.warn("CBU source refresh failed",String(e).slice(0,300));
     await db.prepare("UPDATE public_feed_cache SET status=? WHERE id=? AND next_check=?").bind("refresh failed; last good data retained",id,lease).run();
    }
   }
   row=await read();
  }
  return {...JSON.parse(row.payload),storage:"database",refreshStatus:row.status,lastAttempt:row.last_attempt?new Date(row.last_attempt).toISOString():null,nextCheck:new Date(row.next_check).toISOString()};
 }catch(e){console.warn("CBU database unavailable",String(e).slice(0,200));return fallback}
}
