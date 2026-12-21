// Read-only audit. Counts are calculated from the currently served records.
function qualityStudy(reports,intelligence,cases,catalog,storage){
 const unique=(rows,key)=>new Set(rows.map(key)).size;
 const usableSource=r=>{try{return new URL(r.source).protocol==="https:"}catch{return false}};
 const validAmount=r=>Number.isFinite(r.amount)&&r.amount>0;
 const contracts=intelligence.filter(r=>r.kind==="contract");
 const priceRows=reports.filter(r=>Number.isFinite(r.quantity)&&r.quantity>0&&Number.isFinite(r.price)&&r.price>0);
 const matched=priceRows.filter(r=>validAmount(r)&&Math.abs(r.quantity*r.price-r.amount)<=Math.max(.01,Math.abs(r.amount)*1e-8));
 const budget=intelligence.filter(r=>r.kind==="budget");
 const periodGroups=new Map();
 for(const r of budget){
   if(!r.agency||!Number.isInteger(r.year)||!Number.isInteger(r.quarter)||r.quarter<1||r.quarter>4)continue;
   const key=JSON.stringify([r.agency.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase(),r.year,r.quarter]);
   periodGroups.set(key,(periodGroups.get(key)||0)+1);
 }
 const budgetIntegrity={total:budget.length,validActual:budget.filter(r=>Number.isFinite(r.actual)&&r.actual>=0).length,validPlan:budget.filter(r=>Number.isFinite(r.plan)&&r.plan>=0).length,missingPlan:budget.filter(r=>r.plan==null).length,explicitCurrencyUnit:budget.filter(r=>['million UZS','billion UZS','UZS','thousand UZS'].includes(r.unit)).length,unspecifiedUnit:budget.filter(r=>!['million UZS','billion UZS','UZS','thousand UZS'].includes(r.unit)).length,agencyPeriodGroups:periodGroups.size,repeatedAgencyPeriodGroups:[...periodGroups.values()].filter(n=>n>1).length,periods:[...new Set(budget.map(r=>r.year+' Q'+r.quarter))].sort(),note:"Exact normalized agency-period labels only; repeated groups require review, not automatic removal. Missing explicit unit is a metadata limitation; no scale is inferred by this check."};
 const model=modelStudy(intelligence,cases,reports);
 const datasets=[
  {key:"reports",rows:reports,identity:r=>r.id},
  {key:"contracts",rows:contracts,identity:r=>r.id},
  {key:"references",rows:intelligence.filter(r=>r.kind==="reference"),identity:r=>r.id},
  {key:"budget",rows:intelligence.filter(r=>r.kind==="budget"),identity:r=>r.id},
  {key:"cases",rows:cases,identity:r=>r.id},
  {key:"catalog",rows:catalog,identity:r=>r.id}
 ].map(({key,rows,identity})=>({key,total:rows.length,unique:unique(rows,identity),sourceLinks:rows.filter(usableSource).length}));
 return {storage,datasets,budgetIntegrity,arithmetic:{eligible:priceRows.length,matched:matched.length,unavailable:reports.length-priceRows.length,tolerance:"max(0.01 UZS, 1e-8 × amount)"},contractAmounts:{eligible:contracts.filter(validAmount).length,total:contracts.length},registrationDates:[...new Set(contracts.map(r=>r.registered).filter(Boolean))].sort(),model:{eligible: model.total,scored:model.rows.length,cohorts:model.cohorts.filter(c=>c.eligible),overlap:model.evidence},catalog:{hashed:catalog.filter(r=>r.sha256).length,imported:catalog.filter(r=>r.imported>0).length,total:catalog.length},collection:{mode:"snapshot",unattended:false,lastDiscovery:COLLECTION},independentValidation:{status:"unavailable",auditLabels:0}};
}
