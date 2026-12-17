import app from '../dist/server/index.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
for (const name of ['OpenLens-Study.pdf','OpenLens-Replication.zip']) {
 const res=await app.fetch(new Request('https://example.test/'+name),{});
 assert.equal(res.status,200);
 assert.deepEqual(Buffer.from(await res.arrayBuffer()),fs.readFileSync('research/'+name));
}
for(const page of ['/','/model.html']){
 const body=await (await app.fetch(new Request('https://example.test'+page),{})).text();
 for(const lang of ['en','uz','ru'])assert.ok(body.includes('brief-'+lang));
}
