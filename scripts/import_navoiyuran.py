"""Parse the source-linked Navoiyuran annual procurement disclosure.
Only exact UZS currency and matching UZS equivalent, valid 2025 dates,
a single globally-shaped lot, and consistent unique lot references.
Reproducible source table extraction with pdfplumber; no tax IDs exported.
"""
import pathlib,sys,json,hashlib,re,datetime,decimal,collections,concurrent.futures
import pdfplumber
root=pathlib.Path(__file__).resolve().parents[1]
file=pathlib.Path(sys.argv[1]);raw=file.read_bytes()
digest=hashlib.sha256(raw).hexdigest()
source='https://navoiyuran.uz/wp-content/uploads/2026/01/Davlat-xaridlari-togrisida-malumot-2025-yil-IV-chorak.pdf'
def clean(x):return ' '.join(str(x or '').split())
def amount(x):
 s=clean(x).replace(' ','').replace(',','.')
 if not re.fullmatch(r'\d+(?:\.\d{1,2})?',s):raise ValueError()
 v=decimal.Decimal(s)
 if v<=0 or v>decimal.Decimal('100000000000000'):raise ValueError()
 return v
def org(x):
 s=clean(x)
 if re.search(r'\b(?:YTT|ЯТТ|ИП|JISMONIY)\b',s,re.I):return None
 return s[:250] if re.search(r'\b(?:MCHJ|МЧЖ|ООО|OOO|LLC|AJ|АЖ|ATB|АТБ|DUK|ГУП|АО|ХК|XK|MAS.ULIYATI CHEKLANGAN JAMIYAT|DAVLAT MUASSASASI)\b',s,re.I) else None
with pdfplumber.open(file) as pdf:
 n=len(pdf.pages)
 assert n==97
 head=clean(pdf.pages[0].extract_text())
 assert '2025 yil yanvar-dekabr' in head and 'сўм эквивалентида' in head and 'Валюта' in head
# Optional cached page-table extraction from this exact PDF; guarded by hash.
if len(sys.argv)>2:
 p=pathlib.Path(sys.argv[2]);cache=json.loads(p.read_text())
 assert cache['sha256']==digest
 pages=cache['pages']
else:
 pages=[]
 with pdfplumber.open(file) as pdf:
  for i,page in enumerate(pdf.pages,1):pages.append(dict(page=i,rows=[r for t in page.extract_tables() for r in t if len(r)==16]));page.close()
assert [x['page'] for x in pages]==list(range(1,n+1))
base=json.loads((root/'data/records.json').read_text())
intel=json.loads((root/'data/intelligence.json').read_text())['records']
known={str(x['lot']) for x in base if x.get('lot')}|{str(x['id']) for x in intel if x['kind']=='contract'}
candidates=[];reject=collections.Counter();numbered=0
for page in pages:
 for r in page['rows']:
  if not re.fullmatch(r'\d+',clean(r[0])):continue
  numbered+=1
  try:
   if 'navoiyuran' not in clean(r[1]).lower():raise ValueError('buyer')
   dt=datetime.datetime.strptime(clean(r[7]),'%d.%m.%Y').date()
   if dt.year!=2025:raise ValueError('date')
   if clean(r[9]).upper()!='UZS':raise ValueError('currency')
   v=amount(r[8]);equiv=amount(r[10])
   if v!=equiv:raise ValueError('equivalent')
   # Some source cells have local reference plus one globally-shaped lot.
   longs=re.findall(r'(?<!\d)\d{12,17}(?!\d)',clean(r[11]))
   if len(longs)!=1:raise ValueError('lot')
   lot=longs[0]
   if lot in known:raise ValueError('existing')
   item=clean(r[14])
   if not item:raise ValueError('item')
   candidates.append(dict(lot=lot,date=dt.isoformat(),period=f'{dt.year} Q{(dt.month-1)//3+1}',item=item,amount=float(v),method=clean(r[12]) or 'Not specified',corporateSupplier=org(r[4]),sourcePage=page['page'],sourceRow=int(clean(r[0]))))
  except (ValueError,decimal.InvalidOperation,TypeError) as e:reject[str(e) if str(e) in ['buyer','date','currency','equivalent','lot','existing','item'] else 'invalid_fields']+=1
groups=collections.Counter(x['lot'] for x in candidates);out=[]
for r in candidates:
 if groups[r['lot']]!=1:reject['repeated_lot']+=1;continue
 out.append(r)
assert len(out)>500 and len({x['lot'] for x in out})==len(out)
assert len(out)+sum(reject.values())==numbered
result=dict(metadata=dict(publisher='Navoiyuran',source=source,sha256=digest,period='2025',pages=n,sourceNumberedRows=numbered,accepted=len(out),excluded=sum(reject.values()),rejections=dict(reject),storage='verified source snapshot',currency='UZS',note='Contract amounts, not payments; exact UZS and equivalent; long lot references only; duplicates and foreign currencies withheld.'),records=out)
(root/'data/navoiyuran.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
print(json.dumps({**result['metadata'],'corporate':sum(bool(x['corporateSupplier']) for x in out),'quarters':dict(collections.Counter(x['period'] for x in out))},ensure_ascii=False))
