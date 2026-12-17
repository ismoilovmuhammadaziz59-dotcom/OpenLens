from pathlib import Path
import csv,json,hashlib,collections,math,sys,platform
import numpy as np, sklearn
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor
P=Path(sys.argv[1])
def read(f):
 with (P/f).open(encoding='utf8') as h:return list(csv.DictReader(h))
rows=read('study-input.csv')
groups=collections.defaultdict(list)
for r in rows:groups[r['dataset'],r['period'],r['method']].append(r)
scored=[]; names=['Z','IQR','Forest','LOF']
for key,g in sorted(groups.items()):
 if len(g)<21 or not all(key):continue
 x=np.log10([float(r['amount']) for r in g]); X=x[:,None]
 iso=lambda seed:-IsolationForest(n_estimators=100,random_state=seed,n_jobs=1).fit(X).score_samples(X)
 f=iso(47); f2=iso(91)
 lof=-LocalOutlierFactor(n_neighbors=max(15,max(collections.Counter(x).values())),algorithm='kd_tree').fit(X).negative_outlier_factor_
 for i,r in enumerate(g):
  a=np.delete(x,i);q1,m,q3=np.quantile(a,[.25,.5,.75]);mad=np.median(abs(a-m))
  if not mad or q3<=q1:continue
  v=x[i];z=.67448975*(v-m)/mad;u=(v-q3)/(q3-q1)
  scored.append(dict(r,Z=float(z),IQR=float(u),Forest=float(f[i]),LOF=float(lof[i]),alt=float(f2[i]),median=float(10**m),peers=len(a)))
def summary(a):
 z=sum(r['Z']>3.5 for r in a);i=sum(r['IQR']>1.5 for r in a);b=sum(r['Z']>3.5 and r['IQR']>1.5 for r in a)
 return dict(n=len(a),z=z,iqr=i,both=b,union=z+i-b)
sources=sorted(set(r['dataset'] for r in rows))
budget=math.ceil(len(scored)*.02)
def ranked(k):
 def score(r):return abs(r[k]) if k=='Z' else max(r[k],-1-r[k]) if k=='IQR' else r[k]
 return sorted(range(len(scored)),key=lambda i:(-score(scored[i]),scored[i]['dataset'],scored[i]['lot']))
sets={k:set(ranked(k)[:budget]) for k in names+['alt']}
for i,r in enumerate(scored):r['selected']='|'.join(k for k in names if i in sets[k])
def supplier(name):
 a=[r for r in read('supplier-groups.csv') if r['dataset']==name];known=[r for r in a if r['group']]
 sums=collections.Counter(r['group'] for r in known);total=sum(float(r['amount']) for r in a);values=collections.Counter()
 for r in known:values[r['group']]+=float(r['amount'])
 return dict(name=name,n=len(a),known=len(known),groups=len(sums),repeat=sum(v>1 for v in sums.values()),knownValue=sum(values.values())/total,top=max(values.values())/sum(values.values()),topAll=max(values.values())/total)
result=dict(total=summary(scored),sources=[dict(name=k,raw=sum(r['dataset']==k for r in rows),**summary([r for r in scored if r['dataset']==k]),without=summary([r for r in scored if r['dataset']!=k])) for k in sources],methods=names,budget=budget,overlap=[[len(sets[k]&sets[j]) for j in names] for k in names],seedOverlap=len(sets['Forest']&sets['alt']),supplier=[supplier(k) for k in ['Navoiyuran','SQB','Turonbank']],versions=[platform.python_version(),np.__version__,sklearn.__version__],hashes={k:hashlib.sha256((P/k).read_bytes()).hexdigest() for k in ['study-input.csv','supplier-groups.csv']})
with (P/'scores.csv').open('w',newline='',encoding='utf8') as f:
 w=csv.DictWriter(f,fieldnames=list(scored[0]));w.writeheader();w.writerows(scored)
(P/'results.json').write_text(json.dumps(result,indent=2))
print(result)
