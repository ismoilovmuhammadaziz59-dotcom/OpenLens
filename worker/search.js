// Read-only, source-aware catalog. No cross-dataset monetary aggregations.
async function searchFeed(env,id,seed,valid){
 try{const row=await env.DB.prepare("SELECT payload FROM public_feed_cache WHERE id=?").bind(id).first();const value=JSON.parse(row.payload);if(valid(value))return {value,storage:"database"}}catch{}
 return {value:seed,storage:"snapshot"};
}
async function searchTable(env,table,seed,key){
 try{const rows=(await env.DB.prepare("SELECT payload FROM "+table).all()).results.map(r=>JSON.parse(r.payload));const ids=new Set(rows.map(key));if(seed.every(r=>ids.has(key(r))))return {value:rows,storage:"database"}}catch{}
 return {value:seed,storage:"snapshot"};
}
async function unifiedSearch(env,url){
 const [report,intel,cas,cbu,siat,archive]=await Promise.all([
  searchTable(env,"procurement",SEED,r=>r.id),searchTable(env,"intelligence",INTELLIGENCE.records,r=>r.kind+":"+r.id),searchTable(env,"official_cases",CASES.records,r=>r.id),
  searchFeed(env,"central-bank-0054",CBU_SEED,v=>v.source===CBU_URL&&Array.isArray(v.records)),
  searchFeed(env,SIAT_CACHE_ID,EXTERNAL_CONTEXT.national,v=>v.source===SIAT_URL&&Array.isArray(v.categories)),
  archiveStatus(env).catch(()=>({storage:"snapshot"}))
 ]);
 const catalog=[];
 const add=(kind,id,title,party,date,source,value,unit,extra,storage="snapshot")=>{
  if(typeof source!=="string"||!source.startsWith("https://"))return;
  const displayDate=String(date??"").replace(/^(\d{2})\.(\d{2})\.(20\d{2})$/, "$3-$2-$1");
  const row={kind,id:String(id),title:String(title??id),party:String(party??""),date:displayDate,source,value:typeof value==="number"&&Number.isFinite(value)?value:null,unit:unit||"",storage};
  row.key=archiveNorm([id,title,party,date,extra].join(" "));catalog.push(row);
 };
 for(const r of report.value)add("disclosure",r.lot||r.id,r.item,[r.agency,r.corporateSupplier].filter(Boolean).join(" · "),r.contractDate||r.period,r.source+(r.sourcePage?"#page="+r.sourcePage:""),r.amount,"UZS",r.id+" "+r.method,report.storage);
 for(const r of NAVOIYURAN.records)add("archive",r.lot,r.item,["Navoiyuran",r.corporateSupplier].filter(Boolean).join(" · "),r.date,NAVOIYURAN.metadata.source+"#page="+r.sourcePage,r.amount,"UZS",r.method,archive.storage);
 for(const r of DIVERSITY.records)add("institution",r.id,r.item,r.agency,r.contractDate||r.period,r.source+(r.sourcePage?"#page="+r.sourcePage:""),r.amount,r.unit,[r.kind,r.sourceSheet,r.sourceRow].filter(Boolean).join(" "));
 for(const r of SQB.records)add("sqb",r.lot,r.item,["SQB",r.corporateSupplier].filter(Boolean).join(" · "),r.date,SQB.metadata.source,r.amount,"UZS",r.method+" "+r.sourceSheet+" "+r.sourceRow);
 for(const r of intel.value){
  const date=r.date||r.period||(r.year?String(r.year)+" Q"+r.quarter:""),party=[r.buyer||r.agency,r.supplier].filter(Boolean).join(" · ");
  add(r.kind,r.id,r.item||r.buyer||r.agency,party,date,r.source,r.kind==="reference"?r.price:r.kind==="budget"?null:r.amount,r.kind==="reference"?"UZS / source unit":r.kind==="budget"?"":"UZS",[r.code,r.lot,r.method,r.buyerType].join(" "),intel.storage);
 }
 for(const r of cas.value)add("decision",r.id,r.summary.en,r.party,r.date,r.source,null,"",[r.summary.uz,r.outcome,...(r.lots||[])].join(" "),cas.storage);
 for(const r of EVIDENCE.registry)add("registry",r.decision,r.organization,r.category,r.date||String(r.year),r.source,null,"",r.id);
 for(const r of EVIDENCE.lots)add("legacy",r.lot,r.action,r.publisher,r.published,r.source,null,"",r.id);
 for(const r of cbu.value.records)add("cbu",r.lot,r.item,"Central Bank",r.date,cbu.value.source,r.amount,"UZS",r.category,cbu.storage);
 const reports=new Map(EXTERNAL_CONTEXT.quoteReports.map(r=>[r.id,r.source]));
 for(const r of EXTERNAL_CONTEXT.quotes)add("quote",r.id,r.item,"UZEX",r.lastTradeEnd,reports.get(r.report)+"#page="+r.page,r.quote,"UZS / source quotation unit","market quote");
 for(const r of EXTERNAL_CONTEXT.audits)add("audit",r.id,r.period,r.publisher,r.published,r.source,null,"",r.metrics.map(m=>m.label).join(" "));
 for(const r of siat.value.categories)for(const [date,value] of r.points)add("cpi",r.code+"@"+date,r.name,"Uzbekistan",date,siat.value.source,value,"index (previous month = 100)",r.code,siat.storage);
 for(const r of EXTERNAL_CONTEXT.regional)for(const [date,value] of r.points)add("cpi",r.id+"@"+date,r.title,r.region,date,r.source,value,"index (previous month = 100)",r.region);
 const q=archiveNorm((url.searchParams.get("q")||"").slice(0,200)),terms=q.split(" ").filter(Boolean),kind=url.searchParams.get("kind")||"",year=url.searchParams.get("year")||"";
 const years=[...new Set(catalog.map(r=>r.date.match(/^20\d\d/)?.[0]).filter(Boolean))].sort().reverse();
 const base=catalog.filter(r=>(!year||r.date.startsWith(year))&&terms.every(t=>r.key.includes(t)));
 const facets={};for(const r of base)facets[r.kind]=(facets[r.kind]||0)+1;
 const kinds=[...new Set(catalog.map(r=>r.kind))];
 const matched=base.filter(r=>!kind||r.kind===kind).sort((a,b)=>Number(archiveNorm(b.id)===q)-Number(archiveNorm(a.id)===q)||b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
 const page=Math.max(1,Math.min(Math.max(1,Math.ceil(matched.length/25)),Math.floor(Number(url.searchParams.get("page"))||1)));
 return {totalIndexed:catalog.length,count:matched.length,page,pageSize:25,kinds,years,facets,rows:matched.slice((page-1)*25,page*25).map(({key,...r})=>r),storage:{disclosure:report.storage,intelligence:intel.storage,decisions:cas.storage,archive:archive.storage,cbu:cbu.storage,siat:siat.storage},note:"Mixed source observations; not a count of unique contracts or evidence of wrongdoing."};
}
