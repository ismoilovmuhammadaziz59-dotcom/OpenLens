import hashlib
import unittest
import urllib.error
from collect_institutional import attachment, collect, discover, fetch, signature

PAGE = 'https://gov.uz/oz/test'
A = 'https://api-portal.gov.uz/uploads/1/a.pdf'
B = 'https://api-portal.gov.uz/uploads/1/b.pdf'
C = 'https://api-portal.gov.uz/uploads/1/c.pdf'
D = 'https://api-portal.gov.uz/uploads/1/d.pdf'
E = 'https://api-portal.gov.uz/uploads/1/e.pdf'
PDF = b'%PDF-1.7 original'
SHA = hashlib.sha256(PDF).hexdigest()

def page(*links):
    return ('<h1>Davlat xaridlari to‘g‘risidagi ma’lumotlar</h1><table><tr>'
            + ''.join('<td><a href="'+x+'">PDF</a></td>' for x in links)
            + '</tr></table>').encode()

class CollectorTests(unittest.TestCase):
    def test_scope(self):
        self.assertEqual(discover(page(A,A,'https://example.org/abc.pdf'), 'section'),[A])
        self.assertFalse(attachment('https://api-portal.gov.uz.evil.test/uploads/a.pdf'))
        self.assertFalse(attachment('https://api-portal.gov.uz/uploads/../a.pdf'))
        with self.assertRaises(ValueError): discover(b'<h1>Other data</h1>', 'section')
    def test_failure_and_dedup(self):
        def fake(url, limit):
            if url==PAGE: return page(A,B,C,D,E)
            if url==A or url==B: return PDF
            if url==C: return b'%PDF-1.7 changed'
            if url==D: return b'<html>error</html>'
            if url==E: raise TimeoutError()
            raise AssertionError(url)
        baseline={A:[SHA],C:['0'*64]}
        result=collect({'ok':(PAGE,'section'),'bad':(PAGE+'/bad','section')},baseline,fake)
        statuses={r['url']:r['status'] for r in result['reports']}
        self.assertEqual(statuses,{A:'unchanged',B:'duplicate_bytes',C:'changed_review_required',D:'failed',E:'failed'})
        self.assertEqual(result['readyForReview'],1)
        self.assertFalse(result['complete'])
        self.assertEqual(result['recordsImported'],0)
        self.assertEqual(baseline,{A:[SHA],C:['0'*64]})
    def test_new_and_limit(self):
        result=collect({'ok':(PAGE,'section')},{},lambda u,l:page(A,B) if u==PAGE else PDF,max_reports=1)
        self.assertEqual([r['status'] for r in result['reports']],['new_review_required','deferred'])
        self.assertFalse(result['complete'])
    def test_no_retry_for_access_denial(self):
        calls=[]
        def denied(req,timeout):
            calls.append(1)
            raise urllib.error.HTTPError(req.full_url,403,'denied',{},None)
        with self.assertRaises(urllib.error.HTTPError): fetch(PAGE,100,denied,lambda _:None)
        self.assertEqual(len(calls),1)
    def test_retry_transient(self):
        calls=[]; sleeps=[]
        def fail(req,timeout):
            calls.append(1)
            raise urllib.error.HTTPError(req.full_url,503,'unavailable',{},None)
        with self.assertRaises(urllib.error.HTTPError): fetch(PAGE,100,fail,sleeps.append)
        self.assertEqual(len(calls),3)
        self.assertEqual(sleeps,[1,2])
    def test_signature(self):
        with self.assertRaises(ValueError): signature(A,b'<html>blocked</html>')

if __name__=='__main__': unittest.main()
