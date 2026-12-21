"""Read named first-level agency totals from original Ministry quarterly PDFs."""
import hashlib,json,re,sys,subprocess
from decimal import Decimal as D
from pathlib import Path
import pdfplumber

BASE='https://api.mf.uz/media/menu_attachments/'
CONFIG=[
 ('2022-q1.pdf','2022_yil_1_chorak_budjet_ijrosi.pdf',2022,1,59,96,59,'million UZS','млн сўм',r'\d{1,3}(?:,\d{3})*\.\d',r'\d{1,3}\.\d%'),
 ('2023-q1.pdf','2023_yil_1_chorak_budjet_ijrosi.pdf',2023,1,62,79,48,'billion UZS','44 115 млрд сўмни',r'\d{1,3}(?: \d{3})*,\d',r'\d{1,3},\d'),
 ('2023-9m.pdf','2023_yil_9_oylik_budjet_ijrosi.pdf',2023,3,78,118,49,'million UZS','млн сўм',r'\d{1,3}(?: \d{3})*,\d',r'\d{1,3},\d'),
]
def number(v,year):
    return D(v.replace(',','').rstrip('%') if year==2022 else v.replace(' ','').replace(',','.'))

def extract(folder):
    records=[]; sources=[]
    for filename,url,year,q,start,end,aggregate,unit,unit_marker,num,ratio in CONFIG:
        path=folder/filename
        txt=subprocess.check_output(['pdftotext','-layout',str(path),'-'],text=True)
        pages=txt.split('\f')
        opening=pages[start-1]
        assert unit_marker in (pages[start-2] if unit=='billion UZS' else opening), (filename,'unit absent')
        assert 'биринчи даражали бюджет маблағларини' in opening
        candidates={}; rejected=[]
        with pdfplumber.open(path) as doc:
            for page in doc.pages[start-1:end]:
                p=page.page_number
                for table in page.extract_tables():
                    for pos,row in enumerate(table):
                        nonempty=[(i,' '.join(c.split())) for i,c in enumerate(row) if c and c.strip()]
                        if len(nonempty)<5:continue
                        idx=nonempty[0][1]
                        if not re.fullmatch(r'\d{1,2}\.?',idx):continue
                        idx=int(idx.rstrip('.'))
                        if not 1<=idx<=aggregate:continue
                        namecol,name=nonempty[1]
                        amounts=[v for _,v in nonempty[2:5]]
                        if not (re.fullmatch(num,amounts[0]) and re.fullmatch(num,amounts[1]) and re.fullmatch(ratio,amounts[2])):continue
                        # PDF extraction sometimes splits an agency cell into continuation rows.
                        for nxt in table[pos+1:]:
                            if len(nxt)!=len(row) or any(v is not None for v in nxt[:namecol]):break
                            if not nxt[namecol] or any(v not in (None,'') for i,v in enumerate(nxt) if i!=namecol):break
                            name+=' '+' '.join(nxt[namecol].split())
                        if idx==aggregate:
                            assert 'Бошқа ташкилотлар' in name
                            continue
                        if not re.search('[А-Яа-яЎўҚқҒғҲҳ]',name) or name in ('Ўзбекистон Республикаси','Ўзбекистон Республикаси Президенти','Ўзбекистон Республикаси Олий'):continue
                        # Cross-check two independent text layouts on the same page. Both values
                        # must appear on the numbered line in pdftotext, not in a nearby subline.
                        pattern=r'^\s*'+str(idx)+r'\.?\s+.*?'+re.escape(amounts[0])+r'\s{2,}'+re.escape(amounts[1])+r'\s{2,}'+re.escape(amounts[2])
                        if not re.search(pattern,pages[p-1],re.M):continue
                        plan,actual,pct=(number(v,year) for v in amounts)
                        if min(plan,actual)<0 or (plan==0 and actual!=0):continue
                        # Printed figures rounded to tenths; for tiny amounts tolerate their rounding intervals.
                        if plan>0:
                            low=max(D(0),actual-D('.05'))/(plan+D('.05'))*100
                            high=(actual+D('.05'))/max(D('.000001'),plan-D('.05'))*100
                            if not low-D('.1')<=pct<=high+D('.1'):continue
                        record=(name,plan,actual,pct,p)
                        candidates.setdefault(idx,set()).add(record)
        count=0; names=set()
        for idx in range(1,aggregate):
            matches=candidates.get(idx,set())
            if len(matches)!=1:
                rejected.append({'row':idx,'reason':'missing or ambiguous independently reconciled row'});continue
            name,plan,actual,pct,p=next(iter(matches))
            if name in names:
                rejected.append({'row':idx,'reason':'duplicate agency label'});continue
            names.add(name);count+=1
            factor=D(1000) if unit=='million UZS' else D(1)
            records.append(dict(id=f'MEF-{year}-{q}-{idx}',kind='budget',agency=name,code='MEF',year=year,quarter=q,period=f'{year} '+('Q1 cumulative' if q==1 else '9 months cumulative'),cumulative=True,scope='republican first-level allocations',unit='billion UZS',plan=float(plan/factor),actual=float(actual/factor),source=BASE+url+'#page='+str(p),sourceFile=filename,sourcePage=p,row=idx,pdfUnit=unit,pdfPlan=float(plan),pdfActual=float(actual),reportedPercent=float(pct)))
        sources.append(dict(file=filename,kind='budget-execution',source=BASE+url,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),rows=aggregate-1,accepted=count,conflicts=rejected,excludedAggregate='Бошқа ташкилотлар',captureDate='2026-12-21',unit='billion UZS',planAvailable=True,note='Original PDF table; both amounts and row index cross-checked against pdftotext layout. Source names retained in Cyrillic. Million UZS divided by 1000; 2023 Q1 billion UZS scale corroborated by immediately preceding report text. Cumulative periods must not be summed.'))
    return dict(records=records,sources=sources)
if __name__=='__main__':
    out=extract(Path(sys.argv[1]))
    Path(sys.argv[2]).write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
    print([(s['file'],s['accepted'],s['conflicts']) for s in out['sources']])
