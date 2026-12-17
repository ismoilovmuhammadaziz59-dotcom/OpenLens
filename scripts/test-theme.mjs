import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import worker from '../dist/server/index.js';
const files=fs.readdirSync('web').filter(x=>x.endsWith('.html'));
for(const file of files){
 const css='modern-'+file.replace('.html','.css');
 const html=fs.readFileSync('web/'+file,'utf8');
 assert(html.includes('data-theme="dark"'));assert(html.includes('id="modernTheme" rel="stylesheet" href="'+css+'"'));
 assert(!html.includes('media="not all"'));assert(!html.includes('theme-toggle.css'));assert(!html.includes('theme.js'));
 const res=await worker.fetch(new Request('https://example.test/'+css),{});assert.equal(res.status,200);
 assert((await res.text()).includes('Modern Data Science visual accents'));
}
const js=fs.readFileSync('web/theme.js','utf8');const root={dataset:{}},sheet={media:'not all'};
vm.runInNewContext(js,{document:{documentElement:root,getElementById:()=>sheet},localStorage:{getItem:()=>'original'}});
assert.equal(root.dataset.theme,'dark');assert.equal(sheet.media,'all');assert(!js.includes('Original theme'));assert(!js.includes('themeSwitch'));
console.log('PASS: all '+files.length+' pages permanently use the modern dark theme without a switch.');
