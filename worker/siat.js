const SIAT_URL="https://api.siat.stat.uz/media/uploads/sdmx/sdmx_data_1286.json";
const SIAT_CACHE_ID="siat-1286-monthly";
function parseSiatBytes(bytes){
 if(!bytes.length||bytes.length>MAX_BYTES)throw Error("Invalid SIAT file size");
 const raw=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
 if(!Array.isArray(raw)||raw.length!==1||!Array.isArray(raw[0].data)||!Array.isArray(raw[0].metadata))throw Error("Unexpected SIAT structure");
 const indicator=raw[0].metadata.find(x=>x.name_en==="Indicator identification number (code)")?.value_en;
 const unit=raw[0].metadata.find(x=>x.name_en==="Unit of measurement")?.value_en;
 if(indicator!=="1.11.01.0002"||unit!=="Percent")throw Error("Unexpected SIAT indicator or unit");
 const seen=new Set(),categories=[];
 for(const r of raw[0].data){
  const code=String(r.Code??"");if(!code||seen.has(code)||typeof r.Klassifikator_en!=="string")throw Error("Invalid or duplicate category");seen.add(code);
  const points=Object.entries(r).filter(([k])=>/^20\d\d-[MМ](0[1-9]|1[0-2])$/.test(k)).map(([k,v])=>[k.slice(0,4)+"-"+k.slice(-2),v]).sort(([a],[b])=>a.localeCompare(b));
  if(!points.length||new Set(points.map(p=>p[0])).size!==points.length||points.some(p=>typeof p[1]!=="number"||!Number.isFinite(p[1])||p[1]<=0||p[1]>=1000))throw Error("Invalid SIAT time series");
  categories.push({code,name:r.Klassifikator_en.slice(0,300),points});
 }
 if(!categories.some(r=>r.code==="1"))throw Error("Missing composite indicator");
 return {source:SIAT_URL,unit:"index; previous month = 100",categories};
}
async function currentContext(env){
 try{if(env.DB){const row=await env.DB.prepare("SELECT payload FROM public_feed_cache WHERE id=?").bind(SIAT_CACHE_ID).first();if(row){let national=JSON.parse(row.payload);if(national.source===SIAT_URL&&Array.isArray(national.categories))return {...EXTERNAL_CONTEXT,national}}}}catch{}
 return EXTERNAL_CONTEXT;
}
async function siatStatus(env){
 const c=await currentContext(env),n=c.national;
 return {source:n.source,sha256:n.sha256,checkedAt:n.checkedAt||c.collectedAt,categories:n.categories.length,observations:n.categories.reduce((s,r)=>s+r.points.length,0),latest:n.categories.find(r=>r.code==="1")?.points.at(-1)?.[0],acquisition:n.acquisition||"bundled official snapshot"};
}
async function acceptSiat(env,base64){
 if(typeof base64!=="string"||base64.length>2796204||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64))throw Error("Invalid encoded SIAT file");
 const bytes=Uint8Array.from(atob(base64),x=>x.charCodeAt(0)),parsed=parseSiatBytes(bytes);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
 if(!env.DB)throw Error("Database unavailable");
 const db=env.DB,now=Date.now();
 await db.prepare("INSERT OR IGNORE INTO public_feed_cache(id,payload,next_check,last_attempt,status) VALUES(?,?,?,?,?)").bind(SIAT_CACHE_ID,JSON.stringify(EXTERNAL_CONTEXT.national),0,null,"seeded").run();
 const row=await db.prepare("SELECT payload,next_check,last_attempt,status FROM public_feed_cache WHERE id=?").bind(SIAT_CACHE_ID).first(),prior=JSON.parse(row.payload);
 const map=new Map(parsed.categories.map(x=>[x.code,new Set(x.points.map(p=>p[0]))]));
 if(prior.categories.some(r=>!map.has(r.code)||r.points.some(p=>!map.get(r.code).has(p[0]))))throw Error("SIAT coverage regression; review required");
 const next={...parsed,sha256:digest,checkedAt:new Date(now).toISOString(),acquisition:"owner-authorized external source copy"};
 const result=await db.prepare("UPDATE public_feed_cache SET payload=?,next_check=?,last_attempt=?,status=? WHERE id=? AND payload=?").bind(JSON.stringify(next),now+DAY,now,digest===prior.sha256?"external unchanged":"external updated",SIAT_CACHE_ID,row.payload).run();
 if(result.meta?.changes!==1)throw Error("Concurrent SIAT update; re-read and retry");
 return siatStatus(env);
}
