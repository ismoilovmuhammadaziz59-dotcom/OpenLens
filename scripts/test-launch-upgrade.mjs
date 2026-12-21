import assert from 'node:assert/strict';
import fs from 'node:fs';
import app from '../dist/server/index.js';
const get=(p,method='GET')=>app.fetch(new Request('https://example.test'+p,{method}),{});
const snapshot=JSON.parse(fs.readFileSync('data/diversity.json','utf8'));
const added=snapshot.records.filter(r=>r.lotInventory);
assert.equal(added.length,697);
assert.equal(new Set(added.map(r=>r.id)).size,697);
const sources=snapshot.sources.filter(s=>s.lotInventory);
assert.equal(sources.reduce((a,s)=>a+s.accepted,0),697);
const known=new Set([...JSON.parse(fs.readFileSync('data/records.json')), ...JSON.parse(fs.readFileSync('data/expansion.json')).reports].map(r=>String(r.lot)));
for(const name of ['navoiyuran','sqb','cbu-feed'])for(const r of JSON.parse(fs.readFileSync('data/'+name+'.json')).records)known.add(r.lot);
for(const r of JSON.parse(fs.readFileSync('data/intelligence.json')).records)if(r.kind==='contract'&&r.buyerType!=='Corporate')known.add(r.id);
for(const r of added){assert(!known.has(r.id));assert.match(r.id,/^\d{12,17}$/);assert.equal(r.amount,null);assert(r.sourceSheet&&r.sourceRow>3);assert(sources.some(s=>s.source===r.source&&s.sheet===r.sourceSheet&&/^[0-9a-f]{64}$/.test(s.sha256)));assert(!Object.hasOwn(r,'supplier'));}
const corpIds=new Set(JSON.parse(fs.readFileSync('data/intelligence.json')).records.filter(r=>r.buyerType==='Corporate').map(r=>r.id));assert.equal(added.filter(r=>corpIds.has(r.id)).length,20);
const result=await (await get('/api/search?kind=institution&q='+added[0].id)).json();assert.equal(result.count,1);assert.equal(result.rows[0].value,null);assert.equal(result.rows[0].source,added[0].source);assert.equal(result.rows[0].date,added[0].contractDate);
for(const p of ['/','/coverage.html','/about.html']){const res=await get(p);assert.equal(res.status,200);assert.match(res.headers.get('content-security-policy'),/script-src 'self'/);assert.equal(res.headers.get('x-content-type-options'),'nosniff');assert.equal(res.headers.get('referrer-policy'),'no-referrer');assert(res.headers.get('permissions-policy').includes('geolocation=()'))}
assert.equal((await get('/api/records','POST')).status,405);
assert.equal((await get('/api/pilot/submit','POST')).status,403);
const denied=await app.fetch(new Request('https://example.test/mcp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',method:'tools/call',id:1,params:{name:'submit_cbu_snapshot',arguments:{snapshot_base64:'e30='}}})}),{});
assert((await denied.json()).result.isError);
assert.equal((await get('/about.html','HEAD')).status,200);
assert.equal(await (await get('/about.html','HEAD')).text(),'');
console.log('PASS: 697 unique source-traceable lot observations, withheld amounts, search, response headers, unauthenticated write rejection and HEAD.');

const mining=snapshot.records.filter(r=>r.lotOnlyPdf);
const miningSources=snapshot.sources.filter(r=>r.lotOnlyPdf);
assert.equal(mining.length,507);assert.equal(miningSources.length,11);
assert.equal(miningSources.reduce((a,s)=>a+s.accepted,0),507);
assert.equal(snapshot.records.length,3230);
assert.equal(new Set(snapshot.records.map(r=>r.id)).size,3230);
assert(mining.every(r=>r.agency==='Ministry of Mining and Geology'&&/^\d{12,17}$/.test(r.id)&&!known.has(r.id)&&!corpIds.has(r.id)&&r.amount===null&&r.sourcePage>=1&&r.sourceRow>=1&&!Object.hasOwn(r,'supplier')&&miningSources.some(s=>s.source===r.source&&/^[a-f0-9]{64}$/.test(s.sha256))));
const mine=await (await get('/api/search?kind=institution&q='+mining[0].id)).json();
assert.equal(mine.count,1);assert.equal(mine.rows[0].value,null);assert.equal(mine.rows[0].source,mining[0].source+'#page='+mining[0].sourcePage);
assert.equal(mine.rows[0].date,mining[0].contractDate);
assert(fs.readFileSync('web/coverage.js','utf8').includes('Ministry of Mining and Geology'));
console.log('PASS mining disclosure provenance, cross-source deduplication, no inferred amount, dates, search and coverage.');

const assessment=snapshot.records.filter(r=>r.assessmentLotPdf);
const assessmentSources=snapshot.sources.filter(r=>r.assessmentLotPdf);
assert.equal(assessment.length,469);assert.equal(assessmentSources.length,2);
assert.equal(assessmentSources.reduce((n,s)=>n+s.accepted,0),469);
assert(assessment.every(r=>r.agency==='Knowledge and Skills Assessment Agency'&&/^\d{12,17}$/.test(r.id)&&!known.has(r.id)&&!corpIds.has(r.id)&&r.amount===null&&r.sourcePage>=1&&r.sourceRow>=1&&!Object.hasOwn(r,'supplier')&&assessmentSources.some(s=>s.source===r.source&&/^[a-f0-9]{64}$/.test(s.sha256))));
for(const r of [assessment[0],assessment.at(-1)]){
 const found=await (await get('/api/search?kind=institution&q='+r.id)).json();
 assert.equal(found.count,1);assert.equal(found.rows[0].value,null);assert.equal(found.rows[0].source,r.source+'#page='+r.sourcePage);assert.equal(found.rows[0].date,r.contractDate);
}
console.log('PASS assessment agency lot provenance, deduplication, source page links and withheld amounts.');

const brb=snapshot.records.filter(r=>r.brbLotWorkbook);
const brbSources=snapshot.sources.filter(s=>s.brbLotWorkbook);
assert.equal(brb.length,1393);assert.equal(brbSources.length,1);
assert.equal(brbSources[0].accepted,1393);assert.equal(brbSources[0].rejected,422);
assert.match(brbSources[0].sha256,/^[a-f0-9]{64}$/);
assert(brb.every(r=>r.agency==='Business Development Bank (BRB)'&&/^\d{12,17}$/.test(r.id)&&!known.has(r.id)&&!corpIds.has(r.id)&&r.amount===null&&r.sourceSheet&&r.sourceRow>=3&&!Object.hasOwn(r,'supplier')&&r.source===brbSources[0].source));
for(const r of [brb[0],brb.at(-1)]){const a=await (await get('/api/search?kind=institution&q='+r.id)).json();assert.equal(a.count,1);assert.equal(a.rows[0].value,null);assert.equal(a.rows[0].source,r.source);assert.equal(a.rows[0].date,r.contractDate);}
console.log('PASS BRB 1,393 source-linked distinct lot observations; 3,230 institutional disclosures, no inferred amounts or supplier names.');
