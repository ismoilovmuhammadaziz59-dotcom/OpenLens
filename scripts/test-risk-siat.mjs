import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../dist/server/index.js';
import {performance} from 'node:perf_hooks';
const req=(p,opt={})=>new Request('https://example.test'+p,opt);
const start=performance.now();let result;
for(let i=0;i<10;i++){let res=await worker.fetch(req('/api/risk-study'),{});assert.equal(res.status,200);assert.equal(res.headers.get('X-Content-Type-Options'),'nosniff');result=await res.json()}
console.log('Ten local Worker risk queries (snapshot ms):',Math.round(performance.now()-start));
assert.equal(result.coverage.contracts,2545);assert.equal(result.coverage.pairs,1436);assert.equal(result.coverage.repeatPairs,271);assert.equal(result.coverage.priceRows,243);assert.equal(result.coverage.scoredRows,17);assert.equal(result.priceSignals.length,3);assert.equal(result.coverage.verifiedCrossSourceMatches,0);assert.equal(result.exchange.length,633);assert.equal(result.history.length,2);
for(const p of result.pairs){assert.ok(p.valueShare>=0&&p.valueShare<=1);assert.equal(p.contracts.length,p.count);assert.equal(p.contracts.reduce((s,r)=>s+r.amount,0),p.amount)}
assert.ok(result.priceSignals.every(r=>r.score>3.5&&r.peerCount>=4&&r.price>r.peerMedian));
assert.ok(result.history.every(r=>r.cpiFactor>0&&r.adjustedBase>0));
assert.ok(result.exchange.every(r=>r.lastDate>r.firstDate&&r.firstQuote>0&&r.lastQuote>0));
assert.equal((await worker.fetch(req('/risk.html'),{})).status,200);
assert.equal((await worker.fetch(req('/api/risk-study',{method:'POST'}),{})).status,405);
const prior=JSON.parse(fs.readFileSync('data/external-context.json')).national;
let row={payload:JSON.stringify(prior),next_check:0,last_attempt:null,status:'seeded'},writes=0;
const DB={prepare(sql){return{bind(...args){return{
 first:async()=>({...row}),run:async()=>{if(sql.startsWith('UPDATE')&&row.payload===args[5]){writes++;row={payload:args[0],next_check:args[1],last_attempt:args[2],status:args[3]};return{meta:{changes:1}}}return{meta:{changes:0}}}
}}}}};
const env={DB,OPENLENS_OWNER_EMAIL:'owner@example.test'};
const owner={'oai-authenticated-user-email':'owner@example.test','oai-authenticated-user-id':'owner-id','content-type':'application/json'};
const call=async(name,args={},headers=owner)=>(await worker.fetch(req('/mcp',{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}})}),env)).json();
const make=(cats)=>[{metadata:[{name_en:'Indicator identification number (code)',value_en:'1.11.01.0002'},{name_en:'Unit of measurement',value_en:'Percent'}],data:cats.map(r=>({Code:r.code,Klassifikator_en:r.name,...Object.fromEntries(r.points.map(([month,value])=>[month.slice(0,4)+'-M'+month.slice(5),value]))}))}];
const args=raw=>({snapshot_base64:Buffer.from(JSON.stringify(raw)).toString('base64')});
assert.equal((await call('submit_siat_snapshot',args(make(prior.categories)),{'content-type':'application/json'})).result.isError,true);assert.equal(writes,0);
let ok=await call('submit_siat_snapshot',args(make(prior.categories)));assert.equal(ok.result.isError,undefined);assert.equal(writes,1);assert.equal(JSON.parse(ok.result.content[0].text).observations,1207);
let saved=row.payload;assert.equal((await call('submit_siat_snapshot',args(make(prior.categories.slice(0,1))))).result.isError,true);assert.equal(row.payload,saved);
assert.equal((await call('submit_siat_snapshot',args([{invalid:true}]))).result.isError,true);assert.equal(writes,1);
console.log('PASS: network arithmetic, price screen, CPI history, exact exchange matching, safe method, security headers, SIAT owner gate and regression rejection.');
