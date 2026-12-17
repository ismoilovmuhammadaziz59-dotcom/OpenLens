import fs from 'node:fs';import assert from 'node:assert/strict';
const all=JSON.parse(fs.readFileSync('data/records.json'));const added=all.filter(r=>r.id.startsWith('WEB-'));
assert.equal(added.length,124);assert.equal(new Set(added.map(r=>r.lot)).size,added.length);
const old=new Set(all.filter(r=>!r.id.startsWith('WEB-')).map(r=>r.lot));
assert.ok(added.every(r=>!old.has(r.lot)&&r.amount>0&&r.source.startsWith('https://api-portal.gov.uz/')&&r.sourcePage===null&&Number.isInteger(r.sourceRow)));
assert.equal(added.filter(r=>r.priceBasis==='reported').length,70);
for(const r of added.filter(r=>r.priceBasis==='reported'))assert.ok(Math.abs(r.quantity*r.price-r.amount)<.001);
assert.ok(added.filter(r=>r.priceBasis==='missing').every(r=>r.price===null&&r.quantity===null));
console.log('PASS: 124 official source-linked rows, no repeated lot, 70 verified unit-price calculations, 54 missing prices remain missing.');
