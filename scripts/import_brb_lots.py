"""Import source-linked lot observations from the official BRB 2026 H1 workbook.
Amounts withheld because the workbook's monetary scaling is not verified.
Never copy supplier names, tax IDs, contract numbers, or payment amounts.
"""
import collections, datetime, hashlib, json, pathlib, re, sys
import openpyxl
root=pathlib.Path(__file__).resolve().parents[1]/'data'
path=pathlib.Path(sys.argv[1])
url='https://brb.uz/assets/2-xisobot-2026.xlsx'
agency='Business Development Bank (BRB)'
def read(n):return json.loads((root/n).read_text())
def norm(v):return ' '.join(str(v if v is not None else '').split())
data=read('diversity.json')
data['records']=[r for r in data['records'] if not r.get('brbLotWorkbook')]
data['sources']=[s for s in data['sources'] if not s.get('brbLotWorkbook')]
known={str(r.get('lot')) for r in read('records.json')+read('expansion.json')['reports']}
known|={str(r['lot']) for n in ['navoiyuran.json','sqb.json','cbu-feed.json'] for r in read(n)['records']}
known|={str(r['id']) for r in read('intelligence.json')['records'] if r['kind']=='contract'}
known|={str(r['id']) for r in data['records']}
w=openpyxl.load_workbook(path,read_only=True,data_only=True)
s=w['Лист1']; rows=list(s.values)
assert 'ЛОТ рақами' in norm(rows[0][12]) and 'Шартнома тузилган сана'==norm(rows[0][7]) and 'Шартнома предмети'==norm(rows[0][15])
groups=collections.defaultdict(list); counts=collections.Counter()
for n,r in enumerate(rows[2:],3):
 try:
  lot=norm(r[12]); raw=r[7]; item=norm(r[15])
  dt=raw.date() if isinstance(raw,datetime.datetime) else datetime.datetime.strptime(norm(raw),'%d.%m.%Y').date()
  if not norm(r[0]).isdigit() or not re.fullmatch(r'\d{12,17}',lot) or not item or not (dt.year==2026 and dt.month<=6):raise ValueError()
  if 'biznesni rivojlantirish banki' not in norm(r[1]).casefold():raise ValueError()
  if lot in known:counts['existing']+=1;continue
  # Item text is a general product classification; do not expose long digit identifiers.
  safe_item=re.sub(r'(?<!\d)\d{9,}(?!\d)','[identifier withheld]',item)[:300]
  groups[lot].append((item.casefold(),dict(id=lot,agency=agency,period=f'{dt.year} Q{(dt.month-1)//3+1}',contractDate=dt.isoformat(),item=safe_item,amount=None,unit='amount withheld; source scale not independently verified',source=url,sourceSheet=s.title,sourceRow=n,sourcePage=None,kind='lot',count=None,brbLotWorkbook=True)))
 except (ValueError,TypeError,IndexError):counts['invalid_or_nonrecord']+=1
added=[]
for lot,items in groups.items():
 if len({(label,r['contractDate']) for label,r in items})!=1:
  counts['conflicting_occurrences']+=len(items);continue
 added.append(items[0][1]);counts['duplicate_occurrences']+=len(items)-1
data['records'].extend(added)
data['sources'].append(dict(id='brb-2026-h1',agency=agency,period='2026 H1',source=url,sheet=s.title,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),accepted=len(added),rejected=sum(counts.values()),parseCounts=dict(counts),brbLotWorkbook=True))
assert len({r['id'] for r in data['records']})==len(data['records'])
print('Added',len(added),'Total',len(data['records']),'Excluded',dict(counts))
if '--write' in sys.argv:(root/'diversity.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
