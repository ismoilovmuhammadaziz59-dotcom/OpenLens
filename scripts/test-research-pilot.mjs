import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import fs from 'node:fs';import app from '../dist/server/index.js';
const db=new DatabaseSync(':memory:');db.exec(fs.readFileSync('drizzle/0006_pilot_feedback.sql','utf8'));
const env={
 OPENLENS_OWNER_EMAIL:'owner@example.test',
 DB:{prepare(sql){
   const p=db.prepare(sql);
   return {first:async()=>p.get(),bind(...a){return {run:async()=>({meta:{changes:Number(p.run(...a).changes)}})};}};
 }}
};
const url='https://local.test';
const call=(path,init={})=>app.fetch(new Request(url+path,init),env);
const status=async()=>call('/api/pilot/status').then(r=>r.json());
const valid={role:'academic',task:'method',completed:true,clarity:4,understood:true,duration:'2to5',consent:true};
const post=(obj,who='participant',origin=url,email='other@example.test')=>call('/api/pilot/submit',{method:'POST',headers:{'content-type':'application/json','origin':origin,'oai-authenticated-user-id':who,'oai-authenticated-user-email':email},body:JSON.stringify(obj)});
assert.equal((await status()).responses,0);assert.equal((await post(valid,'owner',url,'owner@example.test')).status,403);assert.equal((await post(valid,'')).status,403);assert.equal((await post(valid,'p','https://other.test')).status,403);assert.equal((await post({...valid,consent:false})).status,400);assert.equal((await post({...valid,clarity:7})).status,400);assert.equal((await post({...valid,name:'private'})).status,400);assert.equal((await post(valid)).status,201);assert.equal((await post(valid)).status,409);assert.equal((await status()).responses,1);assert.equal((await status()).meanClarity,null);assert.equal((await status()).understood,1);const row=db.prepare('SELECT * FROM pilot_feedback').get();assert.match(row.participant_key,/^[a-f0-9]{64}$/);assert.notEqual(row.participant_key,'participant');for(let i=0;i<4;i++)assert.equal((await post(valid,'tester-'+i)).status,201);assert.equal((await status()).meanClarity,4);
const d=await call('/study-results.json').then(r=>r.json());assert.equal(d.total.rows,6147);assert.equal(d.total.eligible,6038);assert.equal(d.total.z,59);assert.equal(d.total.iqr,109);assert.equal(d.total.both,59);assert.equal(d.total.jaccard,0.5413);assert.equal(d.total.union,109);assert.equal((await call('/OpenLens-Agreement-Replication.zip')).headers.get('Content-Type'),'application/zip');assert.equal((await call('/research-hub.html')).status,200);console.log('PASS frozen study counts, consent and owner exclusion, same-origin authorization, deduplication, input validation, privacy threshold, local-only test records');
