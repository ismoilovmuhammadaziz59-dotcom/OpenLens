"""Import independently retrieved official records; never change frozen study inputs."""
import pathlib,json,hashlib,re,datetime,decimal,collections,sys
from lxml import html
import pdfplumber
root=pathlib.Path(__file__).resolve().parents[1]; folder=pathlib.Path(sys.argv[1])
D=decimal.Decimal
def norm(x):return ' '.join(str(x or '').split())
def numeric(x):
 s=norm(x).replace(' ','').replace(',','.')
 if not re.fullmatch(r'\d+(\.\d+)?',s):raise ValueError()
 return D(s)
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
seen={str(r.get('lot')) for r in json.loads((root/'data/records.json').read_text())}
seen|={r['id'] for r in json.loads((root/'data/intelligence.json').read_text())['records'] if r['kind']=='contract'}
seen|={r['lot'] for key in ['navoiyuran','sqb','cbu-feed'] for r in json.loads((root/f'data/{key}.json').read_text())['records']}
seen|={r['id'] for r in json.loads((root/'data/diversity.json').read_text())['records'] if r['kind']=='lot'}
reports=[];catalog=[]; budget=[];bsources=[]
urls=json.loads((folder/'pdf-urls.json').read_text())
for filename,agency in [('gov120.pdf','Cultural Heritage Agency'),('gov91.pdf','Public agency (report 91; name unverified)')]:
 f=folder/filename;url=urls[filename];entry=dict(id='EXP-'+filename,agency=agency,annex=4,source=url,format='PDF',sha256=sha(f),imported=0,excluded=0,status='partially_imported',reason='explicit thousand UZS; date and lot validation')
 with pdfplumber.open(f) as pdf:
  head=norm(' '.join(str(c or '') for row in max(pdf.pages[0].extract_tables(),key=len)[:6] for c in row)).lower();assert 'ming' in head and 'so‘mda' in head
  candidates=[]
  for pn,p in enumerate(pdf.pages,1):
   ts=p.extract_tables()
   if not ts:continue
   table=max(ts,key=len)
   for rn,r in enumerate(table,1):
    if len(r) not in [12,36,24] or not norm(r[0]).isdigit():continue
    if len(r)==36:r=[norm(r[i]) for i in range(0,36,3)]
    elif len(r)==24:r=[norm(r[i]) for i in [0,2,3,6,7,10,11,13,15,16,18,21]]
    else:r=list(map(norm,r))
    lot=re.sub(r'\s','',r[5]);item=r[2]
    try:
     if not re.fullmatch(r'\d{12,17}',lot) or not item or lot in seen:raise ValueError()
     dt=datetime.datetime.strptime(re.search(r'\d{2}\.\d{2}\.20\d{2}',r[8])[0],'%d.%m.%Y').date()
     if dt.year not in [2025,2026]:raise ValueError()
     val=numeric(r[11])*1000
     if not 0<val<=10**12:raise ValueError()
     initial=None
     try:initial=float(numeric(r[10])*1000)
     except ValueError:pass
    except (ValueError,TypeError,decimal.InvalidOperation):entry['excluded']+=1;continue
    period=f'{dt.year} Q{(dt.month-1)//3+1}'
    candidates.append(dict(id='EXP-'+filename+'-'+str(pn)+'-'+str(rn),item=item,category='Other',quantity=None,unit=None,price=None,amount=float(val),period=period,funding='Fund' if 'tashqari' in r[6].lower() else 'Budget' if 'budjet' in r[6].lower() else 'Unknown',source=url,sourcePage=pn,sourceRow=rn,agency=agency,method='Reported purchase',initial=initial,priceBasis='reported',lot=lot,contractDate=dt.isoformat()))
  counts=collections.Counter(r['lot'] for r in candidates)
  for r in candidates:
   if counts[r['lot']]>1:entry['excluded']+=1;continue
   reports.append(r);seen.add(r['lot']);entry['imported']+=1
 catalog.append(entry)
for k,year,url in [('budget23',2023,'https://gov.uz/oz/imv/sections/view/72947'),('budget24',2024,'https://gov.uz/oz/imv/sections/view/41024')]:
 f=folder/(k+'.html');doc=html.parse(str(f));table=doc.xpath('//table')[0];assert str(year)+' yillik ijrosi' in norm(table.getparent().getparent().text_content())
 start=len(budget);reject=0
 for rn,tr in enumerate(table.xpath('.//tr'),1):
  c=[norm(v.text_content()) for v in tr.xpath('./td|./th')]
  if len(c)<6 or not re.fullmatch(r'\d+\.',c[0]) or not c[1] or 'Boshqa tashkilotlar' in c[1]:continue
  for q,pi,ai in ([(4,2,3)] if year==2023 else [(1,2,3),(2,6,7),(3,10,11)]):
   try:plan=numeric(c[pi]);actual=numeric(c[ai])
   except (ValueError,IndexError):reject+=1;continue
   if plan<=0:reject+=1;continue
   budget.append(dict(id=f'MEF-{year}-{q}-{rn}',kind='budget',agency=c[1],code='MEF',year=year,quarter=q,period=f'{year} annual' if year==2023 else f'{year} Q{q} cumulative',unit='source units (scale not stated)',plan=float(plan),actual=float(actual),source=url,sourceFile=f.name,row=rn))
 bsources.append(dict(file=f.name,kind='budget',source=url,sha256=sha(f),rows=len(budget)-start,excluded=reject,note='Explicit reporting periods; source scale unspecified; unconverted; annual or cumulative, not quarterly increments'))
out=dict(reports=reports,catalog=catalog,budget=budget,budgetSources=bsources)
assert len({r['lot'] for r in reports})==len(reports)
assert len({r['id'] for r in budget})==len(budget)
(root/'data/expansion.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print('reports',len(reports),'budget',len(budget),catalog,bsources)
