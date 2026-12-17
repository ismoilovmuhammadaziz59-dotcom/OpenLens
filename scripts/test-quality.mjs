import app from '../dist/server/index.js';
import assert from 'node:assert/strict';
let r=await app.fetch(new Request('https://example.test/api/quality'),{});assert.equal(r.status,200);let q=await r.json();
assert.equal(q.storage,'snapshot');
assert.deepEqual(q.arithmetic,{eligible:243,matched:243,unavailable:854,tolerance:'max(0.01 UZS, 1e-8 × amount)'});
assert.equal(q.model.scored,782);assert.equal(q.independentValidation.auditLabels,0);assert.equal(q.model.overlap.contractMatches,0);
assert.equal(q.collection.lastDiscovery.checks.length,6);assert.equal(q.collection.unattended,false);
for(let row of q.datasets){assert.equal(row.total,row.unique);assert.equal(row.total,row.sourceLinks)}
assert.equal((await app.fetch(new Request('https://example.test/quality.html'),{})).status,200);
console.log('PASS: source syntax, dataset keys, arithmetic, cohort, missing audit labels, discovery run, quality page.');
