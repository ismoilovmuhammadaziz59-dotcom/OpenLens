"""Source-linked independent disclosure observations, not comparable currency or audit labels."""
import collections, hashlib, json, pathlib, re, sys, decimal
import pdfplumber
root=pathlib.Path(__file__).resolve().parents[1]
folder=pathlib.Path(sys.argv[1])
urls=json.loads((folder/'urls.json').read_text())
sources=[]; records=[]; seen=set()
def norm(s):return ' '.join((s or '').split())
def amount(s):
 s=norm(s).replace(' ','')
 if ',' in s and '.' in s:s=s.replace(',','')
 elif ',' in s:s=s.replace(',','.')
 v=decimal.Decimal(s)
 if not v.is_finite() or v<0 or v>10**14:raise ValueError()
 return float(v)
specs=[('transport-0','Ministry of Transport','2024 Q1'),('transport-3','Ministry of Transport','2024 Q4'),('transport-4','Ministry of Transport','2025 Q1'),('transport-7','Ministry of Transport','2025 Q4'),('digital-4','Ministry of Digital Technologies','2025 Q3'),('digital-5','Ministry of Digital Technologies','2025 Q2'),('digital-6','Ministry of Digital Technologies','2025 Q1'),('auto-2','Uzavtosanoat','2025 Q1'),('auto-3','Uzavtosanoat','2025 Q2')]
known={str(r.get('lot')) for r in json.loads((root/'data/records.json').read_text())}
known|={r['lot'] for k in ['navoiyuran','sqb','cbu-feed'] for r in json.loads((root/f'data/{k}.json').read_text())['records']}
known|={r['id'] for r in json.loads((root/'data/intelligence.json').read_text())['records'] if r['kind']=='contract'}
for key,agency,period in specs:
 f=folder/(key+'.pdf');source=urls[key];sha=hashlib.sha256(f.read_bytes()).hexdigest();start=len(records);rejected=0
 def add(id,item,value,page,row,kind,count=None):
  records.append(dict(id=id,agency=agency,period=period,item=item,amount=value,unit='source amount (currency unspecified)',source=source,sourcePage=page,sourceRow=row,kind=kind,count=count))
 with pdfplumber.open(f) as pdf:
  for pn,p in enumerate(pdf.pages,1):
   for table in p.extract_tables():
    for rn,r in enumerate(table,1):
     if key.startswith('transport') and len(r) in (10,11) and norm(r[0])=='306142966':
      lot=norm(r[4 if len(r)==11 else 3]);item=norm(r[1])
      try:
       if not re.fullmatch(r'\d{12,17}',lot) or not item or lot in seen or lot in known:raise ValueError()
       val=amount(r[-1])
       if val<=0:raise ValueError()
      except (ValueError,decimal.InvalidOperation):rejected+=1;continue
      seen.add(lot);add(lot,item,val,pn,rn,'lot')
     elif key.startswith('digital') and len(r)==10 and norm(r[0]).isdigit():
      item=norm(r[2])
      try:
       val=amount(r[6]);qty=amount(r[4]);price=amount(r[5])
       if not item or val<=0 or abs(qty*price-val)>max(.1,val*.00001):raise ValueError()
      except (ValueError,decimal.InvalidOperation):rejected+=1;continue
      add(f'{key}-{pn}-{rn}',item,val,pn,rn,'line')
     elif key.startswith('auto') and len(r)==6 and norm(r[0])=='1':
      labels=['Fixed assets','Low-value items','Construction and repairs','Maintenance','Other']
      vals=(r[4] or '').splitlines();counts=(r[3] or '').splitlines()
      assert len(vals)==len(counts)==5
      for i,(label,v,c) in enumerate(zip(labels,vals,counts),1):add(f'{key}-{i}',label,amount(v),pn,rn,'summary',int(c))
 sources.append(dict(id=key,agency=agency,period=period,source=source,sha256=sha,accepted=len(records)-start,rejected=rejected))
assert len(records)==len({r['id'] for r in records})
(root/'data/diversity.json').write_text(json.dumps({'sources':sources,'records':records},ensure_ascii=False,indent=2)+'\n')
print(collections.Counter((r['agency'],r['kind']) for r in records));print(sources)
