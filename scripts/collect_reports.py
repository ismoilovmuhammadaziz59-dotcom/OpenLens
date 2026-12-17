"""Fetch known public annex links and discover new ones from government portals.
Run: python scripts/collect_reports.py /tmp/openlens-collection
Then python scripts/import_reports.py /tmp/openlens-collection --download
This is an operator-run collection workflow, not a hosted schedule.
"""
import argparse, pathlib, urllib.request, json, re, datetime
from lxml import html
p=argparse.ArgumentParser();p.add_argument('folder',type=pathlib.Path);a=p.parse_args();a.folder.mkdir(parents=True,exist_ok=True)
sources={
 'energy':'https://gov.uz/oz/uzenergoinspeksiya/sections/view/142334',
 'agro':'https://gov.uz/oz/agroinspeksiya/sections/view/155974',
 'sport':'https://gov.uz/oz/sport/pages/3299-son-nizom-bo-yicha-ochiq-ma-lumotlar',
 'digital':'https://gov.uz/oz/digital/pages/3299-son-nizom-bo-yicha-ma-lumotlar',
 'hydro':'https://gov.uz/oz/hydromet/pages/davlat-xaridlari',
 'veterinary':'https://gov.uz/oz/vnadzor/pages/3299-son-nizom-bo-yicha-ma-lumotlar'}
base=(pathlib.Path(__file__).resolve().parents[1]/'data/source-manifest.json')
prior=a.folder/'manifest.json'
manifest=json.loads((prior if prior.exists() else base).read_text());seen={x['url'] for x in manifest}
errors=[]; checks=[]
for agency,url in sources.items():
 before=len(manifest)
 try:
  with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=30) as r: d=html.fromstring(r.read(8*1024*1024))
  for tr in d.xpath('//tr'):
   title=' '.join(tr.text_content().split())
   kind=4 if re.search('asosiy vositalar xarid',title,re.I) else 5 if re.search('kam baholi va tez',title,re.I) else None
   if not kind:continue
   for u in tr.xpath('.//a/@href'):
    if not u.startswith('https://api-portal.gov.uz/') or not re.search(r'\.(pdf|docx|xlsx)$',u,re.I) or u in seen:continue
    seen.add(u);manifest.append(dict(filename=f"{agency}-{kind}-{len(manifest)+1}.{u.split('.')[-1]}",agency=agency,annex=kind,url=u,context=title))
  checks.append(dict(agency=agency,url=url,success=True,new=len(manifest)-before))
 except Exception as e:
  errors.append((agency,str(e)))
  checks.append(dict(agency=agency,url=url,success=False,new=len(manifest)-before))

prior.write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
(a.folder/'collection-status.json').write_text(json.dumps(dict(checkedAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),known=len(manifest),new=sum(c['new'] for c in checks),checks=checks),ensure_ascii=False,indent=2))
print('Known source reports:',len(manifest),'Errors:',errors)
if errors:raise SystemExit(1)
