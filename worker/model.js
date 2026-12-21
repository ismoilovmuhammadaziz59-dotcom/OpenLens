// Deterministic, date-held-out contract-value screening. No outcome labels are used.
function modelStudy(records,cases,reportRows,options={}){
 const trainFraction=options.trainFraction??.65,seedValue=options.seed??47,featureCount=options.amountOnly?1:4;
 const valid=records.filter(r=>r.kind==="contract"&&Number.isFinite(r.amount)&&r.amount>0&&r.date&&r.buyer&&r.supplier&&r.method);
 const groups=new Map();for(const r of valid){if(!groups.has(r.method))groups.set(r.method,[]);groups.get(r.method).push(r)}
 const result={total:valid.length,cohorts:[],rows:[],synthetic:[],splitMethod:"Chronological, disjoint dates within each procurement method",seed:seedValue};
 const fullLot=v=>typeof v==="string"&&/^\d{12,17}$/.test(v);
 const positiveLots=new Set(cases.filter(r=>r.outcome==="breach").flatMap(r=>Array.isArray(r.lots)?r.lots:[]).filter(fullLot));
 const contractLots=new Set(valid.map(r=>String(r.id)));const reportLots=new Set(reportRows.filter(r=>r.lot).map(r=>String(r.lot)));
 result.evidence={proceduralLots:positiveLots.size,contractMatches:[...positiveLots].filter(l=>contractLots.has(l)).length,reportMatches:[...positiveLots].filter(l=>reportLots.has(l)).length,heldoutMatches:0};
 const median=a=>{let b=[...a].sort((x,y)=>x-y);return (b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2};
 const quantile=(a,p)=>[...a].sort((x,y)=>x-y)[Math.ceil(a.length*p)-1];
 const counts=(a,key)=>{let m=new Map();for(const r of a){let k=key(r);m.set(k,(m.get(k)||0)+1)}return m};
 const supplierKey=r=>r.supplier.includes("(name omitted)")?JSON.stringify(["withheld",r.id]):r.supplier;
 const pair=r=>JSON.stringify([r.buyer,supplierKey(r)]);
 const c=n=>n<=1?0:2*Array.from({length:n-1},(_,i)=>1/(i+1)).reduce((a,b)=>a+b,0)-2*(n-1)/n;
 for(const [method,unsorted] of groups){
  let rows=[...unsorted].sort((a,b)=>a.date.localeCompare(b.date)||String(a.id).localeCompare(String(b.id))), dates=[...new Set(rows.map(r=>r.date))];
  let split=dates.findIndex(d=>rows.filter(r=>r.date<d).length>=rows.length*trainFraction);
  let cut=split>=0?dates[split]:null,train=cut?rows.filter(r=>r.date<cut):[],test=cut?rows.filter(r=>r.date>=cut):[];
  let cohort={method,total:rows.length,train:train.length,test:test.length,cut,eligible:false};result.cohorts.push(cohort);
  if(train.length<25||test.length<8)continue;
  const countsBy=[counts(train,r=>r.buyer),counts(train,supplierKey),counts(train,pair)],keys=[r=>r.buyer,supplierKey,pair];
  // Training frequency excludes the same row, held-out frequencies only see historical records.
  const vector=(r,training=false)=>[Math.log10(r.amount),...keys.map((key,j)=>Math.log1p(Math.max(0,(countsBy[j].get(key(r))||0)-(training?1:0))))];
  const X=train.map(r=>vector(r,true)), logs=X.map(v=>v[0]), med=median(logs), mad=median(logs.map(v=>Math.abs(v-med)));
  if(mad<=0)continue;
  let seed=seedValue;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const sampleSize=Math.min(64,X.length), maxDepth=Math.ceil(Math.log2(sampleSize));
  function build(v,d){if(v.length<=1||d>=maxDepth)return {n:v.length};let choices=[];
    for(let k=0;k<featureCount;k++){let min=Math.min(...v.map(x=>x[k])),max=Math.max(...v.map(x=>x[k]));if(max>min)choices.push({k,min,max})}
    if(!choices.length)return {n:v.length};let {k,min,max}=choices[Math.floor(rand()*choices.length)],p=min+(max-min)*(.000001+.999998*rand());
    return {k,p,l:build(v.filter(x=>x[k]<p),d+1),r:build(v.filter(x=>x[k]>=p),d+1)}}
  let trees=[];for(let i=0;i<100;i++){let copy=[...X];for(let j=copy.length-1;j>0;j--){let k=Math.floor(rand()*(j+1));[copy[j],copy[k]]=[copy[k],copy[j]]}trees.push(build(copy.slice(0,sampleSize),0))}
  function path(x,node,d){return "n" in node?d+c(node.n):path(x,x[node.k]<node.p?node.l:node.r,d+1)}
  const forest=x=>Math.pow(2,-trees.reduce((s,tr)=>s+path(x,tr,0),0)/trees.length/c(sampleSize));
  const robust=x=>Math.abs(.67448975*(x[0]-med)/mad);
  const fcut=quantile(X.map(forest),.9),zcut=quantile(X.map(robust),.9);
  const score=(x)=>({forest:forest(x),robust:robust(x)});
  Object.assign(cohort,{eligible:true,trainStart:train[0].date,trainEnd:train.at(-1).date,testStart:test[0].date,testEnd:test.at(-1).date,forestThreshold:fcut,robustThreshold:zcut,medianAmount:Math.pow(10,med),sampleSize});
  for(const r of test){let x=vector(r),s=score(x);result.rows.push({id:r.id,date:r.date,buyer:r.buyer,supplier:r.supplier,method:r.method,amount:r.amount,source:r.source,buyerCount:countsBy[0].get(r.buyer)||0,supplierCount:countsBy[1].get(supplierKey(r))||0,pairCount:countsBy[2].get(pair(r))||0,forest:s.forest,robust:s.robust,forestFlag:s.forest>fcut,robustFlag:s.robust>zcut,medianAmount:cohort.medianAmount});
   if(positiveLots.has(String(r.id)))result.evidence.heldoutMatches++;
   for(const factor of [2,5,10]){let changed=[...x];changed[0]+=Math.log10(factor);let v=score(changed);result.synthetic.push({id:r.id,method,factor,forestBefore:s.forest,forestAfter:v.forest,robustBefore:s.robust,robustAfter:v.robust,forestBeforeFlag:s.forest>fcut,forestAfterFlag:v.forest>fcut,robustBeforeFlag:s.robust>zcut,robustAfterFlag:v.robust>zcut})}
  }
 }
 return result;
}
