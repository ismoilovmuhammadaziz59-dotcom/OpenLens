import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../dist/server/index.js';
const seed=JSON.parse(fs.readFileSync('data/cbu-feed.json'));
let row={payload:JSON.stringify(seed),next_check:0,last_attempt:null,status:'seeded'};
let writes=0;
const DB={prepare(sql){return {bind(...a){return {
 first:async()=>({...row}),
 run:async()=>{
  if(sql.startsWith('UPDATE')&&row.payload===a[5]){
   row={payload:a[0],next_check:a[1],last_attempt:a[2],status:a[3]};
   writes++;
   return {meta:{changes:1}};
  }
  return {meta:{changes:0}};
 }
}}}}};
const env={DB,OPENLENS_OWNER_EMAIL:'owner@example.test'};
const rpc=async(method,params={},headers={})=> (await worker.fetch(new Request('https://example.test/mcp',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}),env)).json();
const owner={'oai-authenticated-user-email':'owner@example.test','oai-authenticated-user-id':'verified-site-user'};
assert.ok((await rpc('server/discover')).result.supportedVersions.includes('2026-07-28'));
assert.equal((await rpc('tools/list')).result.tools.length,4);
assert.equal((await rpc('tools/call',{name:'submit_cbu_snapshot',arguments:{} })).result.isError,true);
assert.equal((await rpc('tools/call',{name:'feed_status'}, {'oai-authenticated-user-email':'owner@example.test'})).result.isError,true);
assert.equal((await rpc('tools/call',{name:'feed_status'}, {...owner,'oai-authenticated-user-email':'viewer@example.test'})).result.isError,true);
assert.equal(writes,0);
const initial=await rpc('tools/call',{name:'feed_status'},owner);assert.equal(JSON.parse(initial.result.content[0].text).accepted,46);
const raw=Array.from({length:46},(_,i)=>({LotRaqami:String(123456789000+i),Predmeti:'TEST ONLY',Kategoriyasi:'TEST',ShartnomaRaqamiVaSanasi:'02.01.2024',XaridAmalgaOshirilganQiymatmingsomda:'1'}));
const post=rows=>rpc('tools/call',{name:'submit_cbu_snapshot',arguments:{snapshot_base64:Buffer.from(JSON.stringify(rows)).toString('base64')}},owner);
let good=await post(raw);assert.equal(good.result.isError,undefined);assert.equal(JSON.parse(good.result.content[0].text).accepted,46);assert.equal(writes,1);
const prior=row.payload;assert.equal((await post(raw.slice(0,1))).result.isError,true);assert.equal(row.payload,prior);assert.equal(writes,1);
assert.equal((await post([{bad:1}])).result.isError,true);assert.equal(writes,1);
console.log('PASS: MCP discovery, owner identity gate, accepted ingestion, invalid/coverage-drop rejection, no unauthorized writes.');
