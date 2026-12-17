import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import worker from '../dist/server/index.js';
const seed=JSON.parse(fs.readFileSync('data/cbu-feed.json'));
const {normalizeCBU,cbuFeed}=vm.runInNewContext(fs.readFileSync('worker/feed.js','utf8')+'\n;({normalizeCBU,cbuFeed})',{CBU_SEED:seed,crypto,AbortSignal,TextDecoder,Uint8Array,console,fetch});
const make=(lot,date='02.01.2024',amount='1.23')=>({LotRaqami:lot,Predmeti:'Test item',Kategoriyasi:'Test',ShartnomaRaqamiVaSanasi:date,XaridAmalgaOshirilganQiymatmingsomda:amount});
const rows=[make('123456789001'),make('123456789002'),make('123456789002'),make('123456789003','30.02.2024'),make('0')];
let parsed=normalizeCBU(rows);assert.equal(parsed.records.length,1);assert.equal(parsed.records[0].amount,1230);assert.equal(parsed.summary,1);assert.equal(parsed.invalid,1);assert.equal(parsed.conflicting,2);assert.throws(()=>normalizeCBU([{other:1}]));
// Database double implements the exact SQL state transitions.
let state, calls=0;const db={prepare(sql){return {bind(...a){return {first:async()=>({...state}),run:async()=>{
 let changes=0;if(sql.startsWith('INSERT')){if(!state){state={payload:a[1],next_check:a[2],last_attempt:a[3],status:a[4]};changes=1}}
 else if(sql.includes('last_attempt=?')){if(state.next_check<=a[4]){Object.assign(state,{next_check:a[0],last_attempt:a[1],status:a[2]});changes=1}}
 else if(sql.includes('payload=?')){if(state.next_check===a[4]){Object.assign(state,{payload:a[0],next_check:a[1],status:a[2]});changes=1}}
 else if(state.next_check===a[2]){state.status=a[0];changes=1}return {meta:{changes}}
 }}}}}};
const successRows=Array.from({length:46},(_,i)=>make('123456789'+String(i).padStart(3,'0')));
let f=async()=>{calls++;return new Response(JSON.stringify(successRows))};
const now=1_800_000_000_000;
let updated=await cbuFeed({DB:db},{fetcher:f,now});assert.equal(updated.storage,'database');assert.equal(updated.refreshStatus,'updated');assert.equal(updated.records.length,46);
await cbuFeed({DB:db},{fetcher:f,now:now+100});assert.equal(calls,1);
let error=await cbuFeed({DB:db},{fetcher:async()=>new Response('bad',{status:503}),now:now+86400000});assert.equal(error.refreshStatus,'refresh failed; last good data retained');assert.equal(error.sha256,updated.sha256);
let drop=await cbuFeed({DB:db},{fetcher:async()=>new Response(JSON.stringify([make('123456789001')])),now:now+86400000+3600000});assert.equal(drop.sha256,updated.sha256);
let snapshot=await worker.fetch(new Request('https://example.test/api/cbu-feed'),{}).then(r=>r.json());assert.equal(snapshot.records.length,46);assert.equal(snapshot.sourceRows,80);assert.equal(snapshot.conflicting,14);assert.equal(snapshot.storage,'bundled snapshot');assert.equal((await worker.fetch(new Request('https://example.test/feed.html'),{})).status,200);
console.log('PASS: parser, dates, duplicate quarantine, UZS conversion, refresh lease, cache throttle, failure retention, coverage guard, real seed.');
