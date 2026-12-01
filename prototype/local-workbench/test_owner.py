"""V0.2 isolated tests: real temp Git and local HTTP; GitHub fixtures are not live."""
import base64, json, os, tempfile, unittest, threading, urllib.request, urllib.error
from pathlib import Path
from unittest.mock import patch
from test_app import TestApp
import workbench as w
import app

class OwnerTest(TestApp):
    def test_preset_and_local_space(self):
        ps=w.ensure_preset(); self.assertTrue(any(p['management']==w.PRESET['management'] for p in ps.values())); self.assertEqual(w.ensure_preset(),ps)
        root=self.root/'my-project';w.save_owner('p',{'root':str(root),'create':True});self.assertTrue(root.is_dir());self.assertEqual(w.save_owner('p',{'notes':'private'})['notes'],'private')
        mod=w.register_module('p',{'name':'FW','repo':'example/sample','branch':'main','path':str(self.repo)})
        d=w.module_detail('p',mod['id']);self.assertTrue(d['actual']['dirty']);self.assertIn('a.txt',d['status']);self.assertIn('v1',d['history'])
        with self.assertRaises(ValueError):w.register_module('p',{'name':'duplicate','repo':'example/sample','branch':'main','path':str(self.repo)})
        with self.assertRaises(ValueError):w.register_module('p',{'name':'bad','repo':'other/repo','branch':'main','path':str(self.repo)})
        w.configure_project({'id':'p',**self.p,'branch':''});self.assertEqual(app.getproject('p')['branch'],'');self.assertEqual(app.getproject('p')['local'],str(self.repo))
    def test_worker_projection_and_cache(self):
        path='evidence/BS-FW/BS-FW-01/status.json';artifact='evidence/BS-FW/BS-FW-01/architecture.md';issue={'number':6,'title':'[V1] architecture','state':'open','body':f'assignment-id BS-FW-01 / worker BS-FW / status assigned\nrevision 2 / epoch 1\n成果分支：`evidence/bs-fw`\n独占写路径 `evidence/BS-FW/`\n当前回执 `{path}`'}
        rec={'schema':'project-ai-sys/worker-receipt/1','issue':6,'assignment':'BS-FW-01','worker':'BS-FW','epoch':1,'revision':2,'sequence':2,'state':'submitted','artifacts':[artifact],'summary':'fixture research'}
        def fixture(p,endpoint):
            if '/commits/' in endpoint:return {'sha':self.new}
            if '/issues?' in endpoint:return [issue,{'number':3,'title':'[CONTROL] fixture','state':'open','body':'team'}]
            if '/pulls?' in endpoint:return []
            if '/branches?' in endpoint:return [{'name':'main','commit':{'sha':self.new}},{'name':'evidence/bs-fw','commit':{'sha':self.new}}]
            if '/contents/' in endpoint:
                name=endpoint.split('/contents/')[1].split('?')[0];data={self.p['index']:'# index\n[状态](STATUS.md)','project/STATUS.md':'# Current state\nActual fixture',path:json.dumps(rec),artifact:'# Research'}[name];return {'encoding':'base64','content':base64.b64encode(data.encode()).decode()}
            raise ValueError(endpoint)
        with patch.object(app,'api',fixture):s=w.owner_state('p',True)
        self.assertEqual(s['overview']['workers'][0]['receipt']['state'],'submitted');self.assertEqual(s['overview']['control']['number'],3);self.assertEqual(len(s['overview']['documents']),2)
        self.assertEqual(w.read_text(self.p,artifact,self.new)['text'],'# Research') # pre-cached
        with self.assertRaises(ValueError):w.validate_receipt(w.worker_contract(issue),{**rec,'revision':1})
        with self.assertRaises(ValueError):w.validate_receipt(w.worker_contract(issue),{**rec,'artifacts':['other/file.md']})
        with patch.object(app,'api',side_effect=OSError('offline')):s=w.owner_state('p',True)
        self.assertTrue(s['overview']['stale']);self.assertEqual(s['overview']['workers'][0]['receipt']['state'],'submitted')
    def test_feedback_guard(self):
        with self.assertRaises(ValueError):w.publish_feedback('p',{'issue':6,'body':'note','confirmed':False})
        class R: returncode=0;stdout=b'{"id":42}'
        with patch.object(app.shutil,'which',return_value='gh'),patch.object(app,'api',return_value={'number':6,'state':'open'}),patch.object(w.subprocess,'run',return_value=R()) as cmd:
            r=w.publish_feedback('p',{'issue':6,'body':'owner feedback','confirmed':True});self.assertEqual(r['id'],42);self.assertEqual(json.loads(cmd.call_args.kwargs['input']),{'body':'owner feedback'})
            self.assertEqual(cmd.call_args.args[0][-3:],['repos/example/sample/issues/6/comments','--input','-'])
    def test_http(self):
        s=w.ThreadingHTTPServer(('127.0.0.1',0),w.Handler);t=threading.Thread(target=s.serve_forever,daemon=True);t.start();url=f'http://127.0.0.1:{s.server_port}'
        try:
            self.assertIn('项目负责人工作台',urllib.request.urlopen(url).read().decode());self.assertEqual(json.load(urllib.request.urlopen(urllib.request.Request(url+'/api/projects',headers={'X-PAIS-Token':app.TOKEN})))['p']['name'],'test')
            with self.assertRaises(urllib.error.HTTPError):urllib.request.urlopen(url+'/api/projects')
            req=urllib.request.Request(url+'/api/owner',data=b'{"id":"p","notes":"abc"}',headers={'X-PAIS-Token':app.TOKEN,'Origin':'https://wrong.example','Content-Type':'application/json'})
            with self.assertRaises(urllib.error.HTTPError):urllib.request.urlopen(req)
        finally:s.shutdown();s.server_close();t.join()

if __name__=='__main__':unittest.main(verbosity=2)
