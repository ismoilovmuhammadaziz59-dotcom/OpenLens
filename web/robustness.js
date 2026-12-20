const $=id=>document.getElementById(id),fmt=n=>Number(n).toLocaleString('en-US'),pct=n=>n===null?'—':(n*100).toFixed(1)+'%';
function rows(id,values){$(id).replaceChildren(...values.map(data=>{const tr=document.createElement('tr');data.forEach(value=>{const td=document.createElement('td');td.textContent=value??'—';tr.append(td)});return tr}))}
fetch('robustness-results.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{
 const base=d.experiments[1],amount=d.experiments.at(-1);
 $('summary').textContent='The baseline flagged '+base.forest+' of '+fmt(base.scored)+' held-out contracts with the forest, and '+base.robust+' with the robust baseline; '+base.both+' flags were shared. Amount-only screening changes the forest list to '+amount.forest+' flags. This is sensitivity to feature choice, not improved accuracy.';
 rows('experiments',d.experiments.map(x=>[pct(x.trainFraction),x.seed,x.features,fmt(x.scored),x.forest,x.robust,x.both,pct(x.jaccard),pct(x.forestAgreementWithBaseline)]));
 $('stress').replaceChildren(...d.experiments.map(x=>{const row=document.createElement('div');row.className='research-bar';const label=document.createElement('span'),bar=document.createElement('progress'),n=document.createElement('strong');label.textContent=pct(x.trainFraction)+' · seed '+x.seed+(x.features==='Amount only'?' · amount only':'');bar.max=x.stressDenominator||1;bar.value=x.stress10;bar.setAttribute('aria-label',label.textContent+' newly flagged');n.textContent=x.stress10+' / '+x.stressDenominator;row.append(label,bar,n);return row}));
 rows('cohorts',d.grouped.map(x=>[x.method,x.total,x.training,x.heldOut,x.scored,x.trainEnd,x.testStart]));
 rows('quality',d.quality.map(x=>[x.dataset,x.rows,x.unique,x.positiveValue,x.validDate,x.sourceLinks]));
 $('evidence').textContent=d.validation.contractMatches+' of '+d.validation.proceduralLots+' procedural finding lot IDs match the contract sample; '+d.validation.heldoutMatches+' appear in the held-out sample. Confirmed fraud labels: '+d.validation.fraudLabels+'.';
 $('method').textContent=d.method;$('hash').textContent=d.datasetSHA256;
}).catch(()=>{$('summary').textContent='Frozen audit results could not be loaded.'});
