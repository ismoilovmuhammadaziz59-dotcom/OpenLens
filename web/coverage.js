import {coverageSummary, officialReportLink} from "./coverage-data.js";
const translations={
en:{home:"Overview",search:"Universal search",title:"Institutional coverage",subtitle:"Additional official procurement disclosures across institutions, including banking and chemical manufacturing.",reports:"Original reports",note:"The new observations are kept out of price models: currency or scale is not independently verified for selected tables, aggregate categories are not contracts, and report periods are not contract dates. No cross-source monetary totals are calculated.",download:"Download data (JSON)",explore:"Explore all new observations",accepted:"included rows",rejected:"rejected candidates",lots:"Lot-linked rows",lines:"Purchase lines",summary:"Aggregate categories",error:"Unable to load the disclosures."},
uz:{home:"Bosh sahifa",search:"Umumiy qidiruv",title:"Tashkilotlar qamrovi",subtitle:"Turli tashkilotlar, jumladan bank va kimyo sanoati bo‘yicha qo‘shimcha rasmiy xarid hisobotlari.",reports:"Asl hisobotlar",note:"Valyuta aniq ko‘rsatilmagan; umumlashtirilgan toifalar shartnoma emas, hisobot davri esa shartnoma sanasi emas. Ushbu yozuvlar narx modeliga kiritilmagan va manbalar summalari qo‘shilmaydi.",download:"Ma’lumotlarni yuklab olish (JSON)",explore:"Yangi yozuvlarni ko‘rish",accepted:"qabul qilingan qator",rejected:"rad etilgan qator",lots:"Lotli qatorlar",lines:"Xarid bandlari",summary:"Umumiy toifalar",error:"Hisobotlarni yuklab bo‘lmadi."},
ru:{home:"Обзор",search:"Единый поиск",title:"Охват организаций",subtitle:"Дополнительные официальные сведения различных организаций, включая банк и химическую промышленность.",reports:"Оригиналы отчётов",note:"Валюта явно не указана; агрегированные категории не являются договорами, а отчётный период — датой договора. Записи исключены из ценовых моделей, суммы разных источников не объединяются.",download:"Скачать данные (JSON)",explore:"Просмотреть новые записи",accepted:"принято строк",rejected:"отклонено строк",lots:"Строки с лотами",lines:"Позиции закупок",summary:"Агрегированные категории",error:"Не удалось загрузить отчёты."}};
const matrixLabels={
 en:{byYear:"Records by institution and year",matrixNote:"Counts cover this disclosure sample only. The year comes from the contract date when present, otherwise from the recorded report period. A dash means no rows in this sample, not zero purchases. Totals include lot-linked rows, purchase lines and aggregate categories; they are not counts of unique contracts.",institution:"Institution",total:"Total rows",unknownYear:"Year unknown",unknownAgency:"Institution not specified",other:"Other rows",noRows:"No rows in this sample",loading:"Loading institutional disclosures…",empty:"No institutional disclosure rows are available."},
 uz:{byYear:"Tashkilot va yil bo‘yicha yozuvlar",matrixNote:"Raqamlar faqat ushbu hisobotlar tanlanmasiga tegishli. Yil shartnoma sanasidan, u bo‘lmasa hisobot davridan olinadi. Tire xarid bo‘lmaganini emas, tanlanmada yozuv yo‘qligini bildiradi. Jami lotga bog‘langan qatorlar, xarid bandlari va umumiy toifalarni o‘z ichiga oladi; bu noyob shartnomalar soni emas.",institution:"Tashkilot",total:"Jami qator",unknownYear:"Yil noma’lum",unknownAgency:"Tashkilot ko‘rsatilmagan",other:"Boshqa qatorlar",noRows:"Tanlanmada qator yo‘q",loading:"Tashkilotlar hisobotlari yuklanmoqda…",empty:"Tashkilotlar bo‘yicha hisobot yozuvlari mavjud emas."},
 ru:{byYear:"Записи по организациям и годам",matrixNote:"Подсчёт относится только к этой выборке. Год взят из даты договора, а при её отсутствии — из отчётного периода. Прочерк означает отсутствие строк в выборке, а не отсутствие закупок. Итоги включают строки с лотами, позиции и агрегированные категории, а не только уникальные договоры.",institution:"Организация",total:"Всего строк",unknownYear:"Год неизвестен",unknownAgency:"Организация не указана",other:"Прочие строки",noRows:"В выборке нет строк",loading:"Загружаются сведения организаций…",empty:"В выборке нет записей организаций."}
};
const names={"Knowledge and Skills Assessment Agency":["Knowledge and Skills Assessment Agency","Bilim va malakalarni baholash agentligi","Агентство по оценке знаний и навыков"],"Ministry of Mining and Geology":["Ministry of Mining and Geology","Tog‘-kon sanoati va geologiya vazirligi","Министерство горнодобывающей промышленности и геологии"],"SQB":["SQB","SQB","SQB"],"Uzkimyosanoat":["Uzkimyosanoat","O‘zkimyosanoat","Узкимёсаноат"],"Ministry of Transport":["Ministry of Transport","Transport vazirligi","Министерство транспорта"],"Ministry of Digital Technologies":["Ministry of Digital Technologies","Raqamli texnologiyalar vazirligi","Министерство цифровых технологий"],"Uzavtosanoat":["Uzavtosanoat","O‘zavtosanoat","Узавтосаноат"]};
const languages=["en","uz","ru"];
let lang="en",data=null,loadState="loading";
try { const stored=localStorage.getItem("openlens-intel-lang"); if(languages.includes(stored)) lang=stored; } catch {}
const $=id=>document.getElementById(id);
const el=(tag,value,cls)=>{
  const e=document.createElement(tag);
  if(value!=null)e.textContent=value;
  if(cls)e.className=cls;
  return e;
};
const heading=(value,scope)=>{
  const th=el("th",value);
  th.scope=scope;
  return th;
};
function render(){
  const t={...translations[lang],...matrixLabels[lang]};
  const name=n=>names[n]?.[languages.indexOf(lang)]||n||t.unknownAgency;
  const format=new Intl.NumberFormat(lang==="uz"?"uz-UZ":lang);
  const number=n=>format.format(n);
  const emptyCell=()=>{const td=el("td","—","coverage-empty");td.setAttribute("aria-label",t.noRows);return td;};
  document.documentElement.lang=lang;
  document.querySelectorAll("[data-t]").forEach(e=>e.textContent=t[e.dataset.t]);
  for(const l of languages){$(l).classList.toggle("lang-on",l===lang);$(l).setAttribute("aria-pressed",String(l===lang));}
  $("status").textContent=loadState==="ready"?"":t[loadState];
  if(!data)return;
  const summary=coverageSummary(data.records);
  $("yearly").hidden=!summary.total;
  if(!summary.total)$("status").textContent=t.empty;
  const hdr=el("tr");
  hdr.append(heading(t.institution,"col"),...summary.columns.map(y=>heading(y||t.unknownYear,"col")),heading(t.total,"col"));
  $("yearHead").replaceChildren(hdr);
  $("yearRows").replaceChildren();
  $("cards").replaceChildren();
  for(const group of summary.groups){
    const row=el("tr");
    row.append(heading(name(group.agency),"row"),...summary.columns.map(y=>group.counts[y]?el("td",number(group.counts[y])):emptyCell()),el("td",number(group.total),"coverage-row-total"));
    $("yearRows").append(row);
    const card=el("article",null,"coverage-card"), link=el("a",t.explore);
    link.href="search.html?"+new URLSearchParams({kind:"institution",q:group.agency});
    const kindLabels={lot:t.lots,line:t.lines,summary:t.summary,other:t.other};
    const kindText=Object.entries(group.kinds).map(([k,n])=>number(n)+" "+kindLabels[k]).join(" · ");
    card.append(el("h2",name(group.agency)),el("div",number(group.total),"coverage-count"),el("p",kindText),link);
    $("cards").append(card);
  }
  const totalRow=el("tr");
  totalRow.append(heading(t.total,"row"),...summary.columns.map(y=>el("td",number(summary.totals[y]))),el("td",number(summary.total),"coverage-row-total"));
  $("yearTotals").replaceChildren(totalRow);
  $("reports").replaceChildren();
  for(const report of data.sources){
    const box=el("article",null,"coverage-report");
    const href=officialReportLink(report.source),title=name(report.agency)+" · "+report.period;
    const label=el(href?"a":"strong",title);
    if(href){label.href=href;label.target="_blank";label.rel="noopener noreferrer";}
    box.append(label,el("p",(report.sheet?report.sheet+" · ":"")+number(report.accepted)+" "+t.accepted+" · "+number(report.rejected)+" "+t.rejected));
    if(report.sha256)box.append(el("small","SHA-256: "+report.sha256));
    $("reports").append(box);
  }
}
for(const l of languages)$(l).onclick=()=>{
  lang=l;
  try{localStorage.setItem("openlens-intel-lang",l);}catch{}
  render();
};
render();
fetch("/api/diversity").then(r=>{
  if(!r.ok)throw Error("Response unavailable");
  return r.json();
}).then(v=>{
  if(!Array.isArray(v?.records)||!Array.isArray(v?.sources))throw Error("Invalid disclosure shape");
  data=v;loadState="ready";render();
}).catch(()=>{data=null;loadState="error";render();});
