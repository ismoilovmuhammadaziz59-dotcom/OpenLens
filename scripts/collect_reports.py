"""Discover official procurement annex candidates without changing production data.

Run: python scripts/collect_reports.py /tmp/openlens-collection
Use --seed to supply an existing reviewed manifest if the private data directory
is unavailable. Run scripts/import_reports.py separately after review.
"""
import argparse
import datetime
import json
import os
import pathlib
import re
import tempfile
import time
import urllib.error
import urllib.request
from lxml import html

SOURCES = {
 'energy':'https://gov.uz/oz/uzenergoinspeksiya/sections/view/142334',
 'agro':'https://gov.uz/oz/agroinspeksiya/sections/view/155974',
 'sport':'https://gov.uz/oz/sport/pages/3299-son-nizom-bo-yicha-ochiq-ma-lumotlar',
 'digital':'https://gov.uz/oz/digital/pages/3299-son-nizom-bo-yicha-ma-lumotlar',
 'hydro':'https://gov.uz/oz/hydromet/pages/davlat-xaridlari',
 'veterinary':'https://gov.uz/oz/vnadzor/pages/3299-son-nizom-bo-yicha-ma-lumotlar'}
MAX_BYTES = 8 * 1024 * 1024
RETRYABLE = {408, 429, 502, 503, 504}

def fetch_page(url, attempts=3, opener=urllib.request.urlopen, sleeper=time.sleep):
    for attempt in range(attempts):
        try:
            request = urllib.request.Request(url, headers={'User-Agent':'OpenLens public disclosure discovery'})
            with opener(request, timeout=30) as response:
                if response.geturl() != url:
                    raise ValueError('Unexpected source redirect')
                raw = response.read(MAX_BYTES + 1)
                if len(raw) > MAX_BYTES:
                    raise ValueError('Source exceeds size limit')
                return raw
        except urllib.error.HTTPError as exc:
            if exc.code not in RETRYABLE or attempt + 1 == attempts:
                raise
            retry_after = exc.headers.get('Retry-After','') if exc.headers else ''
            # Do not retry sooner than the server requests, or wait indefinitely.
            if retry_after:
                if not retry_after.isdigit() or int(retry_after) > 60:
                    raise
                delay = max(2 ** attempt, int(retry_after))
            else:
                delay = 2 ** attempt
        except (urllib.error.URLError, TimeoutError):
            if attempt + 1 == attempts:
                raise
            delay = 2 ** attempt
        sleeper(delay)

def atomic_json(path, obj):
    fd, temporary = tempfile.mkstemp(dir=path.parent, prefix=path.name + '.', suffix='.tmp')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as stream:
            json.dump(obj, stream, ensure_ascii=False, indent=2)
            stream.write('\n')
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, path)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)

def discover(folder, seed, sources=SOURCES, fetch=fetch_page):
    folder.mkdir(parents=True, exist_ok=True)
    prior = folder / 'manifest.json'
    manifest = json.loads((prior if prior.exists() else seed).read_text(encoding='utf-8'))
    if not isinstance(manifest, list) or any(not isinstance(x, dict) or not isinstance(x.get('url'), str) for x in manifest):
        raise ValueError('Invalid reviewed manifest; previous data preserved')
    seen = {x['url'] for x in manifest}
    if len(seen) != len(manifest):
        raise ValueError('Duplicate URLs in reviewed manifest; resolve before discovery')
    checks = []
    for agency, url in sources.items():
        candidates = []
        try:
            tree = html.fromstring(fetch(url))
            matching = 0
            local_seen = set()
            for tr in tree.xpath('//tr'):
                title = ' '.join(tr.text_content().split())
                kind = 4 if re.search('asosiy vositalar xarid', title, re.I) else 5 if re.search('kam baholi va tez', title, re.I) else None
                if not kind:
                    continue
                matching += 1
                for u in tr.xpath('.//a/@href'):
                    if not u.startswith('https://api-portal.gov.uz/') or not re.search(r'\.(pdf|docx|xlsx)$', u, re.I) or u in seen or u in local_seen:
                        continue
                    local_seen.add(u)
                    candidates.append(dict(filename=f"{agency}-{kind}-{len(manifest)+len(candidates)+1}.{u.split('.')[-1]}", agency=agency, annex=kind, url=u, context=title))
            if not matching:
                raise ValueError('Expected annex table rows absent; source format may have changed')
            manifest.extend(candidates)
            seen.update(local_seen)
            checks.append(dict(agency=agency,url=url,success=True,new=len(candidates)))
        except Exception as exc:
            checks.append(dict(agency=agency,url=url,success=False,new=0,error=f'{type(exc).__name__}: {exc}'))
    atomic_json(prior, manifest)
    status = dict(checkedAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),known=len(manifest),new=sum(c['new'] for c in checks),checks=checks,complete=all(c['success'] for c in checks))
    atomic_json(folder / 'collection-status.json', status)
    return status

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=pathlib.Path)
    parser.add_argument('--seed',type=pathlib.Path,default=pathlib.Path(__file__).resolve().parents[1]/'data/source-manifest.json')
    args = parser.parse_args()
    status = discover(args.folder, args.seed)
    print(json.dumps(status,ensure_ascii=False))
    return 0 if status['complete'] else 1

if __name__ == '__main__':
    raise SystemExit(main())
