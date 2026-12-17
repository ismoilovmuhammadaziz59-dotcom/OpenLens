"""Append validated visible contract table rows from user-saved DXMAP HTML.
Never store raw HTML, STIR/PINFL, account details, or non-organizational supplier names."""
import argparse, collections, datetime, decimal, hashlib, json, pathlib, re
from lxml import html
p=argparse.ArgumentParser();p.add_argument('--buyer-type',choices=['Budget','Corporate'],default='Budget');p.add_argument('--capture-date',default='2026-12-15');p.add_argument('--batch-key');p.add_argument('files',nargs='+',type=pathlib.Path);a=p.parse_args()
target=pathlib.Path(__file__).resolve().parents[1]/'data/intelligence.json'
data=json.loads(target.read_text())
existing={r['id']:r for r in data['records'] if r['kind']=='contract'}
def txt(x):return ' '.join(x.text_content().split())
def dt(s):return datetime.datetime.strptime(s,'%d.%m.%Y').date().isoformat()
def one(xs):
 if len(xs)!=1:raise ValueError('Unexpected structure')
 return xs[0]
def supplier(c):
 if not c.xpath('./a') or not c.xpath('./p'):return 'Unidentified supplier (name omitted)'
 n=txt(one(c.xpath('./a'))); identifier=txt(one(c.xpath('./p')))
 if not re.fullmatch(r'\d{9}',identifier) or re.search(r'\b(?:YTT|YaTT|ЯТТ|ИП|IP)\b|YAKKA TARTIBDAGI',n,re.I): return 'Individual entrepreneur (name omitted)'
 return n
def canonical(r):return {k:v for k,v in r.items() if k!='sourceFile'}
pending={}; disputed=set(); meta=[]; stats=collections.Counter()
for f in a.files:
 raw=f.read_bytes();d=html.fromstring(raw);t=one(d.xpath('//table'))
 headers=[txt(x) for x in t.xpath('.//tr[1]/th')]
 expected=['№','Lot raqami','Buyurtmachi','Yetkazib beruvchi','Xarid turi','Shartnoma sanasi']+(["Ro'yxat sanasi"] if a.buyer_type=='Budget' else [])+["Summa (so'm)"]
 if headers!=expected:raise ValueError('Unexpected table columns')
 if a.buyer_type=='Corporate':
  active=d.xpath('//button[normalize-space(text())="Korporativ"]');assert len(active)==1 and 'bg-[#476CFF1A]' in active[0].get('class',''), 'Corporate filter not selected'
 rows=t.xpath('.//tr[td]'); counts=collections.Counter()
 for tr in rows:
  try:
   c=tr.xpath('./td'); assert len(c)==len(expected)
   lot=txt(one(c[1].xpath('./a'))); url=one(c[1].xpath('./a/@href'))
   assert re.fullmatch(r'\d{10,18}',lot) and url=='https://xarid.icppa.uz/lot-info/'+lot
   buyer=txt(one(c[2].xpath('./a'))); vendor=supplier(c[3]);method=txt(one(c[4].xpath('./p')));platform=one(c[4].xpath('./a/@href'));assert platform.startswith('https://')
   raw_amount=re.sub(r'\s','',txt(c[-1]));assert re.fullmatch(r'\d+(?:[.,]\d{1,2})?',raw_amount)
   amount=decimal.Decimal(raw_amount.replace(',','.'));assert amount>=0 and amount<=decimal.Decimal('9007199254740991')
   date=dt(txt(c[5]));reg=dt(txt(c[6])) if a.buyer_type=='Budget' else None;assert date<=a.capture_date and (reg is None or reg<=a.capture_date);assert buyer and vendor and method
   assert re.fullmatch(r'\d{9}',txt(one(c[2].xpath('./p'))))
   r=dict(id=lot,kind='contract',buyer=buyer,supplier=vendor,method=method,platform=platform,date=date,registered=reg,amount=float(amount),source=url,sourceFile=f.name,buyerType=a.buyer_type)
  except (AssertionError, ValueError, decimal.InvalidOperation):
   counts['invalid']+=1;continue
  prior=existing.get(lot) or pending.get(lot)
  if prior:
   if canonical(prior)==canonical(r):counts['duplicate']+=1
   else:
    counts['conflict']+=1
    if lot not in existing:disputed.add(lot)
   continue
  pending[lot]=r;counts['candidate']+=1
 stats.update(counts)
 meta.append(dict(file=f.name,kind='contracts',source='https://xarid.icppa.uz/contracts',sha256=hashlib.sha256(raw).hexdigest(),rows=len(rows),excluded=counts['invalid'],duplicates=counts['duplicate'],conflicts=counts['conflict'],captureDate=a.capture_date,buyerType=a.buyer_type))
new=[r for k,r in pending.items() if k not in disputed]
for s in meta:s['accepted']=sum(r['sourceFile']==s['file'] for r in new)
print('rows',sum(s['rows'] for s in meta), 'stats',dict(stats),'disputed_new',len(disputed),'added',len(new),'existing',len(existing),'date_range',min(r['date'] for r in new),max(r['date'] for r in new),'redacted',sum('omitted' in r['supplier'] for r in new))
if not new:raise SystemExit('No new rows; unchanged')
data['records'].extend(new);data['metadata']['sources'].extend(meta);data['metadata']['counts']=dict(collections.Counter(r['kind'] for r in data['records']))
data['metadata']['date']=a.capture_date;data['metadata'][a.batch_key or ('dxmapCorporateBatch' if a.buyer_type=='Corporate' else 'dxmapBatch')]={'rawRows':sum(s['rows'] for s in meta),'accepted':len(new),'duplicate':stats['duplicate'],'conflict':stats['conflict'],'invalid':stats['invalid'],'withheldNewConflicts':len(disputed),'captureDate':a.capture_date}
if a.buyer_type=='Corporate':
 inventory=json.loads((target.parent/'diversity.json').read_text())['records']
 data['metadata']['dxmapCorporateInstitutionalOverlap']=sum(r['id'] in {n['id'] for n in data['records'] if n.get('buyerType')=='Corporate'} for r in inventory if r['kind']=='lot')
target.write_text(json.dumps(data,ensure_ascii=False,indent=2))
