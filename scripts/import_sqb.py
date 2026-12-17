"""Import explicitly UZS SQB Q1 2026 disclosure; no inferred currencies or personal IDs."""
import collections,datetime,decimal,hashlib,json,pathlib,re,sys
import openpyxl
root=pathlib.Path(__file__).resolve().parents[1]
folder=pathlib.Path(sys.argv[1])
f=folder/'sqb2-9.xlsx'
source=json.loads((folder/'sqb2-urls.json').read_text())[9]
assert source.startswith('https://sqb.uz/upload/ochiqlik/') and source.endswith('.xlsx')
sha=hashlib.sha256(f.read_bytes()).hexdigest()
w=openpyxl.load_workbook(f,read_only=True,data_only=True)
s=w['2-илова 2025']
rows=list(s.iter_rows(values_only=True))
def norm(x):return ' '.join(str(x if x is not None else '').split())
assert '2026' in norm(rows[1][0]) and norm(rows[4][7])=='Валюта' and 'ЛОТ' in norm(rows[4][9]) and 'шартнома суммаси' in norm(rows[4][6])
candidates=[(n,r) for n,r in enumerate(rows[5:],6) if isinstance(r[0],int) and r[0]>0]
counts=collections.Counter(norm(r[9]) for _,r in candidates)
known={str(r.get('lot')) for r in json.loads((root/'data/records.json').read_text())}
known|={r['lot'] for r in json.loads((root/'data/navoiyuran.json').read_text())['records']}
known|={r['id'] for r in json.loads((root/'data/intelligence.json').read_text())['records'] if r['kind']=='contract'}
known|={r['lot'] for r in json.loads((root/'data/cbu-feed.json').read_text())['records']}
excluded=collections.Counter();out=[]
for n,r in candidates:
 lot=norm(r[9])
 if norm(r[7])!='UZS':excluded['currency']+=1;continue
 if not re.fullmatch(r'\d{12,17}',lot):excluded['lot']+=1;continue
 if counts[lot]!=1 or lot in known:excluded['duplicate_or_overlap']+=1;continue
 try:
  dt=r[5].date() if isinstance(r[5],datetime.datetime) else datetime.datetime.strptime(norm(r[5]).split()[0],'%d.%m.%Y').date()
  amount=decimal.Decimal(norm(r[6]).replace(' ','').replace(',','.'))
  item=norm(r[8])
  if not (datetime.date(2026,1,1)<=dt<=datetime.date(2026,3,31) and amount.is_finite() and 0<amount<=decimal.Decimal('100000000000000') and item):raise ValueError()
 except (ValueError,TypeError,decimal.InvalidOperation):excluded['invalid_fields']+=1;continue
 name=norm(r[2]);supplier=name[:300] if re.search(r'\b(?:MCHJ|МЧЖ|ООО|LLC|AJ|АТБ|ATB|DUK|ГУП|АО|МУП|MAS.ULIYATI CHEKLANGAN JAMIYAT)\b',name,re.I) and not re.search(r'\b(?:YTT|ИП|ЯТТ)\b',name,re.I) else None
 out.append(dict(lot=lot,date=dt.isoformat(),period='2026 Q1',item=item,amount=float(amount),method=norm(r[10]),corporateSupplier=supplier,sourceRow=n,sourceSheet=s.title))
assert len(out)>0 and len(out)+sum(excluded.values())==len(candidates) and len({r['lot'] for r in out})==len(out)
meta=dict(publisher='SQB',source=source,sha256=sha,period='2026 Q1',sourceSheet=s.title,sourceRows=len(candidates),accepted=len(out),excluded=sum(excluded.values()),rejections=dict(excluded),currency='UZS',note='Explicit UZS only; unique full lot references; original contract amount, not payment. Other workbooks withheld due to ambiguity. Individual supplier names and tax identifiers omitted.')
(root/'data/sqb.json').write_text(json.dumps(dict(metadata=meta,records=out),ensure_ascii=False,indent=2)+'\n')
print(meta)
