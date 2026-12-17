"""Import public procurement PDF tables. Requires pdfplumber. Run after downloading source PDFs (see README).
No supplier names or tax IDs are retained. The ACA reports 2023–24 may list the same lot in multiple quarters.
Records retain reporting quarter and are not asserted to represent distinct payments.
"""
import pdfplumber, json, re, pathlib, sys
folder=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/ol-data')
base='https://www.aca.uz/en/opendata/xarid-tovarlar/file/'
out=[]; excluded=[]
def clean(x):return ' '.join((x or '').split())
def amount(x, european=False):
 s=re.sub(r'\s','',x or '')
 if not s:return None
 if european:s=s.replace(',','.')
 else:s=s.replace(',','')
 try:return round(float(s),3)
 except:return None
def fund(s): return 'Fund' if re.search('tashqari|jamg|ташқари|жамғ',s,re.I) else 'Budget' if re.search('budjet|бюджет',s,re.I) else 'Unknown'
def category(s):
 s=s.lower()
 if re.search('qog|қоғ|sovun|совун|qalam|printer|принтер|toner|бумага| stationery|batarey|lampa|канцел|suv|tozal|сув|суюқ',s):return 'Supplies'
 if re.search('xizmat|хизмат|ta’mir|таъмир|sug‘urta|суғурта|host|хост|avia|aviachipta|ремонт|qo‘riq|газ|energiya',s):return 'Services'
 return 'Other'
def add(i,period,row,pg,method,item,total,funding,qty=None,unit=None,initial=None,lot=None):
 if not item or not total or total<=0:
  excluded.append((i,pg,row,item,total));return
 price=round(total/qty,3) if qty and qty>0 else None
 out.append(dict(id=f'ACA-{i}-{pg}-{method}-{row}',item=item,category=category(item),quantity=qty,unit=unit,price=price,amount=total,period=period,funding=fund(funding),source=base+str(i),sourcePage=pg,sourceRow=row,agency='Anti-Corruption Agency',method=method,initial=initial,priceBasis='derived' if price is not None else 'missing',lot=lot))
for i in [0,1,2,3,5]:
 period={0:'2024 Q4',1:'2024 Q3',2:'2024 Q2',3:'2024 Q1',5:'2023 Q3'}[i]
 with pdfplumber.open(folder/f'aca{i}.pdf') as pdf:
  tabs=[p.extract_tables() for p in pdf.pages]
  if i==0:
   for p,tt in enumerate(tabs,1):
    for t in tt:
     for r in t:
      if len(r)!=14 or not re.fullmatch(r'\d+',clean(r[0])) or not re.fullmatch(r'\d{9}',clean(r[1])):continue
      q=re.match(r'^(\d+)\s*-?\s*(.*)',clean(r[4]));qty=float(q[1]) if q else None; unit=clean(q[2]) if q else None
      units={'дона':'piece','дона.':'piece','dona':'piece','пачка':'pack','pachka':'pack','комплект':'set','komplekt':'set','марта':'occasion','marta':'occasion','oy':'month'}
      unit=units.get((unit or '').lower(),unit)
      total=amount(r[-1]);initial=amount(r[-2]) if p==2 else None
      add(i,period,r[0],p,'Direct' if p==1 else 'Electronic shop',clean(r[2]),round(total*1000,3) if total else None,clean(r[6]),qty,unit,round(initial*1000,3) if initial else None,clean(r[5]))
  elif i==1:
   # Report is horizontally split across six pages; left and right rows align exactly.
   for a,b in [(0,2),(1,3)]:
    left=[r for t in tabs[a] for r in t if len(r)==5 and re.fullmatch(r'\d+',clean(r[0]))]
    right=[r for t in tabs[b] for r in t if len(r)==6 and amount(r[0]) is not None and re.search(r'\d{4}',clean(r[2]))]
    assert len(left)==len(right),(len(left),len(right))
    for j,(l,r) in enumerate(zip(left,right),1):
     add(i,period,l[0],a+1,'Electronic shop' if clean(l[4]) else 'Direct',clean(l[1]),amount(r[0]),clean(r[4]),initial=amount(l[4]),lot=None)
  else:
   for p,tt in enumerate(tabs,1):
    method='Direct' if p==1 or i==3 else 'Electronic shop'
    for t in tt:
     for r in t:
      lead=clean(r[0]).lower()
      if 'elektron' in lead:method='Electronic shop'
      if 'tanlov' in lead:method='Competitive'
      if 'toʻgʻridan' in lead or 'to‘g‘ridan' in lead:method='Direct'
      if len(r)<12 or not re.fullmatch(r'\d+',clean(r[0])):continue
      add(i,period,r[0],p,method,clean(r[1]),amount(r[5],i==5),clean(r[9]),initial=amount(r[4],i==5),lot=clean(r[11]))
# Q1 low-value procurement report
q1='https://api-portal.gov.uz/uploads/156/2026/07/28/30eb39d8-8714-0629-2371-57bb9d7ec1bf_media_.pdf'
with pdfplumber.open(folder/'inspection-q1.pdf') as pdf:
 for t in pdf.pages[0].extract_tables():
  for r in t:
   if not re.fullmatch(r'\d+',clean(r[0])):continue
   item=clean(r[2]);u={'дона':'piece','пачка':'pack','пара':'pair'}.get(clean(r[8]).lower(),clean(r[8]));q=amount(r[9]);price=amount(r[10]);total=amount(r[11])
   if not(q and price and total and abs(q*price-total)<.01):raise ValueError(r)
   out.append(dict(id='INS-Q1-'+r[0],item=item,category=category(item),quantity=q,unit=u,price=price,amount=total,period='2026 Q1',funding=fund(clean(r[3])),source=q1,sourcePage=1,sourceRow=r[0],agency='Technical Regulation Control Inspection',method='Electronic shop' if 'дўкон' in clean(r[4]) else 'Electronic cooperation',initial=None,priceBasis='reported',lot=clean(r[5])))
# Stable unique source IDs; reports may have repeated lots across quarters. Exclude exact same record IDs.
assert len({r['id'] for r in out})==len(out),[r['id'] for r in out if sum(x['id']==r['id'] for x in out)>1]
pathlib.Path('data/additional.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
print('Rows',len(out),'excluded',len(excluded))
from collections import Counter
print(Counter(r['period'] for r in out))
print('Excluded rows',excluded[:8])
print('Q4 subtotals',[(m,sum(r['amount'] for r in out if r['period']=='2024 Q4' and r['method']==m)) for m in ['Direct','Electronic shop']])
