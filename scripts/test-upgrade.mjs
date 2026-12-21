import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import app from '../dist/server/index.js';
const call=(path,init)=>app.fetch(new Request('https://local.test'+path,init),{});
const intel=await (await call('/api/intelligence')).json();
const budget=intel.records.filter(r=>r.kind==='budget');
assert.equal(budget.length,1040);assert.equal(new Set(budget.map(r=>r.id)).size,1040);
for(const [y,n] of [[2020,54],[2021,55],[2022,62]]){
 const rows=budget.filter(r=>r.year===y&&r.quarter===4);
 assert.equal(rows.length,n);
 assert.equal(new Set(rows.map(r=>r.agency)).size,n);
 for(const r of rows){
  assert.equal(r.unit,'billion UZS');assert.ok(r.corroborationSource.includes('pdf#page='));
  const scale=r.pdfUnit==='million UZS'?1000:1;
  assert.ok(Math.abs(r.actual-r.pdfActual/scale)<=.050000001);
  assert.ok(Math.abs(r.plan-r.pdfPlan/scale)<=.050000001);
 }
 const search=await (await call('/api/search?kind=budget&year='+y)).json();assert.equal(search.count,n+(y===2022?58:0));assert.ok(search.rows.every(r=>r.unit==='billion UZS'));
}
const d=await (await call('/robustness-results.json')).json();
assert.equal(d.datasetSHA256,crypto.createHash('sha256').update(fs.readFileSync('data/intelligence.json')).digest('hex'));
assert.equal(d.experiments.length,6);assert.equal(d.experiments[1].scored,782);assert.equal(d.experiments[1].forest,46);
assert.ok(d.experiments.every(x=>x.both<=Math.min(x.forest,x.robust)&&x.stress10<=x.stressDenominator));
assert.equal(d.validation.fraudLabels,0);
const page=await call('/robustness.html');assert.equal(page.status,200);assert.ok(page.headers.get('content-security-policy').includes("object-src 'none'"));
assert.match((await call('/robots.txt')).headers.get('Content-Type'),/text\/plain/);
assert.match((await call('/sitemap.xml')).headers.get('Content-Type'),/application\/xml/);
assert.equal((await call('/api/model-study',{method:'POST'})).status,405);
assert.equal((await call('/not-a-page')).status,404);
console.log('PASS 171 corroborated budget rows, search, frozen model audit, SEO assets and request security');
