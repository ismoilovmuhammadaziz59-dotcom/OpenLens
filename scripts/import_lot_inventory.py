"""Lot-only inventory from official saved XLSX copies; omit ambiguous amounts and supplier identities.
Run with the directory containing expansion/ and bulk-sources/. Idempotent.
"""
import collections,datetime,hashlib,json,pathlib,re,sys
import openpyxl
root=pathlib.Path(__file__).resolve().parents[1]; base=pathlib.Path(sys.argv[1])
def read(name): return json.loads((root/'data'/name).read_text())
def norm(v):return ' '.join(str(v if v is not None else '').split())
def date(v):
 if isinstance(v,datetime.datetime):return v.date()
 m=re.search(r'\b(\d{2})[.,/](\d{2})[.,/](20\d{2})\b',norm(v))
 if not m:raise ValueError()
 return datetime.date(int(m[3]),int(m[2]),int(m[1]))
data=read('diversity.json')
data['records']=[r for r in data['records'] if not r.get('lotInventory')]
data['sources']=[r for r in data['sources'] if not r.get('lotInventory')]
known={str(r.get('lot')) for r in read('records.json')+read('expansion.json')['reports']}
known|={r['lot'] for k in ['navoiyuran.json','sqb.json','cbu-feed.json'] for r in read(k)['records']}
known|={r['id'] for r in read('intelligence.json')['records'] if r['kind']=='contract'}
known|={r['id'] for r in data['records'] if r['kind']=='lot'}
urls=json.loads((base/'expansion/urls.json').read_text())
bankurls=json.loads((base/'bulk-sources/sqb-urls.json').read_text())
groups=collections.defaultdict(list); source_meta={}
def collect(f,url,sheet,agency,year,month_limit,header_row,first_row,lot_idx,date_idx,source_id,report_period,expected_header):
 assert url.startswith(('https://special.uzkimyosanoat.uz/','https://sqb.uz/upload/'))
 rows=list(sheet.values); assert expected_header in norm(rows[header_row-1][lot_idx]).lower()
 meta=dict(id=source_id,agency=agency,period=report_period,source=url,sha256=hashlib.sha256(f.read_bytes()).hexdigest(),sheet=sheet.title,accepted=0,rejected=0,lotInventory=True)
 source_meta[source_id]=meta
 for n,r in enumerate(rows[first_row-1:],first_row):
  if not norm(r[0]).isdigit() or int(r[0])<=0: continue
  try:
   lot=norm(r[lot_idx]);dt=date(r[date_idx]);item=norm(r[2])
   if not re.fullmatch(r'\d{12,17}',lot) or lot in known or not item or dt.year!=year or dt.month>month_limit:raise ValueError()
  except (ValueError,TypeError,IndexError):meta['rejected']+=1;continue
  groups[lot].append((source_id,dict(id=lot,agency=agency,period=f'{dt.year} Q{(dt.month-1)//3+1}',contractDate=dt.isoformat(),item=item,amount=None,unit='amount withheld; source scale/currency not verified',source=url,sourceSheet=sheet.title,sourceRow=n,sourcePage=None,kind='lot',count=None,lotInventory=True)))
for i,yr,maxmonth,lot,dt,report in [(3,2024,12,5,10,'2024 disclosure'),(5,2025,3,5,10,'2025 Q1'),(6,2025,12,4,11,'2025 annual'),(8,2026,3,4,11,'2026 Q1')]:
 f=base/'expansion'/f'chem-{i}.xlsx';w=openpyxl.load_workbook(f,read_only=True,data_only=True)
 collect(f,urls[f.name],w.active,'Uzkimyosanoat',yr,maxmonth,3,5,lot,dt,'chem-lot-'+str(i),report,'lot' if i in (3,5) else 'лот')
f=base/'bulk-sources/sqb-2.xlsx';w=openpyxl.load_workbook(f,read_only=True,data_only=True)
for i,dt in [(0,10),(1,12)]:
 collect(f,bankurls[2],w.worksheets[i],'SQB',2026,9,2,4,5,dt,'sqb-lot-'+str(i),'2026 through September','лот')
for lot,items in groups.items():
 # Conflicting item/date observations are not resolved by guessing.
 if len({(r['agency'],r['contractDate'],r['item'].casefold()) for _,r in items})!=1:
  for sid,_ in items:source_meta[sid]['rejected']+=1
  continue
 sid,row=items[0];data['records'].append(row);source_meta[sid]['accepted']+=1
 for other,_ in items[1:]:source_meta[other]['rejected']+=1
data['sources'].extend(source_meta.values())
assert len({r['id'] for r in data['records']})==len(data['records'])
(root/'data/diversity.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print('Added',sum(m['accepted'] for m in source_meta.values()),'unique lot-only observations:',[(m['id'],m['accepted'],m['rejected']) for m in source_meta.values()])
