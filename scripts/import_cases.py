"""Curated agenda-level outcomes from saved DXMAP protocols, deduplicated by decision body."""
import pathlib, sys, json, re, hashlib, collections
from lxml import html
u=pathlib.Path(sys.argv[1]); out=pathlib.Path(__file__).resolve().parents[1]/'data/cases.json'
url='https://xarid.icppa.uz/complains'
sha=lambda b:hashlib.sha256(b).hexdigest()
docs={}
for f in sorted(u.glob('DXMAP_bay*')):
 raw=f.read_bytes(); section=html.fromstring(raw).xpath('//section[@class="docx"]')[0]
 body=' '.join(section.text_content().split()); pid=re.search(r'P\d{5}',body).group()
 # Exact decision text fingerprint; the 2023 document has no duplicated identifier.
 decision=next((x for x in section.xpath('.//text()') if re.match(r'^1\.\s',x) and len(x)>1000),body)
 docs[pid]={'id':pid,'file':f.name,'sha256':sha(raw),'decisionHash':sha(' '.join(decision.split()).encode()),'source':url,'body':body}
assert set(docs)=={'P00104','P00107','P00119','P00120','P00127','P00034'}
assert docs['P00104']['decisionHash']==docs['P00107']['decisionHash']
assert docs['P00119']['decisionHash']==docs['P00120']['decisionHash']
assert len({d['decisionHash'] for d in docs.values()})==4
groups=[(['P00104','P00107'],'2026-09-04',[
('GORTEHPROM','deposit',['25321008062770','25321008149927','25321008106091'],'Commission directed release of deposits for three contracts.','Komissiya uchta shartnoma bo‘yicha zakalatni banddan yechishni topshirdi.'),
('NURAFSHON MAXSUS TEXNIKA','deposit',[],'Commission directed deposit release under contract K1059806.','Komissiya K1059806 shartnoma bo‘yicha zakalatni yechishni topshirdi.'),
('VAKSINA HEALTHCARE','pending',['26111006502861'],'Review deferred for additional documentation. No final finding in this decision.','Qo‘shimcha hujjatlar uchun ko‘rib chiqish qoldirildi. Yakuniy xulosa yo‘q.'),
('Free Study','breach',['26120000015650','26120000012869'],'Commission recognized breaches of procurement evaluation principles and criteria (articles 10 and 32); referred for legal assessment by the Defense Ministry compliance unit.','Komissiya xaridni baholash prinsiplari va mezonlari buzilganini (10 va 32-moddalar) qayd etdi; huquqiy baho uchun Mudofaa vazirligi komplayens bo‘linmasiga yubordi.')]),
(['P00119','P00120'],'2026-09-25',[
('CHILON LUBRICANTS','deposit',[],'Delivery under 14 contracts was accepted; commission directed deposit release.','14 ta shartnoma bo‘yicha yetkazib berish qabul qilingan; komissiya zakalatlarni yechishni topshirdi.'),
('YUKSALISH BURGULASH-2020','pending',[],'Review deferred pending further documents.','Qo‘shimcha hujjatlar taqdim etilguncha ko‘rib chiqish qoldirildi.'),
('SMART BUILDING ENGINEERS','breach',['26110012508322'],'Commission recognized noncompliance with articles 20, 32 and 61; noted a cancellation submission and referred the matter to State Financial Control Inspection for consideration of administrative liability. Actual cancellation not verified.','Komissiya 20, 32 va 61-moddalarga rioya qilinmaganini qayd etdi; bekor qilish taqdimnomasini ko‘rsatdi va ma’muriy javobgarlik masalasini moliyaviy nazorat inspeksiyasiga yubordi. Amalda bekor qilingani tasdiqlanmagan.')]),
(['P00127'],'2026-10-12',[
('Xatirchi Best','deposit',[],'Deposit release instructed under contract K1087869; purchaser asked to inventory debts and schedule payment.','K1087869 shartnomasi bo‘yicha zakalatni yechish topshirildi; buyurtmachidan qarzlarni xatlovdan o‘tkazish va to‘lov jadvali so‘raldi.'),
('BRANDCOAL','breach',['261291380108139'],'Commission recognized procurement and competition law violations and referred the matter to the competition and consumer protection committee.','Komissiya xarid va raqobat qonunchiligi buzilganini qayd etdi va ishni raqobat hamda iste’molchilar huquqlarini himoya qilish qo‘mitasiga yubordi.'),
('NAPA AUTOMOTIVE','breach',['26120012510592'],'Commission confirmed noncompliance with articles 32 and 42, prohibited contracting and ended the procurement procedure.','Komissiya 32 va 42-moddalarga rioya qilinmaganini tasdiqladi, shartnoma tuzishni taqiqladi va xarid tartibini yakunladi.')]),
(['P00034'],'2023-09-19',[
('World Invest Industry Group','guidance',[],'Commission advised adherence to competition and impartiality principles and informed applicant about judicial appeal. No explicit violation finding.','Komissiya raqobat va xolislik prinsiplariga rioya qilishni tavsiya etdi va sudga murojaat qilish huquqini tushuntirdi. Aniq huquqbuzarlik xulosasi yo‘q.')])]
records=[]
for ids,date,matters in groups:
 for i,(party,outcome,lots,en,uz) in enumerate(matters,1):
  assert all(lot in docs[ids[0]]['body'] for lot in lots)
  records.append(dict(id=ids[0]+'-'+str(i),protocols=ids,date=date,party=party,outcome=outcome,lots=lots,summary={'en':en,'uz':uz},source=url))
f=u/'DXMAP_shikoyatlar.html'; table=html.parse(str(f)).xpath('//table')[0]; statuses=collections.Counter(' '.join(x.xpath('./td')[3].text_content().split()) for x in table.xpath('.//tr')[1:])
assert sum(statuses.values())==100
assert collections.Counter(r['outcome'] for r in records)=={'breach':4,'deposit':4,'pending':2,'guidance':1}
lots={l for r in records if r['outcome']=='breach' for l in r['lots']};assert len(lots)==5
meta=dict(protocols=[{k:v for k,v in d.items() if k!='body'} for d in docs.values()],distinctDecisions=4,complaints=dict(sample=100,reportedTotal=113,statuses=dict(statuses),file=f.name,sha256=sha(f.read_bytes()),source=url),snapshot='2026-12-14',method='Manual agenda-level classification; exact final-decision text deduplication; no fraud labels.')
out.write_text(json.dumps({'records':records,'metadata':meta},ensure_ascii=False,indent=2)+'\n')
print('Imported',len(records),'agenda matters;',len(lots),'breach lots;',statuses)
