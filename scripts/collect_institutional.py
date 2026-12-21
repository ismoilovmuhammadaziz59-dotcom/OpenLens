"""Read-only institutional disclosure collection, with a metadata-only review queue.

No raw reports or transaction rows are published. Run from the repository root:
python scripts/collect_institutional.py --output /tmp/collection.json
"""
import argparse
import datetime as dt
import hashlib
import json
import pathlib
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from lxml import html
from collect_reports import SOURCES, atomic_json

PAGES = {key: (url, 'annex') for key, url in SOURCES.items()}
PAGES.update({
    'higher-education': ('https://gov.uz/oz/edu/sections/view/17209', 'section'),
    'energy-ministry': ('https://gov.uz/oz/minenergy/sections/view/33274', 'index'),
    'culture-ministry': ('https://gov.uz/oz/mc/sections/view/6117', 'section'),
    'digital-procurement': ('https://gov.uz/oz/digital/sections/view/1633', 'section'),
    'standards-agency': ('https://gov.uz/oz/standart/pages/ochiq-ma-lumotlar-sifatida-joylashtirilishi-kerak-bo-lgan-ijtimoiy-ahamiyatga-molik-ma-lumotlar-ro-yxati', 'index'),
})
LIMIT_PAGE = 8 * 1024 * 1024
LIMIT_REPORT = 20 * 1024 * 1024
RETRYABLE = {408, 429, 500, 502, 503, 504}

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def fetch(url, maximum, opener=None, sleep=time.sleep):
    opener = opener or urllib.request.build_opener(NoRedirect).open
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'OpenLens institutional disclosure collector/1.0'})
            with opener(req, timeout=20) as res:
                if res.status != 200 or res.geturl() != url:
                    raise ValueError('Unexpected HTTP status or redirect')
                body = res.read(maximum + 1)
                if len(body) > maximum or not body:
                    raise ValueError('Empty or oversized response')
                return body
        except urllib.error.HTTPError as exc:
            if exc.code not in RETRYABLE or attempt == 2:
                raise
            retry = exc.headers.get('Retry-After', '') if exc.headers else ''
            if retry and (not retry.isdigit() or int(retry) > 60):
                raise
            delay = max(2**attempt, int(retry or 0))
        except (urllib.error.URLError, TimeoutError):
            if attempt == 2:
                raise
            delay = 2**attempt
        sleep(delay)

def attachment(url):
    u = urllib.parse.urlsplit(url)
    return (u.scheme == 'https' and u.netloc == 'api-portal.gov.uz' and not u.query and not u.fragment
            and re.fullmatch(r'/uploads/[A-Za-z0-9_./-]+\.(?:pdf|xlsx|docx)', u.path, re.I)
            and '..' not in u.path.split('/'))

def discover(raw, mode):
    root = html.fromstring(raw)
    if mode == 'section':
        # These pages are dedicated procurement sections, not general open-data indexes.
        headings = ' '.join(' '.join(n.text_content().split()) for n in root.xpath('//h1|//h2|//h3'))
        if not re.search(r'davlat\s+xarid', headings, re.I):
            raise ValueError('Expected procurement heading absent')
        nodes = root.xpath('//table//a[@href]') or root.xpath('//article//a[@href]|//main//a[@href]')
    else:
        rx = (r'asosiy vositalar xarid|kam baholi va tez' if mode == 'annex' else
              r'davlat xaridlari to[‘’\x27ʻ]g[‘’\x27ʻ]risidagi ma[‘’\x27ʻ]lumotlar')
        rows = [tr for tr in root.xpath('//tr') if re.search(rx, ' '.join(tr.text_content().split()), re.I)]
        if not rows:
            raise ValueError('Expected procurement table absent')
        nodes = [a for tr in rows for a in tr.xpath('.//a[@href]')]
    links = sorted({a.get('href') for a in nodes if attachment(a.get('href'))})
    if not links:
        raise ValueError('No matching public attachments; review page layout')
    if len(links) > 150:
        raise ValueError('Unexpectedly large attachment list; review required')
    return links

def signature(url, raw):
    ext = url.rsplit('.', 1)[-1].lower()
    if ext == 'pdf' and not raw.startswith(b'%PDF-'):
        raise ValueError('Invalid PDF signature')
    if ext in ('xlsx', 'docx') and not raw.startswith(b'PK\x03\x04'):
        raise ValueError('Invalid Office file signature')
    return hashlib.sha256(raw).hexdigest()

def collect(pages, baseline, fetcher=fetch, max_reports=100):
    deadline = time.monotonic() + 20 * 60
    checks = []; candidates = {}; known_hashes = {h for hashes in baseline.values() for h in hashes}
    for key, (page, mode) in pages.items():
        try:
            if time.monotonic() >= deadline:
                raise TimeoutError("Collection time budget exhausted")
            links = discover(fetcher(page, LIMIT_PAGE), mode)
            for link in links:
                candidates.setdefault(link, []).append(key)
            checks.append({'agency': key, 'page': page, 'status': 'discovered', 'links': len(links)})
        except Exception as exc:
            checks.append({'agency': key, 'page': page, 'status': 'failed', 'error': type(exc).__name__ + ': ' + str(exc)[:200]})
    reports = []; run_hashes = set()
    # Audit unrecognized links first; known reports still get byte comparison when budget permits.
    ordered = sorted(candidates, key=lambda u: (u in baseline, u))
    for i, url in enumerate(ordered):
        report = {'url': url, 'sources': candidates[url]}
        try:
            if i >= max_reports or time.monotonic() >= deadline:
                report['status'] = 'deferred'
            else:
                raw = fetcher(url, LIMIT_REPORT); sha = signature(url, raw)
                report.update(sha256=sha, bytes=len(raw))
                if sha in baseline.get(url, []):
                    status = 'unchanged'
                elif sha in known_hashes or sha in run_hashes:
                    status = 'duplicate_bytes'
                elif url in baseline:
                    status = 'changed_review_required'
                else:
                    status = 'new_review_required'
                report['status'] = status
                run_hashes.add(sha)
        except Exception as exc:
            report.update(status='failed', error=type(exc).__name__ + ': ' + str(exc)[:200])
        reports.append(report)
    return {
        'checkedAt': dt.datetime.now(dt.timezone.utc).isoformat(), 'checks': checks, 'reports': reports,
        'complete': all(c['status'] == 'discovered' for c in checks) and all(r['status'] not in ('failed', 'deferred') for r in reports),
        'readyForReview': sum(r['status'] in ('new_review_required', 'changed_review_required') for r in reports),
        'recordsImported': 0,
        'note': 'Original byte hashes and file signatures only; row validation and reviewed ingestion are separate.',
    }

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=pathlib.Path, required=True)
    parser.add_argument('--baseline', type=pathlib.Path, default=pathlib.Path(__file__).with_name('institutional_hashes.json'))
    parser.add_argument('--max-reports', type=int, default=100)
    args = parser.parse_args()
    if not 1 <= args.max_reports <= 150:
        parser.error('max-reports must be 1–150')
    baseline = json.loads(args.baseline.read_text())
    if not isinstance(baseline, dict) or any(not attachment(url) or not isinstance(hashes, list) or any(not re.fullmatch('[a-f0-9]{64}', h) for h in hashes) for url, hashes in baseline.items()):
        raise ValueError('Malformed reviewed baseline')
    result = collect(PAGES, baseline, max_reports=args.max_reports)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    atomic_json(args.output, result)
    print(json.dumps({k: v for k, v in result.items() if k != 'reports'}, ensure_ascii=False))
    return 0 if result['complete'] else 1

if __name__ == '__main__':
    raise SystemExit(main())
