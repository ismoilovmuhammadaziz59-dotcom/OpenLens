"""Conservative batch ingestion for government annex reports.
Download manifest via --download, validate explicit UZS reports, preserve source row.
Other report formats are catalogued, not interpreted. No private supplier fields.
"""
import argparse, json, pathlib, re, hashlib, collections, urllib.request
from decimal import Decimal, InvalidOperation
import pdfplumber
p=argparse.ArgumentParser()
p.add_argument('folder',type=pathlib.Path)
p.add_argument('--download',action='store_true')
a=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
manifest=json.loads((a.folder/'manifest.json').read_text())
base=json.loads((root/'data/records.json').read_text())
previous_rows=base[:]
previous_catalog=json.loads((root/'data/report-catalog.json').read_text())
base=[r for r in base if not r['id'].startswith('ENERGY-')]
def c(v):return ' '.join((v or '').split())
def n(v):
 s=re.sub(r'\s','',v or '').replace(',','.')
 try:return Decimal(s) if re.fullmatch(r'\d+(\.\d+)?',s) else None
 except InvalidOperation:return None
def unit(v):
 return {'дона':'piece','упаковка':'pack','упак':'pack','пачка':'pack','хизмат':'service','м2':'m²','кг':'kg'}.get(c(v).lower(),c(v).lower())
def category(item,u):
 if u=='service' or 'хизмат' in item.lower():return 'Services'
 if re.search('совун|тозала|хожат|хушбуй|спрей|гел|хлор|швабр|чистол|коплар|пакет',item,re.I):return 'Cleaning'
 if re.search('папка|файл|қоғоз|когоз|ручка|маркер|стекр|бумаж|салфетка',item,re.I):return 'Supplies'
 return 'Other'
names={'energy':'Energy Inspection','agro':'Agricultural Inspection','sport':'Ministry of Sport','digital':'Ministry of Digital Technologies','hydro':'Hydrometeorology Service Agency','veterinary':'Water Management Control Inspection'}
out=[];catalog=[];seen=set()
for m in sorted(manifest,key=lambda x:(x['agency'],x['annex'],int(x['filename'].split('-')[-1].split('.')[0]))):
 f=a.folder/m['filename'];ag=m['agency']
 if a.download and not f.exists():
  if not m['url'].startswith('https://api-portal.gov.uz/'):raise ValueError('Unexpected source host')
  with urllib.request.urlopen(m['url'],timeout=30) as response:
   data=response.read(30*1024*1024+1)
   if len(data)>30*1024*1024:raise ValueError('Oversized report')
  f.write_bytes(data)
 entry=dict(id=m['filename'],agency=names[ag],annex=m['annex'],source=m['url'],format=f.suffix[1:].upper(),imported=0,excluded=0,status='pending_review',reason='format_or_currency')
 if f.exists():entry['sha256']=hashlib.sha256(f.read_bytes()).hexdigest()
 if ag=='sport':entry['reason']='text_extraction'
 if ag=='veterinary':entry['reason']='currency_and_publisher'
 if ag=='digital' and m['annex']==4:entry['reason']='no_reported_purchases'
 if ag=='energy' and m['annex']==4:entry['reason']='no_validated_rows'
 if ag=='energy' and m['annex']==5 and f.exists():
  with pdfplumber.open(f) as pdf:
   head=c(pdf.pages[0].extract_text())[:500]
   match=re.search(r'(20\d\d) йил (I{1,3}) чоракда',head)
   if match and '(сўмда)' in head:
    period=match[1]+' Q'+str(len(match[2]))
    entry['period']=period
    for page_n,page in enumerate(pdf.pages,1):
     for table in page.extract_tables():
      for row in table:
       if len(row)!=12 or not re.fullmatch(r'\d+',c(row[0])):continue
       item=c(row[2]);u=unit(row[8]);q,price,total=map(n,row[9:12]);lot=c(row[5])
       if not item or not u or not lot or not q or not price or not total or q*price!=total:
        entry['excluded']+=1;continue
       # Same lot and total in cumulative reports is not a newly verified purchase.
       ids=re.findall(r'\d{10,}',lot) or [lot]
       keys={(x,str(total.normalize())) for x in ids}
       if keys & seen:entry['excluded']+=1;continue
       seen.update(keys)
       funding=c(row[3]).lower()
       fund='Unknown' if 'ва' in funding else 'Fund' if 'ташкари' in funding or 'ташқари' in funding else 'Budget' if 'бюджет' in funding else 'Unknown'
       method=c(row[4]).lower()
       method='Electronic shop' if re.search('дукон|дўкон|магазин',method) else 'Reported purchase'
       out.append(dict(id=f"ENERGY-{hashlib.sha256(m['url'].encode()).hexdigest()[:16]}-{page_n}-{c(row[0])}",item=item,category=category(item,u),quantity=float(q),unit=u,price=float(price),amount=float(total),period=period,funding=fund,source=m['url'],sourcePage=page_n,sourceRow=int(c(row[0])),agency=names[ag],method=method,initial=None,priceBasis='reported',lot=lot))
       entry['imported']+=1
    entry['status']='partially_imported' if entry['imported'] else 'pending_review'
    entry['reason']='arithmetic_and_duplicate_check'
 catalog.append(entry)
# Preserve the verified snapshot on incomplete collections or changed records.
# Changed existing rows require a reviewed migration, not an automatic overwrite.
previous_energy={r['id']:r for r in previous_rows if r['id'].startswith('ENERGY-')}
new_energy={r['id']:r for r in out}
if any(rid not in new_energy or new_energy[rid]!=row for rid,row in previous_energy.items()):
 raise SystemExit('Refusing incomplete or changed ENERGY replacement; existing snapshot preserved.')
# Keep unrelated public extract inventory and metadata; never erase it.
existing_catalog={r['id']:r for r in previous_catalog}
for entry in catalog:
 prior=existing_catalog.get(entry['id'])
 if prior and (prior.get('imported',0)>entry['imported'] or (prior.get('sha256') and not entry.get('sha256'))):
  raise SystemExit('Refusing catalog regression; existing snapshot preserved.')
 existing_catalog[entry['id']]=entry
catalog=list(existing_catalog.values())
records=base+out
assert len({r['id'] for r in records})==len(records)
assert all(Decimal(str(r['quantity']))*Decimal(str(r['price']))==Decimal(str(r['amount'])) for r in out)
(root/'data/records.json').write_text(json.dumps(records,ensure_ascii=False,indent=2))
(root/'data/report-catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2))
print('New',len(out),'total',len(records),'reports',len(catalog),'imported',[(x['id'],x['imported'],x['excluded']) for x in catalog if x['imported']])
