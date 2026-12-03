"""Local isolated tests. GitHub responses are explicit fixtures, never live data."""
import os, tempfile, unittest, subprocess, pathlib, hashlib, base64, urllib.error
from unittest.mock import patch
from pathlib import Path
T=tempfile.TemporaryDirectory(); os.environ['PAIS_DATA']=T.name
import app

def run(*args): return subprocess.check_output(args,encoding='utf-8').strip()
class TestApp(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(); self.root=Path(self.tmp.name); app.DATA=self.root/'data';app.DATA.mkdir()
        self.repo=self.root/'repo'; self.repo.mkdir(); run('git','-C',str(self.repo),'init','-b','main');run('git','-C',str(self.repo),'config','user.name','Test');run('git','-C',str(self.repo),'config','user.email','test@example.invalid');run('git','-C',str(self.repo),'remote','add','origin','https://github.com/example/sample.git');(self.repo/'a.txt').write_text('v1');run('git','-C',str(self.repo),'add','a.txt');run('git','-C',str(self.repo),'commit','-m','v1'); self.old=app.git(self.repo,'rev-parse','HEAD'); (self.repo/'a.txt').write_text('v2');run('git','-C',str(self.repo),'commit','-am','v2');self.new=app.git(self.repo,'rev-parse','HEAD');run('git','-C',str(self.repo),'checkout','--detach',self.old);(self.repo/'a.txt').write_text('changed'); (self.repo/'staged.txt').write_text('stage');run('git','-C',str(self.repo),'add','staged.txt');(self.repo/'extra.txt').write_text('extra')
        self.p={**app.DEFAULT,'name':'test','management':'example/sample','engineering':'example/sample','ref':'main','branch':'main','local':str(self.repo)};app.configure({'id':'p',**self.p})
    def tearDown(self): self.tmp.cleanup()
    def test_read_and_preserve(self):
        paths=['a.txt','staged.txt','extra.txt','.git/index']; before=[hashlib.sha256((self.repo/x).read_bytes()).hexdigest() for x in paths]; l=app.local(self.p,self.new);self.assertEqual(l['head'],self.old);self.assertTrue(l['dirty']);self.assertEqual(l['counts'],[0,1]);self.assertEqual(l['relation'],'本地落后'); self.assertEqual(before,[hashlib.sha256((self.repo/x).read_bytes()).hexdigest() for x in paths]);self.assertEqual(app.local(self.p,'f'*40)['relation'],'SHA 不同，关系未知');self.assertEqual(app.local({**self.p,'engineering':'other/repo'})['status'],'仓库不匹配')
    def fixture(self,p,endpoint):
        if '/commits/' in endpoint:return {'sha':self.new}
        if '/issues?' in endpoint:return [{'number':1,'title':'fixture task','state':'open'},{'number':2,'pull_request':{},'state':'open'}]
        if '/pulls?' in endpoint:return [{'number':2,'state':'open'}]
        if '/branches?' in endpoint:return [{'name':'main','commit':{'sha':self.new},'protected':False}]
        if '/contents/' in endpoint:
            assert endpoint.endswith(self.new);return {'encoding':'base64','content':base64.b64encode(b'# fixture').decode()}
        raise ValueError(endpoint)
    def test_sync_cache_failure(self):
        with patch.object(app,'api',self.fixture): s=app.state('p',True)
        self.assertEqual(len(s['remote']['issues']['value']),1);self.assertEqual(s['remote']['knowledge']['source_sha'],self.new);self.assertEqual(s['local']['relation'],'本地落后')
        with patch.object(app,'api',side_effect=OSError('offline')): s=app.state('p',True)
        self.assertEqual(len(s['remote']['issues']['value']),1);self.assertTrue(s['remote']['issues']['error']);self.assertEqual(s['local']['relation'],'远程版本未知')
        with patch.object(app,'api',side_effect=urllib.error.HTTPError('https://example.invalid',429,'limited',None,None)): s=app.state('p',True)
        self.assertTrue(s['remote']['branches']['error']);self.assertEqual(s['local']['relation'],'远程版本未知')
    def test_receipt(self):
        rec=app.receipt('p',{'result':'失败','note':'fixture observation','artifact':'manual EXE'});self.assertEqual(rec['observed_head'],self.old);self.assertIn('不证明',rec['provenance']);self.assertEqual(len(app.load(app.DATA/'p.receipts.json',[])),1)
    def test_bad_config(self):
        with self.assertRaises(ValueError): app.configure({'id':'../bad',**self.p})
        with self.assertRaises(ValueError): app.configure({'id':'p',**self.p,'index':'../secret'})
if __name__=='__main__': unittest.main(verbosity=2)
