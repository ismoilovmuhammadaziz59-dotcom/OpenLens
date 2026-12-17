"""Import Turonbank's explicitly UZS, unique DXMAP-style lot records.
Other workbooks are inventoried only; their monetary units need review.
Use the original seven files and urls.json in the download folder.
"""
import sys,json,pathlib,hashlib,re,collections,datetime,decimal
import openpyxl
root=pathlib.Path(__file__).resolve().parents[1]
folder=pathlib.Path(sys.argv[1])
urls=json.loads((folder/'urls.json').read_text())
assert len(urls)==7 and all(u.startswith('https://turonbank.uz/upload/') and u.endswith('.xlsx') for u in urls)
records=json.loads((root/'data/records.json').read_text())
catalog=json.loads((root/'data/report-catalog.json').read_text())
old=[r for r in records if r['id'].startswith('TURON-')]
records=[r for r in records if not r['id'].startswith('TURON-')]
catalog=[r for r in catalog if not r['id'].startswith('TURON-')]
seen={str(r['lot']) for r in records if r.get('lot')}
intel=json.loads((root/'data/intelligence.json').read_text())['records']
seen|={str(r['id']) for r in intel if r['kind']=='contract'}
def norm(x):return ' '.join(str(x or '').split())
def parse_date(x):
 if isinstance(x,datetime.datetime):return x.date()
 return datetime.datetime.strptime(norm(x).split(' ')[0],'%d.%m.%Y').date()
def amount(x):
 a=decimal.Decimal(norm(x).replace(' ','').replace(',','.'))
 if not a.is_finite() or a<=0 or a>decimal.Decimal('100000000000000'):raise ValueError()
 return a
def org(x):
 s=norm(x)
 # Retain only explicitly named legal entities; do not retain personal identifiers.
 if not re.search(r'\b(?:MCHJ|МЧЖ|ООО|LLC|AJ|АТБ|ATB|DUK|ГУП|АО|МУП|MAS.ULIYATI CHEKLANGAN JAMIYAT)\b',s,re.I):return None
 return s[:300]
periods=['2026 Q3','2026 Q2','2026 Q1','2025 Q4','2025 Q3','2025 Q2','2025 Q1']
added=[]; inventory=[]
for i,url in enumerate(urls):
 f=folder/f'{i}.xlsx'; digest=hashlib.sha256(f.read_bytes()).hexdigest()
 rec=dict(id=f'TURON-report-{i}',agency='Turonbank',annex='—',source=url,format='XLSX',imported=0,excluded=0,status='pending_review',reason='format_or_currency',sha256=digest,period=periods[i])
 if i==3:
  w=openpyxl.load_workbook(f,read_only=True,data_only=True)
  assert len(w.sheetnames)==1
  s=w.active; top=list(s.iter_rows(min_row=6,max_row=7,values_only=True))
  assert 'сўм эквивалентида' in norm(top[0][13]) and 'Валюта'==norm(top[1][8]) and 'Шартнома суммаси'==norm(top[1][7]) and 'ЛОТ' in norm(top[1][10])
  rows=[(j,r) for j,r in enumerate(s.iter_rows(min_row=8,values_only=True),8) if isinstance(r[1],int)]
  counts=collections.Counter(norm(r[10]) for _,r in rows)
  for j,r in rows:
   try:
    lot=norm(r[10]);dt=parse_date(r[6]);value=amount(r[7]);item=norm(r[13])
    if norm(r[8])!='UZS' or not re.fullmatch(r'\d{12,17}',lot) or lot in seen or counts[lot]!=1 or not item or dt.year!=2025:raise ValueError()
    row=dict(id='TURON-'+lot,item=item,category='Other',quantity=None,unit=None,price=None,amount=float(value),period=f'{dt.year} Q{(dt.month-1)//3+1}',funding='Unknown',source=url,agency='Turonbank',sourcePage=None,sourceRow=j,sourceSheet=s.title,sourceSha256=digest,sourceReportPeriod='2025 Q4',method=norm(r[11]) or 'Reported purchase',initial=None,priceBasis='missing',lot=lot,contractDate=dt.isoformat(),corporateSupplier=org(r[3]))
    added.append(row);seen.add(lot);rec['imported']+=1
   except (ValueError,decimal.InvalidOperation,TypeError):rec['excluded']+=1
  rec.update(status='partial_import',reason='currency_and_unique_lot',extraction='Explicit UZS contract amounts; unique long lot references; periods based on contract dates; payment column not used.')
 inventory.append(rec)
if old and any(r not in added for r in old):raise SystemExit('Existing reviewed rows changed; refusing replacement')
assert added and len({r['id'] for r in records+added})==len(records+added)
(root/'data/records.json').write_text(json.dumps(records+added,ensure_ascii=False,indent=2)+'\n')
(root/'data/report-catalog.json').write_text(json.dumps(catalog+inventory,ensure_ascii=False,indent=2)+'\n')
print('Accepted',len(added),'excluded',inventory[3]['excluded'],'named corporate',sum(bool(r['corporateSupplier']) for r in added),'months',collections.Counter(r['contractDate'][:7] for r in added))
