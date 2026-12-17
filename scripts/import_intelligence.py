"""Import user-supplied official DXMAP page snapshots and public OpenBudget workbook.
Retain no account session information, tax IDs, personal addresses, or raw HTML.
Input files are kept outside the repository.
"""
import argparse, pathlib, json, re, hashlib, collections, datetime, decimal
from lxml import html
import openpyxl
D=decimal.Decimal
p=argparse.ArgumentParser();p.add_argument('folder',type=pathlib.Path);a=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];u=a.folder/'upload'
def txt(x): return ' '.join(x.text_content().split())
def num(s, comma=False):
 return D(re.sub(r'\s','',s).replace(',','.' if comma else ''))
def dt(s):return datetime.datetime.strptime(s,'%d.%m.%Y').date().isoformat()
def dump(x):return json.dumps(x,ensure_ascii=False,indent=2)
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
records={}; conflicts=set();sources=[]
def add(kind,id,payload):
 key=kind+':'+id
 if key in conflicts:return
 if key in records:
  old=records[key]
  if {k:v for k,v in old.items() if k not in ('sourceFile',)}!={k:v for k,v in payload.items() if k not in ('sourceFile',)}:
   conflicts.add(key);records.pop(key)
  return
 records[key]=payload
def src(f,kind,url,count):sources.append(dict(file=f.name,kind=kind,source=url,sha256=sha(f),rows=count))
def safe_supplier(name):
 return 'Individual entrepreneur (name omitted)' if re.search(r'\b(?:YTT|YaTT|ЯТТ|ИП)\b',name,re.I) else name
for f in [u/'DXMAP.html',u/'DXMAP_lotraqami.html']:
 d=html.parse(str(f));rows=d.xpath('//table//tr')[1:];src(f,'contracts','https://xarid.icppa.uz/contracts',len(rows))
 for r in rows:
  c=r.xpath('./td');assert len(c)==8
  lot=txt(c[1].xpath('./a')[0]);url=c[1].xpath('./a/@href')[0];assert url=='https://xarid.icppa.uz/lot-info/'+lot
  amt=num(txt(c[7]));assert amt>=0
  payload=dict(id=lot,kind='contract',buyer=txt(c[2].xpath('./a')[0]),supplier=safe_supplier(txt(c[3].xpath('./a')[0])),method=txt(c[4].xpath('./p')[0]),platform=c[4].xpath('./a/@href')[0],date=dt(txt(c[5])),registered=dt(txt(c[6])),amount=float(amt),source=url,sourceFile=f.name,buyerType='Budget')
  add('contract',lot,payload)
for f in [u/'DXMAP_emalumotlar.html',u/'DXMAP_HTM.html',u/'DXMAP_200HTML.html',u/'DXMAP_13.92.12.194-00001.html']:
 d=html.parse(str(f));rows=d.xpath('//table//tr')[1:];src(f,'reference','https://xarid.icppa.uz/average-price?tab=references',len(rows))
 for r in rows:
  c=r.xpath('./td');assert len(c)==7
  cid=txt(c[0]);item,code=map(txt,c[2].xpath('./p'));q=num(txt(c[3]));price=num(txt(c[4]));assert q>0 and price>=0
  payload=dict(id=cid,kind='reference',buyer=txt(c[1].xpath('./p')[0]),item=item,code=code,quantity=float(q),price=float(price),unit=None,date=None,source='https://xarid.icppa.uz/average-price?tab=references',sourceFile=f.name)
  add('reference',cid,payload)
f=u/'DXMAP_lotraqami(1).html';d=html.parse(str(f));rows=d.xpath('//table//tr')[1:];lot='26310166175629';src(f,'line','https://xarid.icppa.uz/lot-info/'+lot,len(rows))
for r in rows:
 c=r.xpath('./td');assert len(c)==7
 parts=c[1].xpath('./*');item=txt(parts[0]);code=txt(parts[-1]);print('line',item,code)
 raw=txt(c[4]);m=re.fullmatch(r'([\d\s.,]+)\s+(.*)',raw);assert m,raw
 qty=num(m[1],True);price=num(txt(c[5]),True);total=num(txt(c[6]),True);assert qty*price==total
 payload=dict(id=lot+'-'+txt(c[0]),kind='line',lot=lot,item=item,code=code,quantity=float(qty),unit=m[2],price=float(price),amount=float(total),date='2026-12-07',source='https://xarid.icppa.uz/lot-info/'+lot,sourceFile=f.name)
 add('line',payload['id'],payload)
f=a.folder/'OpenBudget-2026-agency-execution.xlsx';s=openpyxl.load_workbook(f,data_only=True).active
raw=list(s.values)[2:];src(f,'budget','https://new.openbudget.uz/uz/state-budget/yearly-execution',len(raw))
for i,r in enumerate(raw,3):
 if not (isinstance(r[0],int) and isinstance(r[3],int) and isinstance(r[4],(int,float)) and isinstance(r[5],(int,float))):continue
 code=str(r[1]);agency=str(r[2]).strip();quarter=int(r[3]);plan=float(r[4]);actual=float(r[5]);id=hashlib.sha256(f'{code}|{agency}|{quarter}'.encode()).hexdigest()[:20]
 if plan<0 or actual<0:continue
 payload=dict(id=id,kind='budget',agency=agency,code=code,quarter=quarter,year=2026,plan=plan,actual=actual,source='https://new.openbudget.uz/uz/state-budget/yearly-execution',sourceFile=f.name,row=i)
 add('budget',id,payload)
out=list(records.values());counts=collections.Counter(r['kind'] for r in out)
data=dict(records=out,metadata=dict(date='2026-12-14',sources=sources,counts=counts,withheldConflicts=collections.Counter(k.split(':')[0] for k in conflicts),budgetSubrowsExcluded=sum(not(isinstance(r[0],int) and isinstance(r[3],int) and isinstance(r[4],(int,float)) and isinstance(r[5],(int,float))) for r in raw)))
(root/'data/intelligence.json').write_text(dump(data))
print('counts',counts,'conflicts',conflicts,'matched',sum(r['kind']=='reference' and r['code']=='13.92.12.194-00001' for r in out))
