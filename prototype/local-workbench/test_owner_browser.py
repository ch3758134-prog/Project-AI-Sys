"""Browser DOM test; transport uses real loopback HTTP through a test bridge."""
import os, tempfile, json, threading, base64
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.error import HTTPError
from playwright.sync_api import sync_playwright
T=tempfile.TemporaryDirectory();os.environ['PAIS_DATA']=T.name
import app,workbench as w
w.ensure_preset();SHA='a'*40;P='evidence/BS-FW/BS-FW-01/status.json';A='evidence/BS-FW/BS-FW-01/architecture.md'
issue={'number':6,'title':'[V1] 固件架构（测试数据）','state':'open','body':f'assignment-id BS-FW-01 / worker BS-FW / status assigned\nrevision 2 / epoch 1\n成果分支：`evidence/bs-fw`\n独占写路径 `evidence/BS-FW/`\n当前回执 `{P}`'}
rec={'schema':'project-ai-sys/worker-receipt/1','issue':6,'assignment':'BS-FW-01','worker':'BS-FW','epoch':1,'revision':2,'sequence':2,'state':'submitted','artifacts':[A],'summary':'测试研究成果','decision_requests':['待决定的测试事项']}
def fixture(p,e):
    if '/commits/' in e:return {'sha':SHA}
    if '/issues?' in e:return [issue,{'number':3,'title':'[CONTROL] 研发组织测试','state':'open','body':'# 研发组织\nBS-MGR'}]
    if '/pulls?' in e:return []
    if '/branches?' in e:return [{'name':'management','commit':{'sha':SHA}},{'name':'evidence/bs-fw','commit':{'sha':SHA}}]
    if '/contents/' in e:
        path=e.split('/contents/')[1].split('?')[0];text={'docs/INDEX.md':'# 知识\n[当前状态](STATUS.md)','docs/STATUS.md':'# 项目当前状态\n测试环境状态',P:json.dumps(rec),A:'# 架构研究测试文档'}[path];return {'encoding':'base64','content':base64.b64encode(text.encode()).decode()}
    raise ValueError(e)
app.api=fixture;s=w.ThreadingHTTPServer(('127.0.0.1',0),w.Handler);threading.Thread(target=s.serve_forever,daemon=True).start();U=f'http://127.0.0.1:{s.server_port}'
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox']);page=browser.new_page(viewport={'width':1400,'height':900});page.set_default_timeout(5000);errs=[];page.on('pageerror',lambda e:errs.append(str(e)));page.on('dialog',lambda d:d.accept())
        def bridge(src,path,method,obj):
            try:
                r=Request(U+path,data=json.dumps(obj).encode() if method=='POST' else None,headers={'X-PAIS-Token':app.TOKEN,'Origin':U,'Content-Type':'application/json'},method=method)
                with urlopen(r) as res:return {'ok':True,'value':json.load(res)}
            except HTTPError as e:return {'ok':False,'value':json.load(e)}
        page.expose_binding('testBridge',bridge);html=(app.ROOT/'owner.html').read_text().replace('__PAIS_TOKEN__',app.TOKEN).replace('<script>',"<script>window.fetch=async(path,opt)=>{const r=await window.testBridge(path,opt.method,opt.body?JSON.parse(opt.body):null);return {ok:r.ok,json:async()=>r.value}};</script><script>",1);page.set_content(html)
        page.get_by_text('测试环境状态',exact=True).wait_for();page.get_by_role('button',name='研发组织',exact=True).click();page.get_by_text('测试研究成果',exact=True).wait_for();page.get_by_role('button',name='本地阅读成果').click();page.get_by_text('架构研究测试文档',exact=True).wait_for();page.get_by_role('button',name='任务与决策',exact=True).click();page.get_by_text('负责人意见',exact=True).wait_for();page.get_by_role('button',name='系统知识',exact=True).click();page.get_by_role('button',name='当前状态',exact=True).click();page.get_by_text('测试环境状态',exact=True).wait_for();page.get_by_role('button',name='本地工程',exact=True).click();root=str(Path(T.name)/'project-space');page.locator('input').first.fill(root);page.get_by_role('button',name='创建项目空间').click();page.get_by_role('button',name='打开目录').wait_for();assert Path(root).is_dir();page.get_by_role('button',name='负责人笔记',exact=True).click();page.locator('textarea').fill('本地私有笔记');page.get_by_role('button',name='保存笔记').click();page.wait_for_function("document.querySelector('textarea').value==='本地私有笔记'");assert w.local_settings('brakesync')['notes']=='本地私有笔记';assert not errs,errs;browser.close()
    print('PASS: overview, team, task, pinned artifact, knowledge, local project root, notes. Fixture remote / DOM transport.')
finally:s.shutdown();s.server_close();T.cleanup()
