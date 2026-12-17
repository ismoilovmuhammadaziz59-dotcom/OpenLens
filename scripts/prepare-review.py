import csv,json,pathlib,collections
p=pathlib.Path('research/review')
with (p/'supplier-groups.csv').open('w',newline='') as f:
 w=csv.writer(f);w.writerow(['dataset','lot','group','amount'])
 for name,file in [('Navoiyuran','navoiyuran'),('SQB','sqb'),('Turonbank','records')]:
  data=json.load(open('data/'+file+'.json'));g={}
  for r in (data['records'] if isinstance(data,dict) else data):
   if name=='Turonbank' and not r['id'].startswith('TURON-'):continue
   s=r.get('corporateSupplier');w.writerow([name,r['lot'],g.setdefault(s,len(g)+1) if s else '',r['amount']])
