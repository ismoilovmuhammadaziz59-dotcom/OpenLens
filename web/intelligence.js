"use strict";
const $=id=>document.getElementById(id);
const words={modelNav:["Model laboratory","Model laboratoriyasi"],casesNav:["Official decisions","Rasmiy qarorlar"],
workspace:["WORKSPACE","ISH MAYDONI"],overview:["Overview","Umumiy ko‘rinish"],contracts:["Contract intelligence","Shartnomalar tahlili"],prices:["Price benchmarks","Narx mezonlari"],budget:["Budget execution","Budjet ijrosi"],sources:["Sources & checks","Manbalar va tekshiruvlar"],side:["Source-linked research · not a corruption verdict.","Manbali tadqiqot · korrupsiya haqidagi hukm emas."],intelligence:["Intelligence","Tahliliy markaz"],export:["Export CSV","CSV yuklash"],eyebrow:["UZBEKISTAN · CIVIC DATA RESEARCH","O‘ZBEKISTON · OCHIQ MA’LUMOTLAR"],loading:["Loading official-source records…","Rasmiy ma’lumotlar yuklanmoqda…"],search:["Search","Qidirish"],method:["Procurement method","Xarid turi"],reset:["Reset","Tozalash"],methodCount:["Procurement methods","Xarid turlari"],methodNote:["Count of contracts in the selected sample.","Tanlangan namunadagi shartnomalar soni."],supplierShare:["Supplier concentration","Yetkazib beruvchilar ulushi"],supplierNote:["Top suppliers by reported contract value in this sample, not the national market.","Namuna qiymati bo‘yicha yetkazib beruvchilar; milliy bozor emas."],contractTable:["DXMAP contract register","DXMAP shartnomalari"],prev:["Previous","Oldingi"],next:["Next","Keyingi"],priceCase:["Source-linked price comparison","Manbali narx taqqoslash"],priceCaseNote:["One actual contract matched by ENKT product code to available reference certificates.","Bitta shartnoma ENKT kodi orqali mavjud ma’lumotnomalarga moslandi."],lotDetail:["Original contract details","Asl shartnoma tafsilotlari"],referenceTable:["Reference certificate explorer","Narx ma’lumotnomalari"],productCode:["ENKT code","ENKT kodi"],matchOnly:["Bedsheet code","Choyshab kodi"],quarter:["Quarter","Chorak"],sort:["Sort by","Saralash"],actual:["Actual execution","Amaldagi ijro"],execution:["Execution rate","Ijro foizi"],gap:["Absolute gap","Mutlaq farq"],budgetTable:["Agency budget execution","Idoralar budjet ijrosi"],budgetNote:["Amounts in million UZS as reported. Parent and subcategory overlaps are not aggregated. Budget variance is not evidence of fraud.","Hisobotdagi mln so‘m. Ustma-ust toifalar jamlanmaydi. Budjet farqi firibgarlik dalili emas."],sourceTitle:["Source inventory","Manbalar ro‘yxati"],sourceIntro:["Official pages were saved by the project contributor; Open Budget was exported from the public portal. Each file is recorded with a SHA-256 fingerprint.","Rasmiy sahifalar loyiha ishtirokchisi tomonidan saqlangan; Ochiq budjet ochiq portaldan yuklangan. Har bir fayl SHA-256 bilan qayd etilgan."],limits:["Data limitations","Ma’lumot cheklovlari"],limitsText:["Snapshots, not a live feed or representative national dataset. No certificate dates or units are supplied in the reference list; matching code does not guarantee equivalent specifications. Contract totals are not payments. Budget duplicate conflicts and nested rows are withheld.","Bu jonli oqim yoki milliy vakillik namunasi emas. Ma’lumotnoma ro‘yxatida sana va birlik yo‘q; bir xil kod bir xil spetsifikatsiyani kafolatlamaydi. Shartnoma summasi to‘lov emas. Takroriy zid va ichki budjet qatorlari kiritilmadi."],validation:["Validation","Tekshiruv"],validationText:["Deduplication, positive numeric values, source identifiers and contract line arithmetic are checked. Price comparison is exploratory, not a trained fraud classifier. Audit-linked ground truth and independent evaluation remain necessary.","Takrorlar, musbat sonlar, manba identifikatorlari va xarid arifmetikasi tekshirildi. Narx taqqoslash tadqiqot uchun; firibgarlik klassifikatori emas. Audit dalillari va mustaqil baholash zarur."],
contractSub:["Explore source-linked contract values, purchasing methods and supplier concentration.","Manbali shartnoma qiymatlari, xarid turlari va yetkazib beruvchilar ulushini o‘rganing."],pricesSub:["Compare reported unit prices with official reference certificates by product code.","Birlik narxlarini mahsulot kodi bo‘yicha rasmiy ma’lumotnomalar bilan taqqoslang."],budgetSub:["Explore reported planned and actual expenditure by agency and quarter.","Idoralar va choraklar bo‘yicha reja va amaldagi xarajatlarni o‘rganing."],sourcesSub:["Review the evidence, import checks and withheld records.","Dalillar, import tekshiruvlari va kiritilmagan qatorlarni ko‘ring."],
contractsNotice:["Selected DXMAP snapshot; contract values are not payments. Supplier shares are descriptive, not wrongdoing.","DXMAP tanlangan nusxasi; shartnoma qiymati to‘lov emas. Yetkazib beruvchi ulushi huquqbuzarlik emas."],pricesNotice:["Exploratory comparison only: reference dates, measurement units and specifications are not verified.","Faqat tadqiqot uchun: ma’lumotnoma sanalari, o‘lchov birliklari va spetsifikatsiyalar tasdiqlanmagan."],budgetNotice:["Open Budget and historical ministry reports are separate from procurement records. Do not combine periods or source units.","Ochiq budjet ma’lumotlari xarid yozuvlaridan alohida. Ularni qo‘shmang."],sourcesNotice:["All datasets retain their original source links; no credentials or raw signed-in HTML are included.","Barcha ma’lumotlar manba havolalarini saqlaydi; login yoki asl HTML kiritilmagan."],
all:["All","Barchasi"],record:["Record","Yozuv"],buyer:["Purchaser","Buyurtmachi"],supplier:["Supplier","Yetkazib beruvchi"],date:["Contract date","Shartnoma sanasi"],value:["Value (UZS)","Qiymat (so‘m)"],source:["Source","Manba"],reportedValue:["Reported contract value","Shartnoma qiymati"],contractCount:["Contracts","Shartnomalar"],supplierCount:["Suppliers","Yetkazib beruvchilar"],sample:["Filtered sample","Tanlangan namuna"],unitPrice:["Contract unit price","Birlik narxi"],referenceMedian:["Reference median","Ma’lumotnoma medianasi"],referenceCount:["Matching references","Mos ma’lumotnomalar"],minimum:["Minimum reference","Eng past mezon"],median:["Median reference","Median mezon"],maximum:["Maximum reference","Eng yuqori mezon"],difference:["Difference from median","Medianadan farq"],notProof:["Exploratory difference, not proof of overpricing.","Tadqiqotdagi farq, ortiqcha narx isboti emas."],certificate:["Certificate","Ma’lumotnoma"],item:["Product / code","Mahsulot / kod"],quantity:["Reported quantity","Miqdor"],price:["Reported average (UZS)","O‘rtacha narx (so‘m)"],agency:["Agency","Idora"],plan:["Plan (million UZS)","Reja (mln so‘m)"],actualM:["Actual (million UZS)","Ijro (mln so‘m)"],gapM:["Actual − plan (million UZS)","Ijro − reja (mln so‘m)"],agencyRows:["Agency rows","Idora qatorlari"],medianExecution:["Median execution rate","Median ijro foizi"],overPlan:["Above plan","Rejadan yuqori"],notSum:["Rows, not combined budgets","Qatorlar, jamlanma budjet emas"],none:["No matching records","Mos yozuv yo‘q"],failed:["Unable to load data.","Ma’lumotlarni yuklab bo‘lmadi."],withheld:["Conflicting entries withheld","Zid qatorlar kiritilmadi"],sourceRows:["rows in source snapshot","manba qatorlari"],report:["Open source","Manbani ochish"]};
let lang=(["en","uz","ru"].includes(localStorage.getItem("openlens-intel-lang"))?localStorage.getItem("openlens-intel-lang"):"en"),view=["contracts","prices","budget","sources"].includes(location.hash.slice(1))?location.hash.slice(1):"contracts",data=[],meta={},pages={c:0,r:0,b:0},filtered=[];
Object.assign(words,{procurementNav:["Procurement records","Xarid yozuvlari"],analysisNav:["Statistical review","Statistik tahlil"],network:["Buyer–supplier relationships","Buyurtmachi va yetkazuvchi aloqalari"],networkNote:["Select a buyer to explore connected named suppliers. Anonymized suppliers are excluded.","Buyurtmachining nomi ma’lum yetkazuvchilarini ko‘ring. Yashirilgan nomlar chiqarilgan."],links:["Connected suppliers","Bog‘langan yetkazuvchilar"],contractsNav:["Contracts & suppliers","Shartnomalar va yetkazuvchilar"]});words.contracts=words.contractsNav;Object.assign(words,{buyerType:["Buyer type","Buyurtmachi turi"],Budget:["Budget","Budjet"],Corporate:["Corporate","Korporativ"]});
const t=k=>(lang==="ru"?ruText("intelligence",k,words[k]?.[0]):words[k]?.[lang==="uz"?1:0])||k;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=(n,dp=0)=>Number.isFinite(n)?n.toLocaleString(lang==="ru"?"ru-RU":lang==="uz"?"uz-UZ":"en-US",{maximumFractionDigits:dp}):"—";
const pct=n=>Number.isFinite(n)?fmt(n,1)+"%":"—";
const median=a=>{if(!a.length)return NaN;let x=[...a].sort((a,b)=>a-b),i=Math.floor(x.length/2);return x.length%2?x[i]:(x[i-1]+x[i])/2};
const group=(a,k,v)=>{let g=new Map();for(const r of a)g.set(k(r),(g.get(k(r))||0)+v(r));return [...g].sort((a,b)=>b[1]-a[1])};
const byKind=k=>data.filter(r=>r.kind===k);
const link=(r,label)=>'<a href="'+esc(r.source)+'" target="_blank" rel="noreferrer">'+esc(label||t("report"))+'</a>';
const metric=(label,val,foot)=>'<article class="metric"><div class="metric-head">'+esc(label)+'</div><div class="metric-value">'+esc(val)+'</div><div class="metric-foot">'+esc(foot)+'</div></article>';
const header=keys=>'<tr>'+keys.map(k=>'<th>'+esc(t(k))+'</th>').join("")+'</tr>';
const tr=values=>'<tr>'+values.map(v=>'<td>'+v+'</td>').join("")+'</tr>';
const bar=(label,value,max,display)=>'<div class="int-bar"><span>'+esc(label)+'</span><b>'+esc(display)+'</b><div class="int-track"><span class="int-fill" style="width:'+Math.max(0,Math.min(100,max?value/max*100:0))+'%"></span></div></div>';
const matches=(r,s,keys)=>keys.some(k=>String(r[k]??"").toLowerCase().includes(s.toLowerCase()));
function choose(el,values){let old=el.value;el.replaceChildren(new Option(t("all"),""));values.forEach(v=>el.append(new Option(lang==="ru"?RU_LABELS[v]||v:v,v)));if([...el.options].some(o=>o.value===old))el.value=old;}
function pageRows(a,k,element){let n=Math.max(1,Math.ceil(a.length/15));pages[k]=Math.max(0,Math.min(n-1,pages[k]));$(element).textContent=(pages[k]+1)+" / "+n+" · "+a.length;document.querySelector('[data-page="'+k+':-1"]').disabled=pages[k]===0;document.querySelector('[data-page="'+k+':1"]').disabled=pages[k]>=n-1;return a.slice(pages[k]*15,pages[k]*15+15)}
function contracts(){
 let a=byKind("contract").filter(r=>matches(r,$("contractSearch").value,["id","buyer","supplier","method"])&&(!$("method").value||r.method===$("method").value)&&(!$("buyerType").value||r.buyerType===$("buyerType").value)),sum=a.reduce((n,r)=>n+r.amount,0);
 filtered=a;
 renderNetwork(a.filter(r=>!r.supplier.includes("(name omitted)")));
 $("contractMetrics").innerHTML=metric(t("contractCount"),fmt(a.length),t("sample"))+metric(t("reportedValue"),fmt(sum,2),"UZS · "+t("sample"))+metric(t("supplierCount"),fmt(new Set(a.filter(r=>!r.supplier.includes("(name omitted)")).map(r=>r.supplier)).size),t("sample"));
 let m=group(a,r=>r.method,()=>1),s=group(a.filter(r=>!r.supplier.includes("(name omitted)")),r=>r.supplier,r=>r.amount);
 $("methodBars").innerHTML=m.map(([k,v])=>bar(lang==="ru"?RU_LABELS[k]||k:k,v,m[0]?.[1],fmt(v))).join("")||esc(t("none"));
 $("supplierBars").innerHTML=s.slice(0,7).map(([k,v])=>bar(k,v,s[0]?.[1],pct(sum?v/sum*100:NaN))).join("")||esc(t("none"));
 $("contractNote").textContent=a.length+" · "+t("sample");$("contractHead").innerHTML=header(["record","buyer","buyerType","supplier","method","date","value"]);
 $("contractRows").innerHTML=pageRows(a,"c","contractPage").map(r=>tr([link(r,r.id),esc(r.buyer),esc(t(r.buyerType)),esc(r.supplier),esc(lang==="ru"?RU_LABELS[r.method]||r.method:r.method),esc(r.date),esc(fmt(r.amount,2))])).join("")||tr([esc(t("none"))]);
}
function prices(){
 let line=byKind("line")[0],refs=byKind("reference"),a=refs.filter(r=>matches(r,$("referenceSearch").value,["id","buyer","item","code"])&&(!$("referenceCode").value||r.code===$("referenceCode").value));filtered=a;
 if(line){
 let p=refs.filter(r=>r.code===line.code).map(r=>r.price),m=median(p),delta=Number.isFinite(m)&&m>0?(line.price/m-1)*100:NaN;
 $("caseMetrics").innerHTML=metric(t("unitPrice"),fmt(line.price,2)+" UZS",line.item+" · "+line.quantity+" "+line.unit)+metric(t("referenceMedian"),fmt(m,2)+" UZS",line.code)+metric(t("referenceCount"),fmt(p.length),t("difference")+": "+(delta>=0?"+":"")+pct(delta));
 let max=Math.max(line.price,...p);$("pricePlot").innerHTML=[[t("minimum"),p.length?Math.min(...p):NaN],[t("median"),m],[t("unitPrice"),line.price],[t("maximum"),p.length?Math.max(...p):NaN]].map(([k,v],i)=>'<div class="plot-row"><span>'+esc(k)+'</span><div class="int-track"><span class="int-fill '+(i===2?"actual":"")+'" style="width:'+(Number.isFinite(v)?v/max*100:0)+'%"></span></div><b>'+fmt(v,2)+'</b></div>').join("");
 $("caseConclusion").textContent=t("notProof")+" "+t("pricesNotice");$("caseSource").href=line.source;
 }
 $("referenceNote").textContent=a.length+" · "+t("referenceCount")+" · "+t("pricesNotice");$("referenceHead").innerHTML=header(["certificate","item","buyer","quantity","price","source"]);
 $("referenceRows").innerHTML=pageRows(a,"r","referencePage").map(r=>tr([esc(r.id),esc(r.item)+'<span class="sub">'+esc(r.code)+'</span>',esc(r.buyer),esc(fmt(r.quantity,3)),esc(fmt(r.price,2)),link(r)])).join("")||tr([esc(t("none"))]);
}
const budgetCopy = {
 en:{labels:["Full year","9 months","6 months","Q1"],planAbsent:"Plan not published in this table",unit:"billion UZS",note:"2025 actual execution as published in billion UZS. The four reporting periods are cumulative: do not add them together. Planned amounts are unavailable in this source.",preview:"Preview · The 2025 figures are staged in this budget view, not added to production search."},
 uz:{labels:["Yillik","9 oylik","6 oylik","1-chorak"],planAbsent:"Bu jadvalda reja e’lon qilinmagan",unit:"mlrd so‘m",note:"2025-yil amaldagi ijrosi manbada mlrd so‘mda berilgan. To‘rt davr jamlanma: ularni bir-biriga qo‘shmang. Bu manbada reja ko‘rsatilmagan.",preview:"Sinov versiyasi · 2025-yil raqamlari bu sahifada mavjud, ammo asosiy qidiruvga hali qo‘shilmagan."},
 ru:{labels:["Год","9 месяцев","6 месяцев","I квартал"],planAbsent:"План в этой таблице не опубликован",unit:"млрд сумов",note:"Исполнение за 2025 год приведено в млрд сумов. Все четыре периода накопительные: не складывайте их. Плановые суммы в источнике не указаны.",preview:"Предпросмотр · Данные за 2025 год доступны здесь и пока не добавлены в основной поиск."}
};
function set2025Periods(){
 const q=$("quarter"),old=q.value,previous=$("budget2025");
 if(!byKind("budget").some(r=>r.year===2025&&r.unit==="billion UZS"))return;
 const group=previous||document.createElement("optgroup");
 group.id="budget2025";group.label="2025 · MEF";
 group.replaceChildren(...[4,3,2,1].map((n,i)=>new Option("2025 · "+budgetCopy[lang].labels[i],"2025:"+n)));
 if(!previous)q.insertBefore(group,q.children[1]||null);
 if(byKind("budget").some(r=>r.year===2024&&r.quarter===4&&r.unit==="million UZS")&&!q.querySelector('option[value="2024:4"]')){
   const historic=q.querySelector('option[value="2024:3"]').parentElement;
   historic.prepend(new Option("2024 · "+budgetCopy[lang].labels[0],"2024:4"));
 }
 let history=q.querySelector('#budgetHistory');
 if(byKind("budget").some(r=>r.year<2023)){
   if(!history){history=document.createElement("optgroup");history.id="budgetHistory";history.label="2020–2022 · MEF";q.append(history)}
   history.replaceChildren(...[2022,2021,2020].filter(y=>byKind("budget").some(r=>r.year===y)).map(y=>new Option(y+" · "+budgetCopy[lang].labels[0],y+":4")));
 }
 let newPeriods=q.querySelector("#budgetQuarters");
 if(byKind("budget").some(r=>(r.year===2022&&r.quarter===1)||(r.year===2023&&[1,3].includes(r.quarter)))){
   if(!newPeriods){newPeriods=document.createElement("optgroup");newPeriods.id="budgetQuarters";newPeriods.label="2022–2023 · MEF";q.append(newPeriods)}
   newPeriods.replaceChildren(...[[2023,3],[2023,1],[2022,1]].filter(([y,n])=>byKind("budget").some(r=>r.year===y&&r.quarter===n)).map(([y,n])=>new Option(y+" · "+budgetCopy[lang].labels[4-n],y+":"+n)));
 }
 const annual=q.querySelector('option[value="2024:4"]');
 if(annual)annual.textContent="2024 · "+budgetCopy[lang].labels[0];
 const fromURL=new URLSearchParams(location.search).get("period");
 if(!previous&&[...q.options].some(o=>o.value===fromURL))q.value=fromURL;
 else if([...q.options].some(o=>o.value===old))q.value=old;
}
function budget(){
 set2025Periods();
 const period=$("quarter").value,is2025=period.startsWith("2025:"),is2024Annual=period==="2024:4",isHistory=/^202[0-2]:4$/.test(period),isQuarterPDF=["2022:1","2023:1","2023:3"].includes(period);
 const a=byKind("budget").filter(r=>r.year+":"+r.quarter===period&&matches(r,$("budgetSearch").value,["agency","code"]));
 const pair=r=>Number.isFinite(r.actual)&&Number.isFinite(r.plan);
 const ratio=r=>pair(r)&&r.plan>0?r.actual/r.plan*100:NaN;
 const sortSelect=$("budgetSort");
 for(const opt of sortSelect.options)if(opt.value!=="amount")opt.disabled=is2025;
 if(is2025&&sortSelect.value!=="amount")sortSelect.value="amount";
 const sort=sortSelect.value;
 a.sort((x,y)=>sort==="ratio"?((ratio(y)||-Infinity)-(ratio(x)||-Infinity)):sort==="gap"?((pair(y)?Math.abs(y.actual-y.plan):-1)-(pair(x)?Math.abs(x.actual-x.plan):-1)):((y.actual??-1)-(x.actual??-1)));
 filtered=a;
 const comparable=a.filter(pair),copy=budgetCopy[lang];
 $("budgetMetrics").innerHTML=metric(t("agencyRows"),fmt(a.length),t("notSum"))+
    (is2025?metric(t("actual"),copy.unit,copy.planAbsent):metric(t("medianExecution"),pct(median(a.map(ratio).filter(Number.isFinite))),t("sample"))+metric(t("overPlan"),comparable.length?fmt(comparable.filter(r=>r.actual>r.plan).length):"—",t("notProof")));
 const historical=!period.startsWith("2026:");
 const note=document.querySelector('#budget [data-i="budgetNote"]');
 if(is2025){
   note.textContent=copy.note;
   $("budgetHead").innerHTML="<tr>"+[t("agency"),t("actual")+" ("+copy.unit+")",t("source")].map(x=>"<th>"+esc(x)+"</th>").join("")+"</tr>";
 }else if(is2024Annual){
   const descriptions={en:"2024 annual amounts in million UZS (Table 15, official report). Actual expenditure matches the ministry web table for all 50 included agencies; plans are from the PDF only. Four conflicting agencies and aggregate rows were withheld. Do not add cumulative periods.",uz:"2024-yil yillik summalar mln so‘mda (rasmiy hisobot, 15-jadval). 50 idora ijrosi vazirlik veb-jadvali bilan mos; reja faqat PDFdan. To‘rtta tafovutli idora va jamlanma qatorlar chiqarildi. Davrlarni qo‘shmang.",ru:"Годовые суммы за 2024 год в млн сумов (таблица 15 официального отчёта). Исполнение 50 ведомств совпадает с веб-таблицей; план взят только из PDF. Четыре расхождения и сводные строки исключены. Не складывайте накопительные периоды."};
   note.textContent=descriptions[lang];$("budgetHead").innerHTML=header(["agency","plan","actualM","gapM","execution","source"]);
 }else if(isQuarterPDF){
   note.textContent={en:"Named agency totals from original Ministry reports, normalized to billion UZS; original Cyrillic labels retained. Amounts cross-checked across two PDF extraction methods. Do not sum cumulative periods.",uz:"Vazirlikning asl hisobotlaridan idora summalari, mlrd so‘mga keltirilgan. Asl kirill nomlari saqlangan. Jamlanma davrlarni qo‘shmang.",ru:"Итоги ведомств из оригинальных отчётов министерства, пересчитанные в млрд сумов. Сохранены исходные названия. Не складывайте накопительные периоды."}[lang];
   const h={en:["Plan (billion UZS)","Actual (billion UZS)","Gap (billion UZS)"],uz:["Reja (mlrd so‘m)","Ijro (mlrd so‘m)","Farq (mlrd so‘m)"],ru:["План (млрд сумов)","Исполнение (млрд сумов)","Разница (млрд сумов)"]};
   $("budgetHead").innerHTML="<tr>"+[t("agency"),...h[lang],t("execution"),t("source")].map(x=>"<th>"+esc(x)+"</th>").join("")+"</tr>";
 }else if(isHistory){
   note.textContent={en:"Annual first-level allocations in billion UZS. Plan and actual checked against the official PDF within 0.05 billion UZS; residual aggregates and disagreements excluded. The table retains the web source rounding.",uz:"Yillik birinchi darajali ajratmalar mlrd so‘mda. Reja va ijro rasmiy PDF bilan 0,05 mlrd so‘m chegarasida tekshirildi; umumiy va tafovutli qatorlar chiqarildi.",ru:"Годовые ассигнования первого уровня в млрд сумов. План и исполнение сверены с PDF с допуском 0,05 млрд сумов; агрегаты и расхождения исключены."}[lang];
   const h={en:["Plan (billion UZS)","Actual (billion UZS)","Gap (billion UZS)"],uz:["Reja (mlrd so‘m)","Ijro (mlrd so‘m)","Farq (mlrd so‘m)"],ru:["План (млрд сумов)","Исполнение (млрд сумов)","Разница (млрд сумов)"]};
   $("budgetHead").innerHTML="<tr>"+[t("agency"),...h[lang],t("execution"),t("source")].map(x=>"<th>"+esc(x)+"</th>").join("")+"</tr>";
 }else if(historical){
   const desc={en:"Source units: monetary scale not explicitly stated. Values are unconverted. 2024 periods are cumulative; 2023 is annual. Compare only within the selected period.",uz:"Manba birligi: pul miqyosi aniq ko‘rsatilmagan. Qiymatlar o‘zgartirilmagan. 2024 davrlari jamlanma, 2023 yillik. Faqat tanlangan davr ichida taqqoslang.",ru:"Единицы источника: денежный масштаб не указан явно. Значения не пересчитаны. Периоды 2024 года накопительные, 2023 — годовой. Сравнивайте только внутри выбранного периода."};
   const h={en:["Plan (source units)","Actual (source units)","Gap (source units)"],uz:["Reja (manba birligi)","Ijro (manba birligi)","Farq (manba birligi)"],ru:["План (ед. источника)","Исполнение (ед. источника)","Разница (ед. источника)"]};
   note.textContent=desc[lang];$("budgetHead").innerHTML="<tr>"+[t("agency"),...h[lang],t("execution"),t("source")].map(x=>"<th>"+esc(x)+"</th>").join("")+"</tr>";
 }else{note.textContent=t("budgetNote");$("budgetHead").innerHTML=header(["agency","plan","actualM","gapM","execution","source"]);}
 $("budgetRows").innerHTML=pageRows(a,"b","budgetPage").map(r=>{
   const agency=esc(r.agency)+'<span class="sub">'+esc(r.code)+(is2025?"":" · "+esc(r.period||r.year+" Q"+r.quarter))+'</span>';
   const value=fmt(r.actual,is2025?0:isQuarterPDF?4:1);
   if(is2025)return tr([agency,value,link(r)]);
   const r0=ratio(r);
   const bar=Number.isFinite(r0)?'<div class="ratio"><div class="int-track"><span class="int-fill" style="width:'+Math.min(100,Math.max(0,r0))+'%"></span></div>'+pct(r0)+'</div>':"—";
   return tr([agency,fmt(r.plan,isQuarterPDF?4:1),value,pair(r)?fmt(r.actual-r.plan,isQuarterPDF?4:1):"—",bar,link(r)]);
 }).join("")||tr([esc(t("none"))]);
}
function sources(){filtered=meta.sources||[];$("sourceRows").innerHTML=filtered.map(r=>'<div class="source-row"><div><strong>'+esc(r.file)+'</strong><small>'+r.rows+' '+esc(t("sourceRows"))+(Number.isInteger(r.accepted)?' · '+r.accepted+' '+(lang==='ru'?'новых уникальных':lang==='uz'?'yangi noyob':'new unique')+' · '+esc(r.captureDate):'')+' · SHA-256 '+esc(r.sha256)+'</small></div>'+link(r)+'</div>').join("")+'<p class="int-note">'+esc(t("withheld"))+': '+JSON.stringify(meta.withheldConflicts||{}).replace(/[{}"]/g,"")+' · '+(meta.budgetSubrowsExcluded||0)+(lang==='ru'?' вложенных строк бюджета исключено.':' nested budget rows excluded.')+'</p>'}
function render(){const sel=$("buyerType"),prior=sel.value;sel.replaceChildren(new Option(t("all"),""),new Option(t("Budget"),"Budget"),new Option(t("Corporate"),"Corporate"));sel.value=prior;document.documentElement.lang=lang;document.querySelectorAll("[data-i]").forEach(e=>e.textContent=t(e.dataset.i));$("en").classList.toggle("lang-on",lang==="en");$("uz").classList.toggle("lang-on",lang==="uz");$("ru").classList.toggle("lang-on",lang==="ru");$("title").textContent=t(view);$("subtitle").textContent=t(({contracts:"contractSub",prices:"pricesSub",budget:"budgetSub",sources:"sourcesSub"})[view]);$("notice").textContent=t(view+"Notice");for(let v of ["contracts","prices","budget","sources"]){$(v).hidden=view!==v;document.querySelector('[data-view="'+v+'"]').classList.toggle("active",view===v)};if(data.length)({contracts,prices,budget,sources})[view]()}
function langChange(v){lang=v;localStorage.setItem("openlens-intel-lang",v);choose($("method"),[...new Set(byKind("contract").map(r=>r.method))].sort());choose($("referenceCode"),[...new Set(byKind("reference").map(r=>r.code))].sort());render()}
$("en").onclick=()=>langChange("en");$("uz").onclick=()=>langChange("uz");$("ru").onclick=()=>langChange("ru");document.querySelectorAll("[data-view]").forEach(e=>e.onclick=()=>{view=e.dataset.view;history.replaceState(null,"","#"+view);render()});
for(let [id,key] of [["contractSearch","c"],["method","c"],["buyerType","c"],["referenceSearch","r"],["referenceCode","r"],["quarter","b"],["budgetSearch","b"],["budgetSort","b"]]){$(id).addEventListener($(id).tagName==="SELECT"?"change":"input",()=>{pages[key]=0;render()})}
$("contractReset").onclick=()=>{$("contractSearch").value="";$("method").value="";$("buyerType").value="";pages.c=0;render()};$("matchOnly").onclick=()=>{$("referenceSearch").value="";$("referenceCode").value=byKind("line")[0]?.code||"";pages.r=0;render()};
document.querySelectorAll("[data-page]").forEach(e=>e.onclick=()=>{let [k,n]=e.dataset.page.split(":");pages[k]+=Number(n);render()});
function csv(v){let s=String(v??"");if(/^[=+@\-]/.test(s)&&typeof v!=="number")s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
$("export").onclick=()=>{if(!filtered.length)return;let keys=[...new Set(filtered.flatMap(Object.keys))],blob=new Blob(["\uFEFF"+keys.map(csv).join(",")+"\n"+filtered.map(r=>keys.map(k=>csv(r[k])).join(",")).join("\n")],{type:"text/csv"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="openlens-"+view+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
render();
fetch("/api/intelligence",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("Data request failed");return r.json()}).then(j=>{
 if(!Array.isArray(j.records))throw Error("Invalid data");
 data=j.records;meta=j.metadata;choose($("method"),[...new Set(byKind("contract").map(r=>r.method))].sort());choose($("referenceCode"),[...new Set(byKind("reference").map(r=>r.code))].sort());$("loading").hidden=true;$("views").hidden=false;render()}).catch(()=>{$("loading").textContent=t("failed")});

function renderNetwork(a){
 let el=$("buyerNetwork"),old=el.value;let buyers=group(a,r=>r.buyer,()=>1);
 el.replaceChildren(...buyers.map(([name,n])=>new Option(name+" ("+n+")",name)));
 if(buyers.some(([k])=>k===old))el.value=old;
 let selected=el.value, subset=a.filter(r=>r.buyer===selected), links=group(subset,r=>r.supplier,r=>r.amount), max=Math.max(1,...links.map(x=>x[1]));
 $("networkGraph").innerHTML=links.length?'<div class="network-root"><small>'+esc(t("buyer"))+'</small><strong>'+esc(selected)+'</strong><span>'+subset.length+' '+esc(t("contractCount"))+'</span></div><div class="network-leaves">'+links.slice(0,12).map(([name,amount])=>'<div class="network-leaf"><strong>'+esc(name)+'</strong><span>'+fmt(amount,2)+' UZS · '+subset.filter(r=>r.supplier===name).length+' '+esc(t("contractCount"))+'</span><div class="int-track"><span class="int-fill" style="width:'+amount/max*100+'%"></span></div></div>').join("")+'</div>':esc(t("none"));
 el.onchange=()=>renderNetwork(a);
}
