"use strict";
const regions=["Tashkent City","Tashkent Region","Fergana","Andijan","Namangan","Samarkand","Bukhara","Khorezm","Navoi","Jizzakh","Syrdarya","Kashkadarya","Surkhandarya","Karakalpakstan"];
const sectors=["Education","Healthcare","Infrastructure","Technology","Social services"];
const isDark=()=>document.documentElement.dataset.theme==="dark";
const originalColors=["#087f78","#44a69a","#77bcb0","#708ba4","#b7c6d3"];
const years=[2024,2025,2026];
let seed=4528; const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const records=[]; const base=[360,285,520,155,220];
for(const year of years) for(const region of regions) for(let i=0;i<sectors.length;i++) for(let k=0;k<3;k++){
  const sector=sectors[i],month=1+Math.floor(rand()*12),day=1+Math.floor(rand()*27);
  const cost=base[i]*(.55+rand()*.95)*(1+(year-2024)*.07)*(rand()<.018?3.8+rand()*3:1);
  records.push({id:"OL-"+String(records.length+1).padStart(4,"0"),year,region,sector,date:year+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0"),amount:Math.round(cost)*1000000});
}
function median(values){if(!values.length)return 0;let v=[...values].sort((a,b)=>a-b),m=Math.floor(v.length/2);return v.length%2?v[m]:(v[m-1]+v[m])/2}
for(const year of years)for(const sector of sectors){
 const peers=records.filter(r=>r.year===year&&r.sector===sector),med=median(peers.map(r=>r.amount)),mad=median(peers.map(r=>Math.abs(r.amount-med)));
 peers.forEach(r=>{r.peer=med;r.mad=mad;r.score=mad>0&&peers.length>=5?.6745*(r.amount-med)/mad:null});
}
const $=id=>document.getElementById(id), number=n=>n.toLocaleString("en-US"), sum=arr=>arr.reduce((s,r)=>s+r.amount,0), billion=n=>n/1e9, compact=n=>n>=1e12?(n/1e12).toFixed(2)+"T":n>=1e9?(n/1e9).toFixed(2)+"B":n>=1e6?(n/1e6).toFixed(0)+"M":number(n);
let view="overview", threshold=3.5,page=0,sort=0,visible=records;
const isFlag=r=>r.score!==null&&r.score>=threshold;
for(const [id,items] of [["year",years],["region",regions],["sector",sectors]])items.forEach(item=>{let o=document.createElement("option");o.value=item;o.textContent=item;$(id).append(o)});
function filtered(){return records.filter(r=>["year","region","sector"].every(key=>$(key).value==="all"||String(r[key])===$(key).value))}
function setView(next){view=next;for(const item of ["overview","explorer","alerts","method"]){$(item).hidden=item!==view;document.querySelector('[data-view="'+item+'"]').classList.toggle("active",item===view)}const copy={overview:["Overview","Public spending overview","Understand how expenditures are distributed and identify patterns worth reviewing."],explorer:["Data explorer","Explore expenditure data","Inspect, search and export the individual records behind the visualizations."],alerts:["Anomalies","Anomaly detection","Identify unusual spending patterns using a transparent statistical method."],method:["Methodology","How OpenLens works","Understand the dataset, statistical method and important limitations."]}[view];["crumb","pageTitle","pageSubtitle"].forEach((id,i)=>$(id).textContent=copy[i]);$("filterCount").parentElement.hidden=view==="method";render()}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.go)));$("learn").onclick=()=>setView("method");
["year","region","sector"].forEach(id=>$(id).onchange=()=>{page=0;render()});
$("reset").onclick=()=>{["year","region","sector"].forEach(id=>$(id).value="all");page=0;$("search").value="";$("onlyFlags").checked=false;render()};
$("threshold").oninput=e=>{threshold=Number(e.target.value);$("thresholdValue").textContent=threshold.toFixed(2);page=0;render()};
$("search").oninput=()=>{page=0;render()};$("onlyFlags").onchange=()=>{page=0;render()};$("sortAmt").onclick=()=>{sort=sort===-1?1:-1;page=0;render()};
$("prev").onclick=()=>{page--;render()};$("next").onclick=()=>{page++;render()};
function relevantRecords(){const q=$("search").value.toLowerCase().trim();let arr=visible.filter(r=>(!$("onlyFlags").checked||isFlag(r))&&(!q||[r.id,r.date,r.region,r.sector].join(" ").toLowerCase().includes(q)));return [...arr].sort((a,b)=>sort?sort*(a.amount-b.amount):b.date.localeCompare(a.date))}
function flagList(){return visible.filter(isFlag).sort((a,b)=>b.score-a.score)}
function render(){
 visible=filtered();const flags=flagList(),total=sum(visible);
 $("filterCount").textContent=number(visible.length)+" of "+number(records.length)+" records";$("navCount").textContent=flags.length;
 $("total").textContent=compact(total);$("count").textContent=number(visible.length);$("median").textContent=compact(median(visible.map(r=>r.amount)));$("flagged").textContent=flags.length;$("flagRate").textContent=visible.length?(flags.length/visible.length*100).toFixed(1)+"% of selected records":"No records selected";$("covered").textContent=new Set(visible.map(r=>r.region)).size+" regions represented";
 if(view==="overview"){renderDonut(total);renderBars();renderTrend();$("topFlags").innerHTML=flags.slice(0,3).map(r=>'<div class="flag-row" data-record="'+r.id+'" role="button" tabindex="0"><span class="flag-badge">◇</span><div class="meta"><strong>'+r.sector+'</strong><small>'+r.region+' · '+r.id+'</small></div><div class="amount">'+compact(r.amount)+' UZS<small>Z-score '+r.score.toFixed(1)+'</small></div></div>').join("")||'<div class="empty">No review flags match these filters.</div>'}
 if(view==="explorer"){let arr=relevantRecords(),pages=Math.max(1,Math.ceil(arr.length/12));page=Math.max(0,Math.min(page,pages-1));$("recordLabel").textContent=arr.length+" matching records";$("pageLabel").textContent="Page "+(page+1)+" of "+pages;$("next").disabled=page>=pages-1;$("prev").disabled=page===0;$("records").innerHTML=arr.slice(page*12,page*12+12).map(r=>'<tr><td><strong>'+r.id+'</strong></td><td>'+r.date+'</td><td>'+r.region+'</td><td>'+r.sector+'</td><td>'+number(r.amount)+'</td><td><span class="status '+(isFlag(r)?"review":"")+'">'+(isFlag(r)?"Review":"Not flagged")+'</span></td><td><button class="text-btn" data-record="'+r.id+'">Details</button></td></tr>').join("")||'<tr><td colspan="7" class="empty">No matching records.</td></tr>'}
 if(view==="alerts"){$("alertTotal").textContent=flags.length;$("alertsBody").innerHTML=flags.map(r=>'<tr><td><strong>'+r.id+'</strong><br><small>'+r.date+'</small></td><td>'+r.region+'<br><small>'+r.sector+'</small></td><td>'+compact(r.amount)+' UZS</td><td>'+compact(r.peer)+' UZS</td><td><span class="status review">'+r.score.toFixed(2)+'</span></td><td><button class="text-btn" data-record="'+r.id+'">Inspect</button></td></tr>').join("")||'<tr><td colspan="6" class="empty">No records exceed this threshold.</td></tr>'}
}
function renderDonut(total){const colors=isDark()?["#38bdf8","#a78bfa","#2dd4bf","#60a5fa","#e7b66a"]:originalColors;let start=0,segments=[];$("donutTotal").textContent=compact(total);$("sectorLegend").innerHTML=sectors.map((s,i)=>{let val=sum(visible.filter(r=>r.sector===s)),pct=total?100*val/total:0,end=start+pct;segments.push(colors[i]+" "+start+"% "+end+"%");start=end;return '<div class="sector-row"><i style="background:'+colors[i]+'"></i><span>'+s+'</span><strong>'+pct.toFixed(1)+'%</strong></div>'}).join("");$("donut").style.background=total?"conic-gradient("+segments.join(",")+")":(isDark()?"#26344b":"#e7ecec")}
function renderBars(){let values=regions.map(s=>[s,sum(visible.filter(r=>r.region===s))]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,6);let max=values[0]?.[1]||1;$("regionBars").innerHTML=values.map(([r,v])=>'<div class="bar-row"><span>'+r+'</span><div class="bar-track"><div class="bar-fill" style="width:'+100*v/max+'%"></div></div><strong>'+billion(v).toFixed(1)+'</strong></div>').join("")||'<div class="empty">No spending to display.</div>'}
let chartPoints=[];
function renderTrend(){
 const canvas=$("trend"),rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
 const dpr=window.devicePixelRatio||1,w=rect.width,h=rect.height;canvas.width=w*dpr;canvas.height=h*dpr;let ctx=canvas.getContext("2d");ctx.scale(dpr,dpr);
 const selected=$("year").value,ys=selected==="all"?years:[Number(selected)],months=ys.flatMap(y=>Array.from({length:12},(_,i)=>y+"-"+String(i+1).padStart(2,"0")));
 let totals=months.map(m=>billion(sum(visible.filter(r=>r.date.startsWith(m))))),max=Math.max(...totals,1),step=Math.pow(10,Math.floor(Math.log10(max/4))),limit=Math.ceil(max/(step*4))*step*4;
 const pad={l:46,t:12,r:13,b:29},iw=w-pad.l-pad.r,ih=h-pad.t-pad.b;
 ctx.font="11px system-ui";ctx.textAlign="right";ctx.textBaseline="middle";ctx.strokeStyle=isDark()?"#2b3c54":"#e8eded";ctx.fillStyle=isDark()?"#a4b4ca":"#74868a";for(let i=0;i<=4;i++){let y=pad.t+ih*(1-i/4);ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.stroke();ctx.fillText((limit*i/4).toFixed(limit<4?1:0),pad.l-8,y)}
 chartPoints=totals.map((v,i)=>({x:pad.l+iw*i/(totals.length-1),y:pad.t+ih*(1-v/limit),m:months[i],v}));
 let gradient=ctx.createLinearGradient(0,pad.t,0,h-pad.b);gradient.addColorStop(0,isDark()?"rgba(56,189,248,.24)":"rgba(8,127,120,.21)");gradient.addColorStop(1,isDark()?"rgba(56,189,248,.015)":"rgba(8,127,120,.015)");
 ctx.beginPath();chartPoints.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.lineTo(w-pad.r,h-pad.b);ctx.lineTo(pad.l,h-pad.b);ctx.closePath();ctx.fillStyle=gradient;ctx.fill();
 ctx.beginPath();chartPoints.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle=isDark()?"#38bdf8":"#087f78";ctx.lineWidth=2.4;ctx.lineJoin="round";ctx.stroke();
 ctx.textAlign="center";ctx.fillStyle=isDark()?"#a4b4ca":"#74868a";ctx.font="11px system-ui";const stride=selected==="all"?6:Math.max(1,Math.ceil(12/(w/57)));chartPoints.forEach((p,i)=>{if(i%stride===0){let label=new Date(p.m+"-01T00:00:00").toLocaleDateString("en",{month:"short",...(selected==="all"?{year:"2-digit"}:{})});ctx.fillText(label,p.x,h-11)}});
 canvas.setAttribute("aria-label","Monthly spending chart, "+months[0]+" through "+months.at(-1)+", maximum "+max.toFixed(2)+" billion UZS");
}
$("trend").onmousemove=e=>{if(!chartPoints.length)return;let rect=$("trend").getBoundingClientRect(),x=e.clientX-rect.left,p=chartPoints.reduce((a,b)=>Math.abs(a.x-x)<Math.abs(b.x-x)?a:b);let tip=$("trendTip");tip.hidden=false;tip.textContent=p.m+" · "+p.v.toFixed(2)+"B UZS";tip.style.left=Math.max(0,Math.min(p.x-50,rect.width-155))+"px";tip.style.top=Math.max(0,p.y-34)+"px"};$("trend").onmouseleave=()=>{$("trendTip").hidden=true};

