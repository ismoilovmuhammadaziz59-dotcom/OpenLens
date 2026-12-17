"""Conservative import of official Competition Committee procurement registry entries.
No automatic entity or lot matching; no model labels. Original HTML SHA-256 retained.
"""
import pathlib,sys,json,hashlib,re,datetime,collections
from lxml import html
root=pathlib.Path(__file__).resolve().parents[1]
b=pathlib.Path(sys.argv[1]).read_bytes()
source='https://raqobat.gov.uz/en/open-data/the-register-of-violation-of-competition-law-by-officials-of-government-bodies-and-business-entities/'
digest=hashlib.sha256(b).hexdigest();doc=html.fromstring(b)
tables=doc.xpath('//table')
assert len(tables)>=2 and len(tables[0].xpath('.//tr'))>1000 and len(tables[1].xpath('.//tr'))>1000
pat=re.compile(r'davlat\s+xarid|давлат\s+харид|государственн\w*\s+закуп|public\s+procurement',re.I)
def institution(s):
 if re.search(r'\b(YTT|ЯТТ|JISMONIY|ИП)\b',s,re.I):return None
 return s if re.search(r'MAS.ULIYATI CHEKLANGAN|MCHJ|МЧЖ|ООО|DAVLAT|VAZIRLIGI|BOSHQARMA|HOKIMLIGI|MAKTAB|BIRLASHMASI|AGENTLIGI|AKSIYADORLIK|TASHKILOT|UNIVERSITET|INSTITUT|MUASSASA|MARKAZI|KORXONA|KOLLEJ|LITSEY|XIZMATI|BO.LIMI|БОШҚАРМА|МАКТАБ|КОРХОНА|МУАССАСА',s,re.I) else None
out=[];seen=set();skips=0
for n,year in [(0,2025),(1,2024)]:
 for ri,r in enumerate(tables[n].xpath('.//tr'),1):
  c=[' '.join(x.text_content().split()) for x in r.xpath('./td|./th')]
  if len(c)<6 or not c[0].isdigit():continue
  description,decision,law=(c[4],c[5],c[3]) if n==0 else (c[3],c[4],c[5])
  if not pat.search(description):continue
  m=re.search(r'\b\d{1,3}-\d{1,3}-20\d{2}/\d+\b',decision)
  if not m or str(year) not in m[0]:skips+=1;continue
  rid=m[0];subject=institution(c[2]); key=(year,rid,c[2])
  if key in seen:skips+=1;continue
  seen.add(key)
  dt=None
  d=re.search(r'\d{2}\.\d{2}\.20\d\d',decision)
  if d:
   try:dt=datetime.datetime.strptime(d[0],'%d.%m.%Y').date().isoformat()
   except ValueError:pass
  category='evaluation' if re.search(r'баҳол|бахол|bahol|балл|ball',description,re.I) else 'affiliation' if re.search(r'аффил|affill|манфаат|manfaat',description,re.I) else 'procurement'
  out.append(dict(id=f'CC-{year}-{c[0]}',year=year,organization=subject,decision=rid,date=dt,category=category,source=source,sourceTable=n+1,sourceRow=ri,sourceSha256=digest))
assert len(out)>100 and len({r['id'] for r in out})==len(out)
# Curated public monitoring sources, article publication dates; legacy identifiers
# are not interchangeable with DXMAP's long identifiers. No values copied or split.
a='https://old.anticorruption.uz/uz/item/2022/07/30/davlat-xaridlari-sohasida-2022-yilning-6-oyida-otkazilgan-monitoring-va-tahlil-natijalari'
z='https://old.anticorruption.uz/uz/item/2022/08/25/davlat-xaridlari-sohasida-2022-yilning-iyul-oyida-otkazilgan-monitoring-va-tahlil-natijalari'
c='https://raqobat.gov.uz/davlat-xaridlari-vakolat-doirasida-nazorat-qilib-borilmoqda/'
lots=[]
for url,date,publisher,ids,action in [
(a,'2022-07-30','ACA',['98965','67659','92351','95444','95735','95739','100145','100797','95877','95879','88075','87791','87808','87789'],'reported'),
(z,'2022-08-25','ACA',['121251','105655','106882','123254'],'cancelled'),
(c,'2023-07-31','CC',['258804'],'cancelled')]:
 for lot in ids:lots.append(dict(id=publisher+'-'+date+'-'+lot,lot=lot,published=date,publisher=publisher,action=action,source=url,namespace='legacy_short',modelLabel=False))
result=dict(registry=out,lots=lots,metadata=dict(source=source,sha256=digest,excluded=skips,scope='Explicit procurement mentions in 2024 and 2025 register tables, with parseable decision reference. Not a complete register.',collectedDate='2026-12-15'))
(root/'data/evidence.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print('Registry entries:',len(out),'excluded:',skips,'named organizations:',sum(bool(x['organization']) for x in out),'legacy lot refs:',len(lots))
