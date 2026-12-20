"""Import only annual agency totals corroborated by official ministry PDF and web tables."""
from pathlib import Path
from decimal import Decimal
from lxml import html
import hashlib, json, re, subprocess, sys
D=Decimal
CONFIG={2020:(73005,15,'billion UZS','2020 йилда амалга оширилган харажатлар (15-жадвал)', '57 Бошқа ташкилотлар'),2021:(73004,10,'million UZS','2021 йилда республика бюджетидан биринчи даражали бюджет маблағларини', '56. Бошқа ташкилотлар'),2022:(73001,11,'million UZS','11-жадвал. 2022 йил якуни билан республика бюджетидан биринчи даражали бюджет маблағларини','63.                Бошқа ташкилотлар')}
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def webnum(s):return D(s.replace(' ','').replace(',','.'))
def extract(folder):
 records=[]; sources=[]
 for year,(page,table,unit,start,end) in CONFIG.items():
  web,pdf=(folder/f'budget-{year}.{ext}' for ext in ('html','pdf'))
  url=f'https://gov.uz/oz/imv/sections/view/{page}'
  pdfurl=f'https://api.mf.uz/media/menu_attachments/{year}_yil_budjet_ijrosi.pdf'
  txt=subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True)
  a=txt.index(start); b=txt.index(end,a)
  block=txt[a:txt.index('\n',b)]
  assert ('млрд сўм' if year==2020 else 'млн сўм') in block[:1000]
  num=r'\d{1,3}(?:,\d{3})*\.\d' if year==2021 else r'\d{1,3}(?: \d{3})*,\d'
  pattern=re.compile(r'^ *(\d{1,2})'+(r'\.' if year!=2020 else '')+r' +.*?('+num+r') {2,}('+num+r') {2,}(\d{1,3}(?:[.,]\d)?%)',re.M)
  def pdfnum(s):return D(s.replace(',','') if year==2021 else s.replace(' ','').replace(',','.'))
  def billion(s):return pdfnum(s)/(1000 if year!=2020 else 1)
  candidates=list(pattern.finditer(block))
  rows=html.fromstring(web.read_bytes()).xpath('//table')[0].xpath('.//tr')
  cells=lambda row:[' '.join(c.text_content().split()) for c in row.xpath('./th|./td')]
  assert cells(rows[0])[2:4]==['Reja','Ijro']
  exclusions=[]; count=0; names=set()
  for row in rows[2:]:
   idx,name,plan,actual,*_=cells(row); idx=int(idx.rstrip('.'))
   if 'Boshqa tashkilotlar' in name:
    exclusions.append({'row':idx,'agency':name,'reason':'aggregate'});continue
   p,v=webnum(plan),webnum(actual)
   # 2020 web swaps the final agency and residual aggregate relative to the PDF.
   index=56 if year==2020 and idx==57 else idx
   hits=[m for m in candidates if int(m[1])==index and abs(billion(m[2])-p)<=D('.05') and abs(billion(m[3])-v)<=D('.05')]
   if len(hits)!=1 or min(p,v)<0 or name in names:
    exclusions.append({'row':idx,'agency':name,'reason':'not uniquely corroborated by PDF amounts and row number'});continue
   m=hits[0]; names.add(name); count+=1
   pdfpage=txt[:a+m.start()].count('\f')+1
   records.append(dict(id=f'MEF-{year}-4-{idx}',kind='budget',agency=name,code='MEF',year=year,quarter=4,period=f'{year} annual',cumulative=True,scope='republican first-level allocations',unit='billion UZS',plan=float(p),actual=float(v),source=url,corroborationSource=pdfurl+'#page='+str(pdfpage),sourceFile=web.name,sourcePage=pdfpage,row=idx,pdfRow=index,pdfUnit=unit,pdfPlan=float(pdfnum(m[2])),pdfActual=float(pdfnum(m[3]))))
  sources.append(dict(file=web.name,kind='budget-execution',source=url,sha256=digest(web),corroborationSource=pdfurl,corroborationSha256=digest(pdf),pdfTable=table,rows=len(rows)-2,accepted=count,captureDate='2026-12-20',unit='billion UZS',planAvailable=True,conflicts=exclusions,note='Named annual agencies only; web values corroborated by PDF row number and both plan/actual within 0.05 billion UZS. PDF establishes unit scale; web values retained at published rounding. Aggregate and inconsistent rows excluded.'))
 return dict(records=records,sources=sources)
if __name__=='__main__':
 result=extract(Path(sys.argv[1]));Path(sys.argv[2]).write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
 print([(s['file'],s['accepted'],s['conflicts']) for s in result['sources']])
