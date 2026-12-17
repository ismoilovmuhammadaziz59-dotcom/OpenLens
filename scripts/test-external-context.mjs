import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
const get=async url=>worker.fetch(new Request('https://example.test'+url),{});
const context=await (await get('/api/external-context')).json();
assert.equal(context.inventory.length,9);
assert.equal(context.regional.length,15);
assert.equal(context.regional.reduce((s,r)=>s+r.points.length,0),525);
assert.equal(context.national.categories.reduce((s,r)=>s+r.points.length,0),1207);
for(const r of context.regional){assert.equal(new Set(r.points.map(x=>x[0])).size,35);assert.ok(r.points.every(x=>Number.isFinite(x[1])&&x[1]>0));assert.match(r.sha256,/^[a-f0-9]{64}$/)}
assert.equal(context.quotes.length,4259);
assert.equal(new Set(context.quotes.map(x=>x.id)).size,4259);
assert.equal(context.quoteReports.reduce((s,r)=>s+r.accepted,0),4259);
for(const q of context.quotes){const report=context.quoteReports.find(r=>r.id===q.report);assert.ok(report&&q.quote>0&&q.lastTradeEnd<=report.periodEnd&&q.page>=1)}
assert.equal(context.audits.length,4);assert.ok(context.audits.every(a=>a.lotIds.length===0));
const study=await(await get('/api/model-study')).json();assert.equal(study.total,2545);assert.equal(study.rows.length,782);assert.equal(study.evidence.contractMatches,0);
assert.equal((await get('/context.html')).status,200);
console.log('PASS: 9 source results, 1732 index observations, 4259 quotation rows, linked provenance, audit separation and unchanged model.');
