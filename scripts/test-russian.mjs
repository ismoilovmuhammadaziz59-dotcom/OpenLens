import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import worker from '../dist/server/index.js';
const ru=fs.readFileSync('web/ru.js','utf8');
for(let [f,page,start,end,name] of [['command','index','const dict=','let lang=','dict'],['intelligence','intelligence','const words=','let lang=','words'],['cases','cases','const words=','let lang=','words'],['model-ui','model','const words=','let lang=','words'],['real','procurement','const en=','let lang=','en']]){
 const s=fs.readFileSync('web/'+f+'.js','utf8');let code=s.slice(s.indexOf(start),s.indexOf(end));if(f==='intelligence')code+=s.slice(s.indexOf('Object.assign(words,'),s.indexOf('const t='));
 const missing=vm.runInNewContext(ru+';'+code+';Object.keys('+name+').filter(k=>ruText("'+f+'",k,null)===null)');
 assert.equal(missing.length,0,f+': '+missing.join(', '));
 const html=await worker.fetch(new Request('https://test.invalid/'+page+'.html'),{}).then(r=>r.text());assert.ok(html.includes('id="ru"'));assert.ok(html.indexOf('src="ru.js"')<html.indexOf('src="'+f+'.js"'));
}
const cases=JSON.parse(fs.readFileSync('data/cases.json')).records;
for(const c of cases)assert.ok(vm.runInNewContext(ru+';RU_CASES['+JSON.stringify(c.id)+']'),c.id);
console.log('PASS: all five main page dictionaries, language controls and 11 Russian decision summaries.');
