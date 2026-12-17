// Exact full lot linkage only. No party-name matches, shortened identifiers, or inferred negatives.
async function evidenceValidation(env){
 const [report,intel,cases,cbu]=await Promise.all([
 searchTable(env,"procurement",SEED,r=>r.id),searchTable(env,"intelligence",INTELLIGENCE.records,r=>r.kind+":"+r.id),
 searchTable(env,"official_cases",CASES.records,r=>r.id),
 searchFeed(env,"central-bank-0054",CBU_SEED,v=>v.source===CBU_URL&&Array.isArray(v.records))
 ]);
 const contracts=intel.value.filter(r=>r.kind==="contract");
 const sets=[
 ["DXMAP",contracts.map(r=>r.id),intel.storage],["Disclosures",report.value.map(r=>r.lot),report.storage],
 ["Navoiyuran",NAVOIYURAN.records.map(r=>r.lot),"reviewed snapshot"],["SQB",SQB.records.map(r=>r.lot),"reviewed snapshot"],
 ["Central Bank",cbu.value.records.map(r=>r.lot),cbu.storage]];
 const full=v=>typeof v==="string"&&/^\d{12,17}$/.test(v);
 const sources=sets.map(([name,ids,storage])=>({name,ids:new Set(ids.filter(full)),storage}));
 const breach=new Map();
 for(const c of cases.value.filter(r=>r.outcome==="breach"))for(const lot of (c.lots||[]).filter(full)){
  if(!breach.has(lot))breach.set(lot,[]);breach.get(lot).push({id:c.id,source:c.source,date:c.date});
 }
 const study=modelStudy(intel.value,cases.value,report.value);
 const held=new Set(study.rows.map(r=>String(r.id)));
 const rows=[...breach].map(([lot,decisions])=>({lot,decisions,matches:sources.filter(s=>s.ids.has(lot)).map(s=>s.name),heldout:held.has(lot)}));
 const heldoutMatches=rows.filter(r=>r.heldout).length;
 return {sources:sources.map(s=>({name:s.name,fullLots:s.ids.size,storage:s.storage,linked:rows.filter(r=>r.matches.includes(s.name)).length})),proceduralLots:rows.length,anyMatched:rows.filter(r=>r.matches.length).length,heldoutMatches,heldoutRows:study.rows.length,legacyExcluded:EVIDENCE.lots.length,registryExcluded:EVIDENCE.registry.length,aggregateAudits:EXTERNAL_CONTEXT.audits.length,rows,confirmedFraudLabels:0,accuracy:null,precision:null,recall:null,status:"insufficient_independent_labels",sqb:SQB.metadata,method:"Exact full lot IDs only. Procedural breaches are not fraud labels; absence of a known finding is not a negative label.",};
}
