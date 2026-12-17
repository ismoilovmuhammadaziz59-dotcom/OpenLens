const get=id=>document.getElementById(id),pct=n=>(100*n).toFixed(1)+'%',fmt=n=>n.toLocaleString('en-US');
function add(parent,tag,value){let x=document.createElement(tag);x.textContent=value;parent.append(x);return x}
function show(d){
 const omit=get('omit');
 for(const s of d.sources)omit.add(new Option(s.name,s.name));
 function render(){const v=d.sources.find(s=>s.name===omit.value)?.without||d.total;get('metrics').replaceChildren();for(const [k,n] of [['Scored',fmt(v.n)],['Shared flags',v.both],['Either method',v.union],['Agreement',pct(v.both/v.union)]])add(add(get('metrics'),'div',k),'strong',n);get('fill').style.width=pct(v.both/v.union);get('summary').textContent=(omit.value?'Excluding '+omit.value:'Full sample')+': Robust Z flagged '+v.z+' records; IQR flagged '+v.iqr+'. '+(v.union-v.both)+' were selected by only one method.'}
 omit.onchange=render;render();
 d.overlap.forEach((row,i)=>{const tr=add(get('matrix'),'tr','');add(tr,'th',['Robust Z','IQR','Isolation Forest','Local Outlier Factor'][i]);row.forEach(n=>{const c=add(tr,'td',n);c.style.background='rgba(10,149,135,'+(.04+.25*n/d.budget)+')'})});
 for(const s of d.supplier){const tr=add(get('suppliers'),'tr','');for(const n of [s.name,fmt(s.known)+' / '+fmt(s.n),pct(s.knownValue),s.repeat,pct(s.top),pct(s.topAll)])add(tr,'td',n)}
 get('print').onclick=()=>window.print()
}
fetch('review-results.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(show).catch(()=>get('summary').textContent='Results unavailable. Download the replication kit for the frozen tables.');
