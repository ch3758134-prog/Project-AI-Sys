"""Optional UI test: requires playwright and Chromium. Remote data explicitly fixture-only."""
import tempfile,os,threading,base64,subprocess,json,sys
from pathlib import Path
from urllib.request import urlopen,Request
from urllib.error import HTTPError
from playwright.sync_api import sync_playwright
T=tempfile.TemporaryDirectory();os.environ['PAIS_DATA']=T.name
import app
P=Path(T.name)/'repo';P.mkdir()
def g(*a):return subprocess.check_output(['git','-C',str(P),*a],encoding='utf-8').strip()
g('init','-b','main');g('config','user.name','Probe');g('config','user.email','probe@example.invalid');g('remote','add','origin','https://github.com/example/sample.git');(P/'f').write_text('hello');g('add','f');g('commit','-m','test');SHA=g('rev-parse','HEAD');(P/'f').write_text('modified')
app.configure({'id':'default',**app.DEFAULT,'management':'example/sample','engineering':'example/sample','branch':'main','ref':'main','local':str(P)})
def fixture(p,e):
    if '/commits/' in e:return {'sha':SHA}
    if '/issues?' in e:return [{'number':1,'title':'测试任务（隔离数据）','state':'open','updated_at':'2026-11-30','body':'测试回执'}]
    if '/pulls?' in e:return [{'number':2,'title':'隔离 PR','state':'open','head':{'ref':'work','sha':SHA},'base':{'ref':'main'}}]
    if '/branches?' in e:return [{'name':'main','protected':False,'commit':{'sha':SHA}}]
    if '/contents/' in e:return {'encoding':'base64','content':base64.b64encode(('# 测试知识\n[研究材料](research.md)' if 'INDEX.md' in e else '# 研究材料：隔离文档').encode()).decode()}
    raise ValueError(e)
app.api=fixture
srv=app.ThreadingHTTPServer(('127.0.0.1',0),app.Handler);threading.Thread(target=srv.serve_forever,daemon=True).start();URL=f'http://127.0.0.1:{srv.server_port}'
try:
    try:urlopen(URL+'/api/projects');raise AssertionError('missing auth accepted')
    except HTTPError as e:assert e.code==403
    req=Request(URL+'/api/config',data=b'{}',headers={'Content-Type':'application/json','Origin':'https://example.invalid','X-PAIS-Token':app.TOKEN},method='POST')
    try:urlopen(req);raise AssertionError('cross origin accepted')
    except HTTPError as e:assert e.code==403
    with sync_playwright() as pw:
        kw={'headless':True,'args':['--no-sandbox']};exe=os.getenv('CHROMIUM_PATH');
        if exe:kw['executable_path']=exe
        browser=pw.chromium.launch(**kw);page=browser.new_page(viewport={'width':1360,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        if '--dom' in sys.argv:
            # Browser runtime test without network navigation. Actual HTTP handler is checked separately.
            def bridge(source,path,method,obj):
                try:
                    headers={'X-PAIS-Token':app.TOKEN,'Origin':URL,'Content-Type':'application/json'};request=Request(URL+path,data=json.dumps(obj).encode() if method=='POST' else None,headers=headers,method=method)
                    with urlopen(request) as r:return {'ok':True,'value':json.load(r)}
                except HTTPError as e:return {'ok':False,'value':json.load(e)}
            page.expose_binding('testBridge',bridge)
            html=(app.ROOT/'index.html').read_text(encoding='utf-8').replace('__PAIS_TOKEN__',app.TOKEN).replace('<script>',"<script>window.fetch=async(path,opt)=>{const r=await window.testBridge(path,opt.method,opt.body?JSON.parse(opt.body):null);return {ok:r.ok,json:async()=>r.value}};</script><script>",1)
            page.set_content(html)
        else: page.goto(URL)
        page.get_by_text('已读取远程资料。',exact=False).wait_for();page.get_by_role('button',name='研发任务',exact=True).click();page.get_by_text('#1 测试任务（隔离数据）').wait_for();page.get_by_placeholder('搜索任务编号或标题').fill('不存在');page.get_by_text('没有匹配的已取得任务').wait_for();page.get_by_role('button',name='系统知识',exact=True).click();page.get_by_role('button',name='本地阅读').click();page.get_by_text('# 研究材料：隔离文档',exact=True).wait_for();page.get_by_role('button',name='本地工程',exact=True).click();page.get_by_text('存在本地修改',exact=True).wait_for();page.get_by_text('版本一致',exact=True).wait_for();page.get_by_role('button',name='实测回执',exact=True).click();page.locator('textarea').fill('隔离浏览器实测回执');page.get_by_role('button',name='保存回执').click();page.get_by_text('隔离浏览器实测回执',exact=True).wait_for();page.get_by_role('button',name='项目设置',exact=True).click();page.locator('input[name=name]').fill('浏览器登记验证');page.get_by_role('button',name='保存项目').click();page.locator('#project option:checked').wait_for(state='attached');assert page.locator('#project option:checked').text_content()=='浏览器登记验证';assert not errors,errors;browser.close()
    print(('DOM transport fixture; ' if '--dom' in sys.argv else 'Direct loopback navigation; ')+'PASS: HTTP token / origin guards, browser startup, task filter, pinned document read, actual local Git state, receipt persistence, project config. GitHub responses were fixtures.')
finally:srv.shutdown();srv.server_close();T.cleanup()
