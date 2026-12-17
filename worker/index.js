const safetyHeaders={"X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Permissions-Policy":"camera=(), microphone=(), geolocation=()"};
const pagePolicy="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...safetyHeaders}});
// Reconcile by primary key, not row count: equal counts can hide missing seeds.
async function reconcile(env,table,seed,key,insert){
 if(!env.DB)throw Error("Database binding not available");
 const query=()=>env.DB.prepare("SELECT payload FROM "+table+" ORDER BY id").all();
 const first=await query(), present=new Map(first.results.map(({payload})=>{const row=JSON.parse(payload);return [key(row),row]}));
 const missing=seed.filter(r=>!present.has(key(r)));
 for(let i=0;i<missing.length;i+=50)await env.DB.batch(missing.slice(i,i+50).map(insert));
 const rows=missing.length?(await query()).results.map(r=>JSON.parse(r.payload)):[...present.values()];
 // Never overwrite reviewed database rows. Explicitly detect missing rows.
 const ids=new Set(rows.map(key));
 if(seed.some(r=>!ids.has(key(r))))throw Error("Seed reconciliation incomplete: "+table);
 return rows;
}
const records=env=>reconcile(env,"procurement",SEED,r=>r.id,r=>env.DB.prepare("INSERT OR IGNORE INTO procurement(id,payload,agency,period,amount) VALUES(?,?,?,?,?)").bind(r.id,JSON.stringify(r),r.agency,r.period,r.amount));
const intelligence=env=>reconcile(env,"intelligence",INTELLIGENCE.records,r=>r.kind+":"+r.id,r=>env.DB.prepare("INSERT OR IGNORE INTO intelligence(id,kind,payload) VALUES(?,?,?)").bind(r.kind+":"+r.id,r.kind,JSON.stringify(r)));
const cases=env=>reconcile(env,"official_cases",CASES.records,r=>r.id,r=>env.DB.prepare("INSERT OR IGNORE INTO official_cases(id,payload) VALUES(?,?)").bind(r.id,JSON.stringify(r)));
export default {
 async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path==="/api/pilot/submit")return pilotSubmit(request,env);
  if(path==="/mcp")return feedMcp(request,env);
  if(request.method!=="GET"&&request.method!=="HEAD")return new Response("Method not allowed",{status:405});
  if(path==="/api/pilot/status")return json(await pilotStatus(env));
  if(path==="/api/diversity")return json(DIVERSITY);
  if(path==="/api/sqb")return json(SQB);
  if(path==="/api/validation")return json(await evidenceValidation(env));
  if(path==="/api/trends")return json(await historicalTrends(env));
  if(path==="/api/relationships"){const v=await relationshipStudy(env,new URL(request.url));return json(v,v.error?400:200)}
  if(path==="/api/search")return json(await unifiedSearch(env,new URL(request.url)));
  if(path==="/api/archive/status"){try{return json(await archiveStatus(env))}catch{return json({storage:"snapshot",rows:0,expected:NAVOIYURAN.records.length})}}
  if(path==="/api/archive/export")return json(NAVOIYURAN);
  if(path==="/api/archive"){
   try{return json(await archiveDatabasePage(env,new URL(request.url)))}catch{}
   const data=NAVOIYURAN,meta=data.metadata,url=new URL(request.url),q=(url.searchParams.get("q")||"").slice(0,200).toLowerCase(),period=url.searchParams.get("period")||"";
   const matched=data.records.filter(r=>(!period||r.period===period)&&(!q||[r.item,r.lot,r.corporateSupplier,r.method].some(v=>String(v||"").toLowerCase().includes(q))));
   const page=Math.max(1,Math.min(Math.max(1,Math.ceil(matched.length/25)),Math.floor(Number(url.searchParams.get("page"))||1)));
   const groups=new Map();for(const r of matched){if(!r.corporateSupplier)continue;const g=groups.get(r.corporateSupplier)||{name:r.corporateSupplier,count:0,amount:0};g.count++;g.amount+=r.amount;groups.set(g.name,g)}
   return json({storage:"snapshot",count:matched.length,overall:data.records.length,amount:matched.reduce((a,r)=>a+r.amount,0),corporateCount:matched.filter(r=>r.corporateSupplier).length,periods:[...new Set(data.records.map(r=>r.period))].sort(),page,pageSize:25,rows:matched.sort((a,b)=>b.date.localeCompare(a.date)||a.lot.localeCompare(b.lot)).slice((page-1)*25,page*25).map(r=>({...r,contractDate:r.date,source:meta.source+"#page="+r.sourcePage})),suppliers:[...groups.values()].sort((a,b)=>b.amount-a.amount).slice(0,20),inventory:[{period:meta.period,source:meta.source,sha256:meta.sha256,imported:meta.accepted,excluded:meta.excluded}],metadata:meta})
  }
  if(path==="/api/evidence"){
   const url=new URL(request.url),q=(url.searchParams.get("q")||"").toLowerCase().slice(0,200),year=url.searchParams.get("year")||"";
   const all=EVIDENCE.registry.filter(r=>(!year||String(r.year)===year)&&(!q||[r.organization,r.decision,r.category].some(v=>String(v||"").toLowerCase().includes(q))));
   const page=Math.max(1,Math.min(Math.max(1,Math.ceil(all.length/25)),Math.floor(Number(url.searchParams.get("page"))||1)));
   return json({metadata:EVIDENCE.metadata,registryCount:EVIDENCE.registry.length,count:all.length,page,pageSize:25,rows:all.slice((page-1)*25,page*25),lots:EVIDENCE.lots,matchedModelLabels:0,yearCounts:Object.fromEntries([2024,2025].map(y=>[y,EVIDENCE.registry.filter(r=>r.year===y).length]))})
  }
  if(path==="/api/bank-disclosures"){
   let all,storage;try{all=await records(env);storage="database"}catch{all=SEED;storage="snapshot"}
   const bank=all.filter(r=>r.id.startsWith("TURON-"));
   const url=new URL(request.url),q=(url.searchParams.get("q")||"").slice(0,200).toLowerCase(),period=url.searchParams.get("period")||"";
   const matched=bank.filter(r=>(!period||r.period===period)&&(!q||[r.item,r.lot,r.corporateSupplier,r.method].some(v=>String(v||"").toLowerCase().includes(q))));
   const page=Math.max(1,Math.min(Math.max(1,Math.ceil(matched.length/25)),Math.floor(Number(url.searchParams.get("page"))||1)));
   const groups=new Map();for(const r of matched){if(!r.corporateSupplier)continue;const g=groups.get(r.corporateSupplier)||{name:r.corporateSupplier,count:0,amount:0};g.count++;g.amount+=r.amount;groups.set(g.name,g)}
   return json({storage,count:matched.length,overall:bank.length,amount:matched.reduce((a,r)=>a+r.amount,0),corporateCount:matched.filter(r=>r.corporateSupplier).length,periods:[...new Set(bank.map(r=>r.period))].sort(),page,pageSize:25,rows:matched.sort((a,b)=>b.contractDate.localeCompare(a.contractDate)||a.lot.localeCompare(b.lot)).slice((page-1)*25,page*25),suppliers:[...groups.values()].sort((a,b)=>b.amount-a.amount).slice(0,20),inventory:CATALOG.filter(r=>r.id.startsWith("TURON-"))})
  }
  if(path==="/api/risk-study"){
   try{const [i,r]=await Promise.all([intelligence(env),records(env)]);return json(riskStudy(r,i,await currentContext(env),"database"))}catch{return json(riskStudy(SEED,INTELLIGENCE.records,EXTERNAL_CONTEXT,"snapshot"))}
  }
  if(path==="/api/external-context")return json(await currentContext(env));
  if(path==="/api/cbu-feed")return json(await cbuFeed(env));
  if(path==="/api/quality"){
   try{const [i,c,r]=await Promise.all([intelligence(env),cases(env),records(env)]);return json(qualityStudy(r,i,c,CATALOG,"database"))}
   catch(error){return json(qualityStudy(SEED,INTELLIGENCE.records,CASES.records,CATALOG,"snapshot"))}
  }
  if(path==="/api/model-study"){
   try{const [i,c,r]=await Promise.all([intelligence(env),cases(env),records(env)]);return json({...modelStudy(i,c,r),storage:"database"})}
   catch(error){console.error("OpenLens model database unavailable",String(error));return json({...modelStudy(INTELLIGENCE.records,CASES.records,SEED),storage:"snapshot"})}
  }
  if(path==="/api/cases"){
   try{return json({records:await cases(env),metadata:CASES.metadata,storage:"database"})}
   catch(error){console.error("OpenLens case database unavailable",String(error));return json({...CASES,storage:"snapshot",warning:"Database unavailable; curated snapshot."})}
  }
  if(path==="/api/intelligence"){
   try{return json({records:await intelligence(env),metadata:INTELLIGENCE.metadata,storage:"database"})}
   catch(error){console.error("OpenLens intelligence database unavailable",String(error));return json({...INTELLIGENCE,storage:"snapshot",warning:"Database unavailable; curated snapshot."})}
  }
  if(path==="/api/reports")return json({reports:CATALOG});
  if(path==="/api/records"){
   try{return json({records:await records(env),storage:"database",dataset:"2026-12-15"})}
   catch(error){console.error("OpenLens database unavailable",String(error));return json({records:SEED,storage:"snapshot",dataset:"2026-12-15",warning:"Database unavailable; showing curated snapshot."})}
  }
  if(path==="/downloads/study-results.json"||path==="/downloads/review-results.json"){const name=path.split("/").pop();return new Response(request.method==="HEAD"?null:ASSETS["/"+name],{headers:{"Content-Type":"application/json; charset=utf-8","Content-Disposition":'attachment; filename="'+name+'"',"X-Content-Type-Options":"nosniff","Cache-Control":"no-cache"}})}
  const key=path==="/"?"/index.html":path,body=ASSETS[key];
  if(key==="/OpenLens-Study.pdf"||key==="/OpenLens-Replication.zip"||key==="/OpenLens-Agreement-Replication.zip"||key==="/OpenLens-Review.zip"){
   const pdf=key.endsWith(".pdf");
   return new Response(request.method==="HEAD"?null:Uint8Array.from(atob(body),v=>v.charCodeAt(0)),{headers:{"Content-Type":pdf?"application/pdf":"application/zip","Content-Disposition":(pdf?"inline":"attachment")+'; filename="'+key.slice(1)+'"',...safetyHeaders}});
  }
  if(typeof body!=="string")return new Response("Not found",{status:404});
  return new Response(request.method==="HEAD"?null:body,{headers:{"Content-Type":key.endsWith(".js")?"application/javascript; charset=utf-8":key.endsWith(".css")?"text/css; charset=utf-8":key.endsWith(".json")?"application/json; charset=utf-8":"text/html; charset=utf-8","Cache-Control":"no-cache",...safetyHeaders,...(key.endsWith(".html")?{"Content-Security-Policy":pagePolicy}:{})}});
 }
};
