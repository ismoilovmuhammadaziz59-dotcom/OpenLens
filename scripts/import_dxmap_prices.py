"""Append visible official DXMAP price-certificate table snapshots.
No raw HTML, account details, personal identifiers, or guessed units/dates are stored.
"""
import argparse, collections, decimal, hashlib, json, pathlib, re
from lxml import html
p=argparse.ArgumentParser();p.add_argument('files',nargs='+',type=pathlib.Path);p.add_argument('--capture-date',default='2026-12-15');p.add_argument('--batch-key',default='dxmapPriceBatch');a=p.parse_args()
target=pathlib.Path(__file__).resolve().parents[1]/'data/intelligence.json'
data=json.loads(target.read_text())
existing={r['id']:r for r in data['records'] if r['kind']=='reference'}
url='https://xarid.icppa.uz/average-price?tab=references'
def txt(x):return ' '.join(x.text_content().split())
def one(xs):
 if len(xs)!=1:raise ValueError('Unexpected structure')
 return xs[0]
def numeric(s,quantity=False):
 raw=re.sub(r'\s','',s);assert re.fullmatch(r'\d+(?:[.,]\d+)?' if quantity else r'\d+(?:\.\d{1,2})?',raw)
 n=decimal.Decimal(raw.replace(',','.'));assert 0<=n<=decimal.Decimal('9007199254740991')
 return float(n)
def canonical(r):return {k:v for k,v in r.items() if k!='sourceFile'}
pending={};disputed=set();sources=[];stats=collections.Counter()
for f in a.files:
 raw=f.read_bytes();d=html.fromstring(raw);t=one(d.xpath('//table'))
 headers=[txt(x) for x in t.xpath('.//tr[1]/th')]
 if headers!=["E-ma'lumotnoma raqami",'Buyurtmachi','Xarid predmeti','Miqdori',"O'rtacha narx (so'm)",'Hujjatlar','']:raise ValueError('Unexpected table columns')
 rows=t.xpath('.//tr[td]');counts=collections.Counter()
 for tr in rows:
  try:
   c=tr.xpath('./td');assert len(c)==7
   cid=txt(c[0]);assert re.fullmatch(r'[A-Z]{2}\d{6,12}',cid)
   b= c[1].xpath('./p');assert len(b)==2
   buyer=txt(b[0]);identifier=txt(b[1]);assert buyer
   if not re.fullmatch(r'\d{9}',identifier):buyer='Individual buyer (name omitted)'
   item,code=map(txt,c[2].xpath('./p'));assert item and re.fullmatch(r'\d{2}\.\d{2}\.\d{2}\.\d{3}-\d{5}',code)
   q=numeric(txt(c[3]),True);price=numeric(txt(c[4]));assert q>0 and price>=0
   r=dict(id=cid,kind='reference',buyer=buyer,item=item,code=code,quantity=q,price=price,unit=None,date=None,source=url,sourceFile=f.name)
  except (AssertionError,ValueError,decimal.InvalidOperation):
   counts['invalid']+=1;continue
  prior=existing.get(cid) or pending.get(cid)
  if prior:
   if canonical(prior)==canonical(r):counts['duplicate']+=1
   else:
    counts['conflict']+=1
    if cid not in existing:disputed.add(cid)
   continue
  pending[cid]=r;counts['candidate']+=1
 stats.update(counts)
 sources.append(dict(file=f.name,kind='reference',source=url,sha256=hashlib.sha256(raw).hexdigest(),rows=len(rows),excluded=counts['invalid'],duplicates=counts['duplicate'],conflicts=counts['conflict'],captureDate=a.capture_date))
new=[r for k,r in pending.items() if k not in disputed]
for s in sources:s['accepted']=sum(r['sourceFile']==s['file'] for r in new)
print('rows',sum(s['rows'] for s in sources),'stats',dict(stats),'disputed_new',len(disputed),'added',len(new),'existing',len(existing),'codes_new',len({r['code'] for r in new}),'redacted',sum('omitted' in r['buyer'] for r in new))
if not new:raise SystemExit('No new rows; unchanged')
data['records'].extend(new);data['metadata']['sources'].extend(sources);data['metadata']['counts']=dict(collections.Counter(r['kind'] for r in data['records']))
data['metadata']['date']=a.capture_date;data['metadata'][a.batch_key]={'rawRows':sum(s['rows'] for s in sources),'accepted':len(new),'duplicate':stats['duplicate'],'conflict':stats['conflict'],'invalid':stats['invalid'],'withheldNewConflicts':len(disputed),'captureDate':a.capture_date}
target.write_text(json.dumps(data,ensure_ascii=False,indent=2))
refs=[r for r in data['records'] if r['kind']=='reference'];print('total',len(refs),'distinct_codes',len({r['code'] for r in refs}))
