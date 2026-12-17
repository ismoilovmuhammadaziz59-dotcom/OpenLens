import fs from 'node:fs';import assert from 'node:assert/strict';import app from '../dist/server/index.js';
const d=JSON.parse(fs.readFileSync('data/intelligence.json'));const allCorp=d.records.filter(r=>r.kind==='contract'&&r.buyerType==='Corporate');const first=/^DXMAP_Korporativ_Page_01\.html_(?:[1-9]|10)\.html$/;const corp=allCorp.filter(r=>first.test(r.sourceFile));assert.equal(corp.length,807);
assert.equal(d.records.filter(r=>r.kind==='contract'&&r.buyerType==='Budget').length,841);
assert.deepEqual(d.metadata.dxmapCorporateBatch,{rawRows:1000,accepted:807,duplicate:193,conflict:0,invalid:0,withheldNewConflicts:0,captureDate:'2026-12-16'});
assert(corp.every(r=>r.registered===null&&r.date>='2026-04-30'&&r.date<='2026-05-04'&&r.amount>0&&r.source==='https://xarid.icppa.uz/lot-info/'+r.id&&!('taxId' in r)));
assert.equal(corp.filter(r=>r.supplier.includes('(name omitted)')).length,230);
const source=d.metadata.sources.filter(r=>r.buyerType==='Corporate'&&first.test(r.file));assert.equal(source.length,10);assert.equal(source.reduce((s,r)=>s+r.accepted,0),807);assert(source.every(r=>r.rows===100&&/^[0-9a-f]{64}$/.test(r.sha256)));
const get=async p=>app.fetch(new Request('https://test.invalid'+p),{}).then(r=>r.json());
assert.equal((await get('/api/intelligence')).records.filter(r=>r.buyerType==='Corporate').length,1704);
assert((await get('/api/search?kind=contract&q='+corp[0].id)).rows.some(r=>r.id===corp[0].id));
assert(fs.readFileSync('web/intelligence.html','utf8').includes('id="buyerType"'));assert(fs.readFileSync('web/command.js','utf8').includes('c.filter(x=>x.registered)'));
console.log('PASS 807 corporate contracts, original dates, withheld identities, source hashes, search and buyer-type filter.');

const batch2=allCorp.filter(r=>!first.test(r.sourceFile));assert.equal(batch2.length,897);assert.equal(new Set(allCorp.map(r=>r.id)).size,1704);assert.deepEqual(d.metadata.dxmapCorporateBatch2,{rawRows:1000,accepted:897,duplicate:103,conflict:0,invalid:0,withheldNewConflicts:0,captureDate:'2026-12-16'});assert(batch2.every(r=>r.registered===null&&r.date>='2026-04-24'&&r.date<='2026-04-30'&&r.amount>0&&r.source==='https://xarid.icppa.uz/lot-info/'+r.id&&!('taxId' in r)));assert.equal(batch2.filter(r=>r.supplier.includes('(name omitted)')).length,248);const sources2=d.metadata.sources.filter(r=>r.buyerType==='Corporate'&&!first.test(r.file));assert.equal(sources2.length,10);assert.equal(sources2.reduce((s,r)=>s+r.accepted,0),897);assert(sources2.every(r=>r.rows===100&&/^[0-9a-f]{64}$/.test(r.sha256)));assert((await get('/api/search?kind=contract&q='+batch2[0].id)).rows.some(r=>r.id===batch2[0].id));console.log('PASS second corporate batch: 897 new records, 103 duplicates, privacy and search.');
