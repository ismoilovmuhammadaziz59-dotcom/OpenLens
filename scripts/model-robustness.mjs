import fs from 'node:fs';
import crypto from 'node:crypto';
import vm from 'node:vm';
const raw=fs.readFileSync('data/intelligence.json');
const records=JSON.parse(raw).records;
const cases=JSON.parse(fs.readFileSync('data/cases.json')).records;
const reports=JSON.parse(fs.readFileSync('data/records.json')).concat(JSON.parse(fs.readFileSync('data/expansion.json')).reports);
const modelStudy=vm.runInNewContext(fs.readFileSync('worker/model.js','utf8')+'\nmodelStudy');
const ratio=(n,d)=>d?n/d:null;
const configurations=[{trainFraction:.5,seed:47},{trainFraction:.65,seed:47},{trainFraction:.8,seed:47},{trainFraction:.65,seed:17},{trainFraction:.65,seed:91},{trainFraction:.65,seed:47,amountOnly:true}];
const studies=configurations.map(o=>({options:o,result:modelStudy(records,cases,reports,o)}));
const baseline=studies[1].result;
const baseFlags=new Set(baseline.rows.filter(r=>r.forestFlag).map(r=>r.id));
const experiments=studies.map(({options,result})=>{
 const rows=result.rows,forest=rows.filter(r=>r.forestFlag),robust=rows.filter(r=>r.robustFlag),both=rows.filter(r=>r.forestFlag&&r.robustFlag).length;
 const common=rows.filter(r=>baseline.rows.some(b=>b.id===r.id));
 const union=common.filter(r=>r.forestFlag||baseFlags.has(r.id)).length;
 return {trainFraction:options.trainFraction,seed:options.seed,features:options.amountOnly?'Amount only':'Amount + historical frequencies',cohorts:result.cohorts.filter(c=>c.eligible).length,scored:rows.length,forest:forest.length,robust:robust.length,both,jaccard:ratio(both,forest.length+robust.length-both),commonWithBaseline:common.length,forestAgreementWithBaseline:ratio(common.filter(r=>r.forestFlag&&baseFlags.has(r.id)).length,union),stress10:result.synthetic.filter(x=>x.factor===10&&!x.forestBeforeFlag&&x.forestAfterFlag).length,stressDenominator:result.synthetic.filter(x=>x.factor===10&&!x.forestBeforeFlag).length};
});
const grouped=baseline.cohorts.map(c=>{const rows=baseline.rows.filter(r=>r.method===c.method);return {method:c.method,total:c.total,training:c.train,heldOut:c.test,scored:rows.length,forest:rows.filter(r=>r.forestFlag).length,robust:rows.filter(r=>r.robustFlag).length,trainEnd:c.trainEnd??null,testStart:c.testStart??null}});
const contracts=records.filter(r=>r.kind==='contract');
const references=records.filter(r=>r.kind==='reference');
const quality=[
 {dataset:'DXMAP contracts',rows:contracts.length,unique:new Set(contracts.map(r=>r.id)).size,positiveValue:contracts.filter(r=>Number.isFinite(r.amount)&&r.amount>0).length,validDate:contracts.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date||'')&&Number.isFinite(Date.parse(r.date))).length,sourceLinks:contracts.filter(r=>r.source?.startsWith('https://')).length},
 {dataset:'Price certificates',rows:references.length,unique:new Set(references.map(r=>r.id)).size,positiveValue:references.filter(r=>Number.isFinite(r.price)&&r.price>0).length,validDate:references.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date||'')&&Number.isFinite(Date.parse(r.date))).length,sourceLinks:references.filter(r=>r.source?.startsWith('https://')).length}
];
const data={snapshot:'2026-12-20',datasetSHA256:crypto.createHash('sha256').update(raw).digest('hex'),method:'Frozen source snapshot. Date-disjoint split within procurement methods, minimum 25 training rows and 8 test rows. 100 isolation trees, max 64 training examples per tree, training 90th percentile cutoff. Robust baseline uses absolute median deviation of log contract value. No outcome labels. Same held-out contracts when varying seed or features; different test sets when varying split.',experiments,grouped,quality,validation:{proceduralLots:baseline.evidence.proceduralLots,contractMatches:baseline.evidence.contractMatches,heldoutMatches:baseline.evidence.heldoutMatches,fraudLabels:0}};
fs.writeFileSync('web/robustness-results.json',JSON.stringify(data,null,2)+'\n');
console.log(JSON.stringify(experiments));
