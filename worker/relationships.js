// Source-scoped, exact organization labels only. No entity resolution or findings of misconduct.
const relSources=["navoiyuran","sqb","turon","dxmap"];
const relLegal=s=>/\b(?:MCHJ|LLC|AJ|ATB|DM|DUK|UK|XK|OK|QK|MAS.ULIYATI CHEKLANGAN JAMIYAT)\b|(?:^|\s|")(?:(?:ООО|МЧЖ|АО|АТБ|ГУП|МУП))(?=\s|"|$)/iu.test(s||"")&&!/\b(?:YTT|IP)\b|(?:^|\s)(?:ЯТТ|ИП)(?=\s|$)/iu.test(s||"");
function relMoney(rows){return rows.reduce((s,r)=>s+r.amount,0)}
async function relRows(env,source){
 if(source==="navoiyuran")return {storage:"reviewed snapshot",rows:NAVOIYURAN.records.map(r=>({id:r.lot,buyer:"Navoiyuran",supplier:r.corporateSupplier,date:r.date,period:r.period,amount:r.amount,method:r.method,item:r.item,source:NAVOIYURAN.metadata.source+"#page="+r.sourcePage}))};
 if(source==="sqb")return {storage:"reviewed snapshot",rows:SQB.records.map(r=>({id:r.lot,buyer:"SQB",supplier:r.corporateSupplier,date:r.date,period:r.period,amount:r.amount,method:r.method,item:r.item,source:SQB.metadata.source}))};
 if(source==="turon"){const x=await searchTable(env,"procurement",SEED,r=>r.id);return {storage:x.storage,rows:x.value.filter(r=>r.id.startsWith("TURON-")).map(r=>({id:r.lot,buyer:r.agency,supplier:r.corporateSupplier,date:r.contractDate,period:r.period,amount:r.amount,method:r.method,item:r.item,source:r.source}))}}
 const x=await searchTable(env,"intelligence",INTELLIGENCE.records,r=>r.kind+":"+r.id);return {storage:x.storage,rows:x.value.filter(r=>r.kind==="contract"&&r.buyer&&r.date).map(r=>({id:r.id,buyer:r.buyer,supplier:relLegal(r.supplier)?r.supplier:null,date:r.date,period:r.date.slice(0,4)+" Q"+Math.ceil(Number(r.date.slice(5,7))/3),amount:r.amount,method:r.method,item:null,source:r.source}))};
}
async function relationshipStudy(env,url){
 const source=url.searchParams.get("dataset")||"navoiyuran",role=url.searchParams.get("role")==="supplier"?"supplier":"buyer",period=url.searchParams.get("period")||"";
 if(!relSources.includes(source))return {error:"Unknown source"};
 const data=await relRows(env,source),all=data.rows.filter(r=>typeof r.id==="string"&&r.id&&r.buyer&&Number.isFinite(r.amount)&&r.amount>0);
 const periods=[...new Set(all.map(r=>r.period).filter(Boolean))].sort();
 if(period&&!periods.includes(period))return {error:"Unknown period"};
 const rows=all.filter(r=>!period||r.period===period),named=rows.filter(r=>r.supplier);
 const groups=riskGroup(rows.filter(r=>r[role]),r=>r[role]);
 const allOrgs=[...groups].map(([name,v])=>({name,count:v.length,amount:relMoney(v)})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name));
 const q=archiveNorm((url.searchParams.get("q")||"").slice(0,200)),found=allOrgs.filter(r=>archiveNorm(r.name).includes(q));
 const page=Math.max(1,Math.min(Math.max(1,Math.ceil(found.length/25)),Math.floor(Number(url.searchParams.get("page"))||1)));
 const chosen=(url.searchParams.get("name")||"").slice(0,500);
 const name=groups.has(chosen)?chosen:found[(page-1)*25]?.name||null;
 const profileRows=name?groups.get(name):[],counterRole=role==="buyer"?"supplier":"buyer";
 const linked=profileRows.filter(r=>r[counterRole]),knownValue=relMoney(linked);
 const counterparties=[...riskGroup(linked,r=>r[counterRole])].map(([name,v])=>({name,count:v.length,amount:relMoney(v),share:knownValue?relMoney(v)/knownValue:null})).sort((a,b)=>b.count-a.count||b.amount-a.amount||a.name.localeCompare(b.name));
 const profile= name?{name,count:profileRows.length,amount:relMoney(profileRows),linkedCount:linked.length,linkedValue:knownValue,counterpartyCount:counterparties.length,repeatCounterparties:counterparties.filter(x=>x.count>=2).length,knownHHI:knownValue?counterparties.reduce((s,r)=>s+r.share*r.share,0):null,counterparties:counterparties.slice(0,25),history:[...riskGroup(profileRows,r=>r.period)].map(([period,v])=>({period,count:v.length,amount:relMoney(v)})).sort((a,b)=>a.period.localeCompare(b.period)),recent:[...profileRows].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)).slice(0,25)}:null;
 // For every row use same-source, same-period + method peer values, excluding itself.
 // Log-scale robust deviation of total contract size, NOT an item-level price comparison.
 const screened=[];
 let eligible=0;
 for(const cohort of riskGroup(rows.filter(r=>r.method&&r.period),r=>JSON.stringify([r.period,r.method])).values()){
  if(cohort.length<21)continue;
  // Sorted log values; efficient leave-one-out median, MAD computed around that median; cache the at most 3 distinct medians.
  const logs=cohort.map(r=>Math.log10(r.amount)).sort((a,b)=>a-b),m=logs.length-1;
  const medianWithout=(sorted,excluded)=>{let x=(m-1)>>1,y=m>>1;return (sorted[x+(x>=excluded?1:0)]+sorted[y+(y>=excluded?1:0)])/2};
  const cache=new Map();
  for(const r of cohort){
   const v=Math.log10(r.amount),idx=logs.indexOf(v),med=medianWithout(logs,idx);
   let dev=cache.get(med);if(!dev){dev=logs.map(x=>Math.abs(x-med)).sort((a,b)=>a-b);cache.set(med,dev)}
   const mad=medianWithout(dev,dev.indexOf(Math.abs(v-med)));if(!(mad>0))continue;
   eligible++;const z=.67448975*(v-med)/mad;
   if(z>3.5)screened.push({id:r.id,amount:r.amount,method:r.method,period:r.period,peerMedian:10**med,peerCount:m,score:z,source:r.source});
  }
 }
 screened.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 return {dataset:source,storage:data.storage,periods,selection:{role,period,name},coverage:{rows:rows.length,namedRows:named.length,buyers:new Set(rows.map(r=>r.buyer)).size,suppliers:new Set(named.map(r=>r.supplier)).size,repeatPairs:[...riskGroup(named,r=>JSON.stringify([r.buyer,r.supplier])).values()].filter(v=>v.length>=2).length},organizations:found.slice((page-1)*25,page*25),orgCount:found.length,page,pageSize:25,profile,screening:{eligible,flagged:screened.length,rows:screened.slice(0,25),threshold:3.5,minPeers:20},limitations:{identity:"Exact source labels only; no tax identifier or fuzzy cross-source matching. Unnamed and individual suppliers are excluded from relationship edges.",scope:"Each source is separate. Not a national or market-wide total. Supplier shares use only disclosed corporate names.",screening:"Same source, reporting quarter and procurement method; leave-one-out robust log total-value score. Not comparable unit prices, audit findings or proof of misconduct."}};
}
