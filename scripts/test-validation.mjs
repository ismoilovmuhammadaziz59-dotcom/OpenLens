import assert from 'node:assert/strict';
import app from '../dist/server/index.js';
const get=async path=>{const r=await app.fetch(new Request('https://test.invalid'+path),{});assert.equal(r.status,200);return r.json()};
const sqb=await get('/api/sqb');assert.equal(sqb.records.length,398);assert.equal(sqb.metadata.sourceRows,520);assert.equal(sqb.metadata.accepted+sqb.metadata.excluded,520);
assert.equal(new Set(sqb.records.map(r=>r.lot)).size,398);assert.ok(sqb.records.every(r=>/^\d{12,17}$/.test(r.lot)&&r.amount>0&&r.date>='2026-01-01'&&r.date<='2026-03-31'&&r.sourceRow>5&&!Object.hasOwn(r,'taxId')));
const s=await get('/api/search?kind=sqb');assert.equal(s.count,398);assert.equal(s.totalIndexed,25236);assert.ok(s.rows.every(r=>r.source===sqb.metadata.source));
const a=await get('/api/validation');assert.equal(a.proceduralLots,5);assert.equal(a.anyMatched,0);assert.equal(a.heldoutMatches,0);assert.equal(a.heldoutRows,782);assert.equal(a.confirmedFraudLabels,0);assert.equal(a.accuracy,null);assert.equal(a.precision,null);assert.equal(a.recall,null);assert.equal(a.status,'insufficient_independent_labels');assert.equal(a.sources.find(s=>s.name==='SQB').fullLots,398);assert.ok(a.rows.every(r=>r.matches.length===0));
console.log('PASS SQB provenance, deduplication, search, exact lot validation and unlabelled-metric guard');
