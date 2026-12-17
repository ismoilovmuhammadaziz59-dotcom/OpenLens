"""Parse downloaded official SIAT and UZEX public files. No procurement labels inferred."""
import argparse,collections,datetime,hashlib,json,pathlib,re
from urllib.parse import quote
from lxml import html
p=argparse.ArgumentParser();p.add_argument('folder',type=pathlib.Path);a=p.parse_args();root=pathlib.Path(__file__).resolve().parents[1]
folder=a.folder;now=datetime.datetime.now(datetime.timezone.utc).isoformat()
regions=['Uzbekistan','Karakalpakstan','Andijan','Bukhara','Jizzakh','Navoi','Kashkadarya','Namangan','Samarkand','Surkhandarya','Syrdarya','Tashkent region','Fergana','Khorezm','Tashkent city']
series=[];sources=[]
for i,region in enumerate(regions,4585):
 raw=(folder/f'siat-{i}.json').read_bytes();x=json.loads(raw)[0]
 meta={r['name_en']:r['value_en'] for r in x['metadata']}
 rows=[r for r in x['data'] if r['Code']=='1'];assert len(rows)==1 and rows[0]['Klassifikator_en']=='COMPOSITE INDEX'
 row=rows[0];points=[]
 for k,v in row.items():
  m=re.fullmatch(r'(20\d\d)-[MМ](0[1-9]|1[0-2])',k)
  if m:
   assert isinstance(v,(int,float)) and 0<v<1000
   points.append([m[1]+'-'+m[2],v])
 points.sort();assert len({p[0] for p in points})==len(points)==35
 series.append(dict(id=str(i),region=region,title=meta['Indicator name'],period='monthly',unit='index; previous month = 100',source=f'https://api.siat.stat.uz/media/uploads/sdmx/sdmx_data_{i}.json',sha256=hashlib.sha256(raw).hexdigest(),points=points))
# Separate national COICOP series: not identical to the regional publication's precision.
raw=(folder/'siat-1286.json').read_bytes();x=json.loads(raw)[0];national=[]
for row in x['data']:
 points=[]
 for k,v in row.items():
  m=re.fullmatch(r'(20\d\d)-[MМ](0[1-9]|1[0-2])',k)
  if m and isinstance(v,(int,float)) and 0<v<1000:points.append([m[1]+'-'+m[2],v])
 if points:national.append(dict(code=row['Code'],name=row['Klassifikator_en'],points=sorted(points)))
assert len(national)==17
national_source=dict(source='https://api.siat.stat.uz/media/uploads/sdmx/sdmx_data_1286.json',sha256=hashlib.sha256(raw).hexdigest(),unit='index; previous month = 100',categories=national)
# Parse six-column text from the official domestic-market quotation PDFs.
d=html.parse(str(folder/'uzex-quotes.html'))
urls=[quote(e.get('href'),safe=':/%?=&-') for e in d.xpath('//a[contains(@href,".pdf")]') if 'внутренний' in e.get('href')]
months=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь']
re_date=r'(\d{2})\s+([а-яё]+)\s+(20\d\d)\s+-\s+(\d{2})\s+([а-яё]+)\s+(20\d\d)'
def date(day,month,year):return datetime.date(int(year),months.index(month)+1,int(day)).isoformat()
reports=[];quotes=[]
for i in (1,2,3):
 raw=(folder/f'uzex-week-{i}.pdf').read_bytes();txt=(folder/f'uzex-week-{i}.txt').read_text();u=urls[i]
 d=re.search(r'(\d\d)-(\d\d)-(20\d\d)-(\d\d)-(\d\d)-(20\d\d)',u)
 start=f'{d[3]}-{d[2]}-{d[1]}';end=f'{d[6]}-{d[5]}-{d[4]}';check=[];bad=0
 for page,pg in enumerate(txt.split('\f'),1):
  for line in pg.splitlines():
   match=re.search(re_date,line)
   if not match:continue
   a=re.split(r'\s{2,}',line.strip())
   try:
    if len(a)!=6 or not re.fullmatch(r'[\d ]+',a[1]) or a[2] not in ['▲','▼','без изм.']:raise ValueError()
    price=int(a[1].replace(' ',''));assert price>0
    ds=date(*match.groups()[:3]);de=date(*match.groups()[3:]);assert ds<=de<=end
    check.append(dict(report=i,page=page,item=a[0],quote=price,lastTradeStart=ds,lastTradeEnd=de))
   except (ValueError,AssertionError,IndexError):bad+=1
 counts=collections.Counter(r['item'] for r in check);filtered=[r for r in check if counts[r['item']]==1]
 for n,r in enumerate(filtered,1):r['id']=f'{i}-{n}'
 quotes.extend(filtered);reports.append(dict(id=i,source=u,periodStart=start,periodEnd=end,sha256=hashlib.sha256(raw).hexdigest(),accepted=len(filtered),excluded=bad+len(check)-len(filtered)))
