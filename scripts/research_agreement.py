"""Reproduce frozen exploratory OpenLens method-agreement study; Python standard library."""
import csv, json, math, hashlib, statistics, collections, pathlib, sys, bisect
ROOT=pathlib.Path(__file__).resolve().parents[1]
def load(p): return json.loads(p.read_text())
def source_rows():
 files=['navoiyuran.json','sqb.json','records.json','intelligence.json']
 hashes={f:hashlib.sha256((ROOT/'data'/f).read_bytes()).hexdigest() for f in files}
 rows=[]
 for name,f in [('Navoiyuran','navoiyuran.json'),('SQB','sqb.json'),('Turonbank','records.json'),('DXMAP','intelligence.json')]:
  data=load(ROOT/'data'/f)
  for r in (data if isinstance(data,list) else data['records']):
   if name=='Turonbank' and not r['id'].startswith('TURON-'):continue
   if name=='DXMAP' and r['kind']!='contract':continue
   date=r.get('contractDate') or r.get('date','')
   period=r.get('period') or (date[:4]+' Q'+str((int(date[5:7])-1)//3+1) if date else '')
   value=r.get('amount')
   if not isinstance(value,(int,float)) or not math.isfinite(value) or value<=0:continue
   rows.append(dict(dataset=name,lot=r.get('lot') or r.get('id'),period=period,method=r.get('method') or '',amount=value,source=r.get('source') or data['metadata']['source'],source_row=r.get('sourceRow') or '',source_page=r.get('sourcePage') or ''))
 assert len({(r['dataset'],r['lot']) for r in rows})==len(rows)
 return rows,hashes
def quantile_excluding(a,i,p):
 n=len(a)-1; j=(n-1)*p; lo=int(j); hi=math.ceil(j)
 return a[lo+(lo>=i)]*(1-(j-lo))+a[hi+(hi>=i)]*(j-lo)
def run(rows,hashes):
 groups=collections.defaultdict(list); summaries={}
 for r in rows:
  d=summaries.setdefault(r['dataset'],dict(rows=0,eligible=0,z=0,iqr=0,both=0,z25=0,z45=0,iqr3=0,small_groups=0,degenerate=0))
  d['rows']+=1
  if r['period'] and r['method']:groups[r['dataset'],r['period'],r['method']].append(math.log10(float(r['amount'])))
 for (name,period,method),values in sorted(groups.items()):
  d=summaries[name]
  if len(values)<21:d['small_groups']+=len(values);continue
  a=sorted(values);cache={}
  for i,x in enumerate(a):
   med=quantile_excluding(a,i,.5)
   if med not in cache:cache[med]=sorted(abs(v-med) for v in a)
   dev=cache[med];mad=quantile_excluding(dev,bisect.bisect_left(dev,abs(x-med)),.5)
   q1=quantile_excluding(a,i,.25);q3=quantile_excluding(a,i,.75);iqr=q3-q1
   if mad<=0 or iqr<=0:d['degenerate']+=1;continue
   z=.67448975*(x-med)/mad;f=z>3.5;g=x>q3+1.5*iqr
   d['eligible']+=1;d['z']+=int(f);d['iqr']+=int(g);d['both']+=int(f and g);d['z25']+=int(z>2.5);d['z45']+=int(z>4.5);d['iqr3']+=int(x>q3+3*iqr)
 def finish(d):
  return dict(d,union=d['z']+d['iqr']-d['both'],jaccard=round(d['both']/(d['z']+d['iqr']-d['both']),4) if d['z']+d['iqr']-d['both'] else None,unscored=d['rows']-d['eligible'])
 total={k:sum(v[k] for v in summaries.values()) for k in next(iter(summaries.values()))}
 return dict(study='OpenLens exploratory method agreement, 2026-12-15 frozen snapshot',inputHashes=hashes,cohorts=[dict(dataset=k,**finish(v)) for k,v in summaries.items()],total=finish(total),minPeers=20,methods={'robust':'positive modified z > 3.5 on log10 amounts','iqr':'log10 amount > Q3 + 1.5 × IQR'},limits=['Retrospective same-cohort leave-one-out comparisons; not future prediction.','Both methods evaluated on identical eligible rows. No known fraud labels; agreement is not accuracy.','Contract totals are not comparable unit prices or proof of overpricing. Source-specific sample, not national coverage.','Thresholds chosen as descriptive conventions; sensitivity analysis is exploratory, not preregistered.'])
if __name__=='__main__':
 if len(sys.argv)>1:
  base=pathlib.Path(sys.argv[1]);rows=list(csv.DictReader((base/'study-input.csv').open()));hashes=load(base/'source-hashes.json')
  for r in rows:r['amount']=float(r['amount'])
  print(json.dumps(run(rows,hashes),indent=2));sys.exit()
 rows,hashes=source_rows();out=ROOT/'research';out.mkdir(exist_ok=True)
 with (out/'study-input.csv').open('w',newline='') as f:
  writer=csv.DictWriter(f,fieldnames=list(rows[0]));writer.writeheader();writer.writerows(rows)
 (out/'source-hashes.json').write_text(json.dumps(hashes,indent=2)+'\n')
 result=run(rows,hashes);(ROOT/'web'/'study-results.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