window.addEventListener("resize",()=>{if(view==="overview")renderTrend()});
function openRecord(id){let r=records.find(r=>r.id===id);if(!r)return;$("detailTitle").textContent=r.id+" · "+r.sector;let pairs=[["Region",r.region],["Date",r.date],["Expenditure",number(r.amount)+" UZS"],["Peer median",number(r.peer)+" UZS"],["Robust Z-score",r.score===null?"Unavailable":r.score.toFixed(2)],["Status",isFlag(r)?"Review required":"Not flagged"]];$("detailBody").innerHTML='<div class="detail-grid">'+pairs.map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join("")+'</div><div class="detail-note">'+(isFlag(r)?"This expenditure is unusually high relative to comparable synthetic records. The selected threshold is "+threshold.toFixed(2)+". Review context before drawing any conclusions.":"This expenditure does not exceed the selected high-outlier threshold of "+threshold.toFixed(2)+".")+" No real-world conclusions can be drawn from synthetic data.</div>";$("detail").showModal()}
document.addEventListener("click",e=>{let el=e.target.closest("[data-record]");if(el)openRecord(el.dataset.record)});document.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches(".flag-row")){e.preventDefault();openRecord(e.target.dataset.record)}});$("closeDetail").onclick=()=>$("detail").close();
function exportCSV(){let arr=view==="explorer"?relevantRecords():view==="alerts"?flagList():view==="method"?records:visible;let csv=["record_id,date,region,sector,amount_uzs,peer_median_uzs,robust_z_score,flagged,source",...arr.map(r=>[r.id,r.date,r.region,r.sector,r.amount,r.peer,r.score===null?"":r.score.toFixed(4),isFlag(r),"SYNTHETIC_DEMO"].join(","))].join("\n");let url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download="openlens-demonstration.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$("export").onclick=exportCSV;document.querySelectorAll("[data-export]").forEach(b=>b.onclick=exportCSV);
render();
