// Immutable, source-versioned archive. Fixed reviewed seed only; no client-supplied writes.
const archiveNorm=v=>String(v??"").normalize("NFKC").toLowerCase().replace(/[‘’ʻʼ`´]/g,"'").replace(/\s+/g," ").trim();
const archiveHash=()=>NAVOIYURAN.metadata.sha256;
async function archiveStatus(env){
 if(!env.DB)return {storage:"snapshot",rows:0,expected:NAVOIYURAN.records.length};
 const result=await env.DB.prepare("SELECT COUNT(*) AS n FROM procurement_archive WHERE snapshot=?").bind(archiveHash()).first();
 return {storage:Number(result.n)===NAVOIYURAN.records.length?"database":"snapshot",rows:Number(result.n),expected:NAVOIYURAN.records.length};
}
async function seedArchive(env){
 const before=await archiveStatus(env);if(before.storage==="database")return before;
 if(!env.DB)throw Error("Archive database unavailable");
 const insert="INSERT OR IGNORE INTO procurement_archive(snapshot,lot,period,date,amount,supplier,search_text,payload) SELECT ?,json_extract(value,'$.lot'),json_extract(value,'$.period'),json_extract(value,'$.date'),json_extract(value,'$.amount'),json_extract(value,'$.corporateSupplier'),json_extract(value,'$.searchText'),json_extract(value,'$.payload') FROM json_each(?)";
 const statements=[];
 for(let i=0;i<NAVOIYURAN.records.length;i+=100){
  const rows=NAVOIYURAN.records.slice(i,i+100).map(r=>({...r,searchText:archiveNorm([r.lot,r.item,r.corporateSupplier,r.method].join(" ")),payload:JSON.stringify(r)}));
  statements.push(env.DB.prepare(insert).bind(archiveHash(),JSON.stringify(rows)));
 }
 // Limited network calls; never update or delete previous source versions.
 for(let i=0;i<statements.length;i+=12)await env.DB.batch(statements.slice(i,i+12));
 const after=await archiveStatus(env);
 if(after.storage!=="database")throw Error("Archive reconciliation incomplete");
 return after;
}
function archiveResult(meta,count,page,amount,corporateCount,rows,suppliers,storage){
 return {storage,count,overall:NAVOIYURAN.records.length,amount,corporateCount,periods:[...new Set(NAVOIYURAN.records.map(r=>r.period))].sort(),page,pageSize:25,rows:rows.map(r=>({...r,contractDate:r.date,source:meta.source+"#page="+r.sourcePage})),suppliers,inventory:[{period:meta.period,source:meta.source,sha256:meta.sha256,imported:meta.accepted,excluded:meta.excluded}],metadata:meta};
}
async function archiveDatabasePage(env,url){
 const state=await seedArchive(env);if(state.storage!=="database")throw Error("Archive not available");
 const q=archiveNorm((url.searchParams.get("q")||"").slice(0,200)),period=url.searchParams.get("period")||"",args=[archiveHash(),period,period,q,q];
 const where="snapshot=? AND (?='' OR period=?) AND (?='' OR instr(search_text,?)>0)";
 const summary=await env.DB.prepare("SELECT COUNT(*) AS n,COALESCE(SUM(amount),0) AS total,COUNT(supplier) AS named FROM procurement_archive WHERE "+where).bind(...args).first();
 const page=Math.max(1,Math.min(Math.max(1,Math.ceil(summary.n/25)),Math.floor(Number(url.searchParams.get("page"))||1)));
 const [rows,groups]=await Promise.all([
  env.DB.prepare("SELECT payload FROM procurement_archive WHERE "+where+" ORDER BY date DESC,lot LIMIT 25 OFFSET ?").bind(...args,(page-1)*25).all(),
  env.DB.prepare("SELECT supplier AS name,COUNT(*) AS count,SUM(amount) AS amount FROM procurement_archive WHERE "+where+" AND supplier IS NOT NULL GROUP BY supplier ORDER BY amount DESC,name LIMIT 20").bind(...args).all()
 ]);
 return archiveResult(NAVOIYURAN.metadata,summary.n,page,summary.total,summary.named,rows.results.map(x=>JSON.parse(x.payload)),groups.results,"database");
}
