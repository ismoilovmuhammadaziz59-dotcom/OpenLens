import json
import pathlib
import tempfile
import unittest
import urllib.error
from collect_reports import discover, fetch_page

URL = 'https://gov.uz/oz/test'
ANNEX = 'https://api-portal.gov.uz/test.pdf'
HTML = f'<table><tr><td>Asosiy vositalar xarid qilish</td><td><a href="{ANNEX}">PDF</a><a href="{ANNEX}">duplicate</a><a href="https://other.example/test.pdf">outside</a></td></tr></table>'.encode()
class Tests(unittest.TestCase):
    def test_idempotent_partial_discovery(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp)
            seed=root/'seed.json'
            seed.write_text(json.dumps([{'url':'https://api-portal.gov.uz/existing.pdf'}]))
            out=root/'out'
            def fetch(url):
                if url.endswith('/bad'): raise TimeoutError('fixture failure')
                return HTML
            cfg={'good':URL,'bad':URL+'/bad'}
            one=discover(out,seed,cfg,fetch)
            self.assertFalse(one['complete'])
            self.assertEqual(one['new'],1)
            self.assertEqual(one['known'],2)
            self.assertEqual(discover(out,seed,cfg,fetch)['new'],0)
            self.assertEqual(len(json.loads((out/'manifest.json').read_text())),2)
    def test_malformed_page_does_not_report_success(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp); seed=root/'seed.json'; seed.write_text('[]')
            result=discover(root/'out',seed,{'x':URL},lambda url:b'<html>access unavailable</html>')
            self.assertFalse(result['complete'])
            self.assertEqual(result['new'],0)
    def test_duplicate_seed_fails_without_overwrite(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp); seed=root/'seed.json'; seed.write_text('[{"url":"a"},{"url":"a"}]')
            with self.assertRaises(ValueError):
                discover(root/'out',seed,{},lambda url:HTML)
            self.assertFalse((root/'out'/'manifest.json').exists())
    def test_retry_transient_and_not_forbidden(self):
        delays=[]
        calls=[]
        def opener(request,timeout):
            calls.append(1)
            raise urllib.error.HTTPError(URL,503,'unavailable',{},None)
        with self.assertRaises(urllib.error.HTTPError):
            fetch_page(URL,opener=opener,sleeper=delays.append)
        self.assertEqual(len(calls),3)
        self.assertEqual(delays,[1,2])
        calls.clear()
        def denied(request,timeout):
            calls.append(1)
            raise urllib.error.HTTPError(URL,403,'forbidden',{},None)
        with self.assertRaises(urllib.error.HTTPError):
            fetch_page(URL,opener=denied,sleeper=delays.append)
        self.assertEqual(len(calls),1)
if __name__=='__main__':
    unittest.main()
