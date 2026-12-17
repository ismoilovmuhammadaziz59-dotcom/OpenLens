"""Import Ministry of Mining and Geology public procurement PDFs as lot-only observations.
Use original public PDFs and URLs. Never infer amounts where source scale is inconsistent.
"""
import collections, datetime, hashlib, json, pathlib, re, sys
import pdfplumber
from pdfplumber.utils import extract_text
root=pathlib.Path(__file__).resolve().parents[1]/'data'
folder=pathlib.Path(sys.argv[1]); urls=json.loads((folder/'urls.json').read_text())
def read(n):return json.loads((root/n).read_text())
def norm(s):return ' '.join((s or '').split())
data=read('diversity.json')
known={str(r.get('lot')) for r in read('records.json')+read('expansion.json')['reports']}
known|={str(r['lot']) for n in ['navoiyuran.json','sqb.json','cbu-feed.json'] for r in read(n)['records']}
known|={r['id'] for r in read('intelligence.json')['records'] if r['kind']=='contract'}
known|={r['id'] for r in data['records'] if r['kind']=='lot'}
groups=collections.defaultdict(list); metas={}; counters=collections.Counter()
for period in sorted(urls):
 if any(x['id']=='mining-'+period for x in data['sources']):continue
 f=folder/(period+'.pdf');url=urls[period];assert url.startswith('https://api-portal.gov.uz/uploads/')
 meta=dict(id='mining-'+period,agency='Ministry of Mining and Geology',period=period,source=url,sha256=hashlib.sha256(f.read_bytes()).hexdigest(),accepted=0,rejected=0,lotOnlyPdf=True)
 metas[period]=meta; ct=collections.Counter()
 with pdfplumber.open(f) as pdf:
  tabs=pdf.pages[0].find_tables()
  if not tabs:
   print(period,'no machine-readable first-page grid; skipped',flush=True); del metas[period];continue
  t=max(tabs,key=lambda t:len(t.rows)*len(t.columns)); head=t.extract()[0]; boxes=t.rows[0].cells
  def col(prefix):
   inds=[i for i,x in enumerate(head) if norm(x).startswith(prefix)];assert len(inds)==1,(period,prefix)
   return boxes[inds[0]]
  try:ordc=col('T/r'); buyer=col('Buyurtmachi'); item=col('Xarid predmeti'); lot=col('Lot raqami'); date=col('Shartnoma'); end=col('Xarid boshlang')
  except AssertionError:
   print(period,'unexpected column headers; skipped',flush=True);del metas[period];continue
  for pn,pg in enumerate(pdf.pages,1):
   ts=pg.find_tables()
   if not ts:ct['no_table_pages']+=1;continue
   t=max(ts,key=lambda t:len(t.rows)*len(t.columns))
   if abs(t.bbox[0]-ordc[0])>2 or abs(t.bbox[2]-end[2])>110:ct['layout_skip']+=1;continue
   rows=t.extract()
   for rn,(row,cr) in enumerate(zip(rows,t.rows),1):
    if not row or not re.fullmatch(r'\d{1,4}',norm(row[0])) or not cr.cells[0]:continue
    x0,y0,x1,y1=cr.cells[0]
    if abs(x0-ordc[0])>2 or abs(x1-ordc[2])>2:continue
    # Extract precisely within the validated header's column bounds and the actual first-cell row height.
    chars=[ch for ch in pg.chars if y0 <= (ch['top']+ch['bottom'])/2 < y1]
    def cell(a,b):return norm(extract_text([ch for ch in chars if a <= (ch['x0']+ch['x1'])/2 < b]))
    org=cell(buyer[0],buyer[2]);label=cell(item[0],item[2]);raw=cell(lot[0],lot[2]);ds=cell(date[0],end[0])
    if not re.fullmatch(r'\d{9}',re.sub(r'\s','',org)) or not label or len(label)>500:
     ct['invalid_buyer_item']+=1;continue
    ids=[re.sub(r'\s','',part) for part in raw.split(',')]
    ids=[s for s in ids if re.fullmatch(r'\d{12,17}',s)]
    if len(ids)!=1:ct['no_unique_long_lot']+=1;continue
    lid=ids[0]
    matches=re.findall(r'(?<!\d)(\d{2})[./](\d{2})[./](20\d{2})(?!\d)',ds)
    try:
     dates={datetime.date(int(y),int(m),int(d)) for d,m,y in matches};assert len(dates)==1
     dt=dates.pop();assert dt.year==int(period[:4]);limit=6 if period.endswith('H1') else int(period[-1])*3
     assert dt.month<=limit and dt<=datetime.date(2026,12,16)
    except (ValueError,AssertionError):ct['invalid_date']+=1;continue
    if lid in known:ct['known_lot']+=1;continue
    groups[lid].append((period,dict(id=lid,agency=meta['agency'],period=f'{dt.year} Q{(dt.month-1)//3+1}',contractDate=dt.isoformat(),item=label,amount=None,unit='amount withheld; source scale not independently verified',source=url,sourcePage=pn,sourceRow=rn,kind='lot',count=None,lotOnlyPdf=True)))
    ct['candidate']+=1
   pg.close()
 meta['rejected']=sum(v for k,v in ct.items() if k not in ('candidate','no_table_pages','layout_skip'));meta['parseCounts']=dict(ct)
 print(period,dict(ct),flush=True)
for lid,rows in groups.items():
 if len({(r['contractDate'],re.sub(r'\s','',r['item'].casefold())) for _,r in rows})!=1:
  for k,_ in rows:metas[k]['rejected']+=1
  counters['conflict']+=1;continue
 key,r=rows[0];data['records'].append(r);metas[key]['accepted']+=1
 for k,_ in rows[1:]:metas[k]['rejected']+=1;counters['duplicate']+=1
data['sources'].extend(metas.values())
assert len({r['id'] for r in data['records']})==len(data['records'])
print('ADDED',sum(m['accepted'] for m in metas.values()),'TOTAL',len(data['records']),'EXCLUSIONS',dict(counters),flush=True)
if '--write' in sys.argv:(root/'diversity.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
