// Descriptive, source-linked screening. No classification of misconduct.
const riskMedian=values=>{const a=[...values].sort((a,b)=>a-b);return a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null};
const riskGroup=(rows,key)=>{const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m};
const riskSum=rows=>rows.reduce((s,r)=>s+r.amount,0);
const riskNorm=s=>String(s??"").normalize("NFC").trim().replace(/\s+/g," ").toLowerCase();
const riskKey=(...v)=>JSON.stringify(v);
function riskStudy(reports,intelligence,context,storage){
 const observed=intelligence.filter(r=>r.kind==="contract"&&Number.isFinite(r.amount)&&r.amount>0&&r.buyer&&r.supplier&&/^\d{4}-\d{2}-\d{2}$/.test(r.date));
 const contracts=observed.filter(r=>!r.supplier.includes("(name omitted)"));
 const buyerGroups=riskGroup(contracts,r=>r.buyer),supplierGroups=riskGroup(contracts,r=>r.supplier),pairGroups=riskGroup(contracts,r=>riskKey(r.buyer,r.supplier));
 const pairs=[...pairGroups.values()].map(rows=>{const b=buyerGroups.get(rows[0].buyer),dateGroups=riskGroup(rows,r=>r.date),sameDay=[...dateGroups].filter(([,v])=>v.length>=2).map(([date,v])=>({date,count:v.length,total:riskSum(v),lots:v.map(r=>({id:r.id,amount:r.amount,source:r.source,method:r.method}))}));return {buyer:rows[0].buyer,supplier:rows[0].supplier,count:rows.length,amount:riskSum(rows),buyerCount:b.length,buyerValue:riskSum(b),countShare:rows.length/b.length,valueShare:riskSum(rows)/riskSum(b),sameDay,contracts:rows.map(r=>({id:r.id,date:r.date,amount:r.amount,method:r.method,source:r.source}))}});
 const buyers=[...buyerGroups].map(([name,rows])=>{const g=[...riskGroup(rows,r=>r.supplier).values()],total=riskSum(rows),top=g.sort((a,b)=>riskSum(b)-riskSum(a))[0];return {name,count:rows.length,suppliers:g.length,total,topSupplier:top[0].supplier,topShare:riskSum(top)/total,hhi:g.reduce((s,a)=>s+(riskSum(a)/total)**2,0),eligible:rows.length>=5}});
 const suppliers=[...supplierGroups].map(([name,rows])=>({name,count:rows.length,buyers:new Set(rows.map(r=>r.buyer)).size,total:riskSum(rows)}));
 const priceRows=reports.filter(r=>r.item&&r.unit&&r.period&&Number.isFinite(r.price)&&r.price>0&&Number.isFinite(r.quantity)&&r.quantity>0&&Number.isFinite(r.amount)&&Math.abs(r.price*r.quantity-r.amount)<=Math.max(.01,Math.abs(r.amount)*1e-8));
 const cohortGroups=riskGroup(priceRows,r=>riskKey(riskNorm(r.item),riskNorm(r.unit),r.period));
 const priceSignals=[],coverage={priceRows:priceRows.length,cohortRows:0,scoredRows:0,zeroMadRows:0};
 for(const a of cohortGroups.values()){
  if(a.length<5)continue;coverage.cohortRows+=a.length;
  for(let j=0;j<a.length;j++){const r=a[j],peers=a.filter((_,i)=>i!==j),p=peers.map(x=>x.price),median=riskMedian(p),mad=riskMedian(p.map(v=>Math.abs(v-median)));if(!mad){coverage.zeroMadRows++;continue}coverage.scoredRows++;const z=.67448975*(r.price-median)/mad;if(z>3.5)priceSignals.push({id:r.id,item:r.item,unit:r.unit,period:r.period,agency:r.agency,price:r.price,peerMedian:median,peerCount:p.length,score:z,source:r.source,sourceRow:r.sourceRow,peerMin:Math.min(...p),peerMax:Math.max(...p)})}
 }
 const cpi=new Map((context.national.categories.find(r=>String(r.code)==="1")?.points||[]));
 const periodEnd=p=>{const m=/^(20\d\d) Q([1-4])$/.exec(p);return m?m[1]+"-"+String(Number(m[2])*3).padStart(2,"0"):null};
 function cpiFactor(from,to){if(!from||!to||from>to)return null;let [y,m]=from.split("-").map(Number),f=1;while(true){let k=y+"-"+String(m).padStart(2,"0");if(k===to)return f;m++;if(m===13){m=1;y++}k=y+"-"+String(m).padStart(2,"0");if(k>to||!cpi.has(k))return null;f*=cpi.get(k)/100;}}
 const history=[];
 for(const a of riskGroup(priceRows,r=>riskKey(riskNorm(r.item),riskNorm(r.unit))).values()){
  const g=[...riskGroup(a,r=>r.period)].map(([period,rows])=>({period,end:periodEnd(period),rows})).filter(x=>x.end).sort((a,b)=>a.end.localeCompare(b.end));if(g.length<2)continue;
  const first=g[0],last=g.at(-1),base=riskMedian(first.rows.map(x=>x.price)),latest=riskMedian(last.rows.map(x=>x.price)),factor=cpiFactor(first.end,last.end);
  history.push({item:a[0].item,unit:a[0].unit,firstPeriod:first.period,lastPeriod:last.period,firstCount:first.rows.length,lastCount:last.rows.length,base,latest,nominalChange:latest/base-1,cpiFactor:factor,adjustedBase:factor===null?null:base*factor,realChange:factor===null?null:latest/(base*factor)-1,firstSources:first.rows.map(r=>({id:r.id,source:r.source})),lastSources:last.rows.map(r=>({id:r.id,source:r.source}))});
 }
 const exchange=[];let exchangeConflicts=0;
 for(const a of riskGroup(context.quotes,r=>r.item).values()){
  const dates=[...riskGroup(a,r=>r.lastTradeEnd)].sort(([a],[b])=>a.localeCompare(b));
  if(dates.length<2)continue;
  if(dates.some(([,rows])=>new Set(rows.map(r=>r.quote)).size>1)){exchangeConflicts++;continue;}
  const first=dates[0][1][0],last=dates.at(-1)[1][0];
  exchange.push({item:first.item,firstDate:first.lastTradeEnd,lastDate:last.lastTradeEnd,firstQuote:first.quote,lastQuote:last.quote,change:last.quote/first.quote-1,firstSource:context.quoteReports.find(r=>r.id===first.report).source+"#page="+first.page,lastSource:context.quoteReports.find(r=>r.id===last.report).source+"#page="+last.page});
 }
 const quoteNames=new Set(context.quotes.map(x=>riskNorm(x.item)));
 return {storage,coverage:{contracts:observed.length,namedContracts:contracts.length,withheldSupplierRows:observed.length-contracts.length,buyers:buyers.length,suppliers:suppliers.length,pairs:pairs.length,repeatPairs:pairs.filter(x=>x.count>=2).length,eligibleBuyers:buyers.filter(x=>x.eligible).length,sameDayGroups:pairs.reduce((s,r)=>s+r.sameDay.length,0),...coverage,exchangeSeries:exchange.length,exchangeConflicts,exactNameCandidates:priceRows.filter(r=>quoteNames.has(riskNorm(r.item))).length,verifiedCrossSourceMatches:0},buyers:buyers.sort((a,b)=>b.count-a.count),suppliers:suppliers.sort((a,b)=>b.count-a.count),pairs:pairs.sort((a,b)=>b.count-a.count),priceSignals:priceSignals.sort((a,b)=>b.score-a.score),history,exchange:exchange.sort((a,b)=>a.item.localeCompare(b.item)),limits:{contractSample:"2026 DXMAP observed snapshot only",match:"Exact text and unit within reports; specifications not independently verified",exchange:"Same exact product description, distinct last-trade periods, conflicting price-on-date rows withheld; no contract match asserted",cpi:"National all-items monthly CPI compounded using quarter-end proxies; descriptive, not product-specific",outcomes:"No audit-linked fraud labels; no finding of wrongdoing"}};
}
