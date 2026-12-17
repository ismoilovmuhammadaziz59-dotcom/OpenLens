"""Import verified table lines from public government PDF search extracts.
Usage: python scripts/import_public_extracts.py /path/to/search-extract.txt
No raw extracts or supplier/tax/personal identifiers are persisted.
"""
import json,re,sys,collections,decimal,pathlib
from html import unescape
D=decimal.Decimal
root=pathlib.Path(__file__).resolve().parents[1]
records=json.loads((root/'data/records.json').read_text()); catalog=json.loads((root/'data/report-catalog.json').read_text())
records=[r for r in records if not r['id'].startswith('WEB-')];catalog=[r for r in catalog if not r['id'].startswith('WEB-')]
refs=['turn360115363view0','turn360115363view1','turn360115363view2','turn360115363view3']; lines={k:{} for k in refs};current=''
for line in pathlib.Path(sys.argv[1]).read_text().splitlines():
 if line.startswith('<Cite') and 'Source: open' in line:
  current=re.search(r'"ref_id":"([^"]+)"',line).group(1)
 m=re.match(r'L(\d+): (.*)',line)
 if m and current in lines:lines[current][int(m[1])]=m[2]
urls=['https://api-portal.gov.uz/uploads/3/2026/11/04/6321c9cd-2fac-bdc8-bfd4-892d599cb2a3_media_.pdf','https://api-portal.gov.uz/uploads/206/2026/07/24/53cb488b-8eb5-ad0f-bb8e-02a688c258df_media_.pdf','https://api-portal.gov.uz/uploads/126/2026/10/13/0fbb3a8e-6f24-26b4-4477-6a9288a7577c_media_.pdf','https://api-portal.gov.uz/uploads/120/2026/07/15/f08358f1-8545-aafc-ca2e-9e23feaa1917_media_.pdf']
names=['Ministry of Economy and Finance','Public agency (report 206; name unverified)','Technical Regulation Agency','Cultural Heritage Agency']
num=lambda s:D(re.sub(r'\s','',s).replace(',','.'))
units={'dona':'piece','xizmat':'service','litr':'litre','metr':'metre','kg':'kg','komplekt':'set'}
candidates=[]; rejects=collections.Counter()
def add(i,row,period,item,lot,fund,method,amount,q=None,price=None,unit=None,line=None,date=None):
 try:
  if not re.fullmatch(r'\d{12,17}',lot) or amount<=0:raise ValueError()
  if q is not None and (q<=0 or price<=0 or not unit or q*price!=amount):raise ValueError()
  # The source describes some report rows and amendments, not distinct payments.
  category='Services' if unit=='service' or i in (0,1) else 'Other'
  funding='Fund' if 'tashqari' in fund.lower() or 'jamg' in fund.lower() else 'Budget' if 'bud' in fund.lower() or 'byud' in fund.lower() else 'Unknown'
  r=dict(id=f'WEB-{i}-{row}-{lot}',item=item,category=category,quantity=float(q) if q is not None else None,unit=unit,price=float(price) if price is not None else None,amount=float(amount),period=period,funding=funding,source=urls[i],agency=names[i],sourcePage=None,sourceRow=int(row),sourceExtractLine=line,method=method,initial=None,priceBasis='reported' if price is not None else 'missing',lot=lot)
  if date:r['contractDate']=date
  candidates.append((i,r))
 except (ValueError,decimal.InvalidOperation,TypeError):rejects[i]+=1
labels=['Electricity transmission','Vehicle insurance','Rail tickets','Rail tickets','Catering','Telephone services','Hotel services','Air tickets','Bus transport','Equipment testing','Mobile telephone services','Hotel services','Catering','Protocol gifts','Telephone services','IP telephone service','Passenger transport','Catering','Programme-related goods','Rail tickets','Programme-related goods','Hotel services','Catering','Catering','Vehicle insurance','Waste collection','Tea service','Air tickets','Passenger transport','Special postal service','Catering','Vehicle insurance','Waste collection','Souvenirs','Air transport service','Protocol gift','Vehicle insurance','Air tickets','Airport services','Security services']
for ln,s in sorted(lines[refs[0]].items()):
 m=re.match(r'\| (\d+) \| 201122919 \|',s)
 if not m:continue
 n=int(m[1]);body=s
 if not re.search(r'\| \d{2}\.\d{2}\.2026 \|',body):
  for k in range(ln+1,ln+4):
   nxt=lines[refs[0]].get(k,'')
   if re.match(r'\| \d+ \| 201122919',nxt):break
   body+=' '+nxt
   if re.search(r'\| \d{2}\.\d{2}\.2026 \|',body):break
 end=re.search(r'\| (\d{12,17}) \| ([^|]+) \| \d+ \| \d+ \| ([^|]+) \| [^|]+ \| (\d{2}\.\d{2}\.2026) \| ([\d ,]+) \|',body)
 if not end:rejects[0]+=1;continue
 lot,fund,method,date,amount=end.groups();add(0,n,'2026 Q3',labels[n-1],lot,fund,method,num(amount),line=ln,date=date)
for ln,s in sorted(lines[refs[1]].items()):
 cells=re.findall(r'<td>(.*?)</td>',s)
 if len(cells)!=12 or not cells[0].isdigit():continue
 n,buyer,item,category,unit,lot,fund,supplier,duration,basis,contract,amount=cells
 add(1,n,'2026 Q1',unescape(item),re.sub(r'\s','',lot),fund,'Reported direct procurement',num(amount),line=ln)
for ln,s in sorted(lines[refs[2]].items()):
 cells=[x.strip() for x in s.strip('|').split('|')]
 if len(cells)!=12 or not cells[0].isdigit():continue
 n,cat,item,fund,method,supplier,lot,dept,unit,price,q,amount=cells
 try:add(2,n,'2026 Q2' if int(n)<=51 else '2026 Q3',item,lot,fund,method,num(amount),num(q),num(price),units.get(unit.lower()),ln)
 except (ValueError,decimal.InvalidOperation):rejects[2]+=1
for ln,s in sorted(lines[refs[3]].items()):
 cells=[x.strip() for x in s.strip('|').split('|')]
 if len(cells)!=12 or not cells[0].isdigit():continue
 n,period,item,fund,method,lot,supplier,tax,unit,q,price,amount=cells
 try:add(3,n,'2026 Q2',item,lot,fund,method,num(amount),num(q),num(price),units.get(unit.lower()),ln)
 except (ValueError,decimal.InvalidOperation):rejects[3]+=1
seen={str(r['lot']) for r in records if r.get('lot')}; counts=collections.Counter(r['lot'] for _,r in candidates); accepted=collections.Counter()
for i,r in candidates:
 if r['lot'] in seen or counts[r['lot']]>1:rejects[i]+=1;continue
 # Repeated underlying contract with different lot: reserve potentially duplicate report rows.
 if i==0 and int(r['sourceRow']) in (19,34):rejects[i]+=1;continue
 seen.add(r['lot']);records.append(r);accepted[i]+=1
for i in range(4):
 if accepted[i]:
  catalog.append(dict(id=f'WEB-report-{i}',agency=names[i],annex='—',source=urls[i],format='PDF',imported=accepted[i],excluded=rejects[i],status='partial_import',reason='public_extract_review',sha256=None,period=['2026 Q3','2026 Q1','2026 Q2–Q3','2026 Q2'][i],extraction='Publicly indexed PDF table excerpts; source file bytes not fetched. Original report may include additional rows.'))
print('accepted',dict(accepted),'excluded observed',dict(rejects),'total',len(records))
(root/'data/records.json').write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n')
(root/'data/report-catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n')
