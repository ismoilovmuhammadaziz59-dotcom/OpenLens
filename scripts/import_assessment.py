"""Extract identifiable lots from official assessment agency cumulative 4-ILOVA PDFs.
Do not reconstruct rounded scientific-notation IDs or infer financial amounts."""
import collections, datetime, hashlib, json, pathlib, re, sys
import pdfplumber
root=pathlib.Path(__file__).resolve().parents[1]/'data'
folder=pathlib.Path(sys.argv[1]); urls=json.loads((folder/'urls.json').read_text())
def read(n):return json.loads((root/n).read_text())
def norm(s):return ' '.join((s or '').split())
data=read('diversity.json')
known={str(r.get('lot')) for r in read('records.json')+read('expansion.json')['reports']}
known|={str(r['lot']) for n in ['navoiyuran.json','sqb.json','cbu-feed.json'] for r in read(n)['records']}
known|={r['id'] for r in read('intelligence.json')['records'] if r['kind']=='contract'}
known|={r['id'] for r in data['records']}
agency='Knowledge and Skills Assessment Agency'
groups=collections.defaultdict(list); metas={}
for period in ('2025Q4','2026Q3'):
 f=folder/(period+'.pdf');url=urls[period];assert url.startswith('https://api-portal.gov.uz/uploads/165/')
 assert not any(x['source']==url for x in data['sources'])
 meta=dict(id='assessment-'+period,agency=agency,period=period,source=url,sha256=hashlib.sha256(f.read_bytes()).hexdigest(),accepted=0,rejected=0,assessmentLotPdf=True)
 metas[period]=meta; ct=collections.Counter()
 with pdfplumber.open(f) as pdf:
  first=norm(pdf.pages[0].extract_text());assert 'Bilim va malakalarni baholash agentligida' in first and 'Lot raqami' in first and 'Shartnoma raqami va' in first
  for pn,pg in enumerate(pdf.pages,1):
   ordinal=0
   for tab in sorted(pg.find_tables(),key=lambda t:t.bbox[1]):
    if len(tab.columns)!=12:continue
    for row in tab.extract():
     ordinal+=1
     if len(row)!=12 or not re.fullmatch(r'\d{1,4}',norm(row[0])) or re.sub(r'\s','',norm(row[1]))!='200626780':continue
     item=norm(row[2]); raw=norm(row[5]); ds=norm(row[8])
     if not item or len(item)>500:ct['item']+=1;continue
     ids=[re.sub(r'\s','',v) for v in raw.split(',')]
     ids=[s for s in ids if re.fullmatch(r'\d{12,17}',s)]
     if len(ids)!=1:ct['missing_or_rounded_id']+=1;continue
     lid=ids[0]
     matches=re.findall(r'(?<!\d)(\d{1,2})[.,/](\d{1,2})[.,/](20\d{2})(?!\d)',ds)
     try:
      dates={datetime.date(int(y),int(m),int(d)) for d,m,y in matches};assert len(dates)==1
      dt=dates.pop();assert dt.year==int(period[:4]) and dt.month<=int(period[-1])*3
     except (ValueError,AssertionError):ct['date']+=1;continue
     if lid in known:ct['existing_lot']+=1;continue
     groups[lid].append((period,dict(id=lid,agency=agency,period=f'{dt.year} Q{(dt.month-1)//3+1}',contractDate=dt.isoformat(),item=item,amount=None,unit='amount withheld; source scale not independently verified',source=url,sourcePage=pn,sourceRow=ordinal,kind='lot',count=None,assessmentLotPdf=True)))
     ct['candidate']+=1
   pg.close()
 meta['parseCounts']=dict(ct);meta['rejected']=sum(v for k,v in ct.items() if k!='candidate')
 print(period,dict(ct),flush=True)
for lid,rows in groups.items():
 if len({(r['contractDate'],re.sub(r'\s','',r['item'].casefold())) for _,r in rows})!=1:
  for k,_ in rows:metas[k]['rejected']+=1
  continue
 key,r=rows[0];data['records'].append(r);metas[key]['accepted']+=1
 for k,_ in rows[1:]:metas[k]['rejected']+=1
data['sources'].extend(metas.values())
assert len({r['id'] for r in data['records']})==len(data['records'])
print('ADDED',sum(m['accepted'] for m in metas.values()),'TOTAL',len(data['records']),[(m['period'],m['accepted'],m['rejected']) for m in metas.values()],flush=True)
if '--write' in sys.argv:(root/'diversity.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
