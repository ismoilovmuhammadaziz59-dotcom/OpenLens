// Comparable descriptive time series; no fuzzy product matching or geographic inference.
async function historicalTrends(env){
 const r=await searchTable(env,"procurement",SEED,x=>x.id);
 const rows=r.value.filter(x=>x.item&&x.unit&&/^20\d\d Q[1-4]$/.test(x.period||"")&&Number.isFinite(x.price)&&x.price>0&&Number.isFinite(x.quantity)&&x.quantity>0&&Number.isFinite(x.amount)&&Math.abs(x.amount-x.quantity*x.price)<=Math.max(.01,Math.abs(x.amount)*1e-8));
 const prices=[];
 for(const group of riskGroup(rows,x=>JSON.stringify([riskNorm(x.item),riskNorm(x.unit)])).values()){
  const parts=[...riskGroup(group,x=>x.period)].sort(([a],[b])=>a.localeCompare(b));
  if(parts.length<2)continue;
  prices.push({item:group[0].item,unit:group[0].unit,points:parts.map(([period,v])=>({period,count:v.length,median:riskMedian(v.map(x=>x.price)),min:Math.min(...v.map(x=>x.price)),max:Math.max(...v.map(x=>x.price)),observations:v.map(x=>({id:x.id,agency:x.agency,price:x.price,source:x.source+(x.sourcePage?"#page="+x.sourcePage:"")}))}))});
 }
 const regions=EXTERNAL_CONTEXT.regional.map(r=>({region:r.region,source:r.source,unit:r.unit,points:r.points}));
 const months=[...new Set(regions.flatMap(r=>r.points.map(p=>p[0])))].sort();
 return {storage:r.storage,comparableRows:rows.length,prices,regions,months,limits:"Exact item text and unit; arithmetic reconciled. Specifications, procurement timing and taxes are not independently reconciled. Regional CPI is context, not regional procurement spending."};
}