assert len(quotes)>4000
# Aggregate published audit context; not record-linked findings or estimates of losses.
audits=[
 dict(id='ACH-2026-9M',publisher='Accounts Chamber',period='2026 Jan–Sep',published='2026-11-06',source='https://ach.gov.uz/uz/events-nav/news/detail/6aeec933ad3fe3d948df9065',access='Official article indexed by web search; original binary not downloaded.',metrics=[dict(label='Procurement-law violation cases identified',value=18788,unit='cases'),dict(label='Value of purchases reported as violating procurement requirements',value=10200000000000,unit='UZS'),dict(label='Procurement compliance audits conducted',value=17,unit='audits'),dict(label='Total signed contract value (national context)',value=281800000000000,unit='UZS')],lotIds=[]),
 dict(id='ACA-2024',publisher='Anti-Corruption Agency',period='2024',published=None,source='https://anticorruption.uz/en/korrupsiyaga-qarshi-kurashish-tizimini-tahlil-va-monitoring-qilish-boshqarmasi-togrisida',sha256=hashlib.sha256((folder/'aca-monitor.html').read_bytes()).hexdigest(),access='Official article downloaded; aggregate reported results.',metrics=[dict(label='Procurement procedures cancelled',value=234,unit='cases'),dict(label='Reported value of cancelled procurement procedures',value=263900000000,unit='UZS'),dict(label='Corrective submissions to ministries and agencies',value=274,unit='submissions'),dict(label='Reported material damage subject to recovery decisions',value=222700000000,unit='UZS')],lotIds=[])
]
inventory=[
 dict(name='DXMAP',url='https://xarid.icppa.uz/contracts',status='blocked',note='Automated HTTP 403; existing 101-contract and price-certificate snapshot retained.'),
 dict(name='Accounts Chamber',url=audits[0]['source'],status='aggregate',note='Direct HTTP 503; official indexed article retrieved. No lot identifiers.'),
 dict(name='Anti-Corruption Agency',url=audits[1]['source'],status='aggregate',note='Public aggregate monitoring report retrieved. No lot identifiers.'),
 dict(name='Open Data Portal',url='https://data.egov.uz/',status='blocked',note='HTTP 503; no new dataset obtained.'),
 dict(name='Open Budget',url='https://new.openbudget.uz/uz',status='existing',note='Public application shell reached; no new export retrieved. Existing 203 budget rows retained.'),
 dict(name='UZEX',url='https://uzex.uz/en/pages/weekly-quotes',status='imported',note='Three domestic weekly quotation PDFs parsed; fourth PDF returned HTTP 503.'),
 dict(name='National Statistics Committee',url='https://stat.uz/en/official-statistics/prices-and-indexes',status='imported',note='15 monthly composite index series and 17 national COICOP series imported from official SIAT JSON.')
]
out=dict(collectedAt=now,regional=series,national=national_source,quotes=quotes,quoteReports=reports,audits=audits,inventory=inventory)
(root/'data/external-context.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print('regional points',sum(len(r['points']) for r in series),'national points',sum(len(r['points']) for r in national),'quote rows',len(quotes),'reports',[(r['accepted'],r['excluded']) for r in reports])
