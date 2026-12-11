"""负责人本地工作台。复用 0.1 的 Git/API/本机服务，不执行远程命令。"""
import app as base
import json, os, posixpath, re, subprocess, threading, urllib.parse, webbrowser
from pathlib import Path
from http.server import ThreadingHTTPServer

PRESET={**base.DEFAULT,'name':'BrakeSync','management':'ch3758134-prog/sync_Brake',
        'ref':'management','engineering':'ch3758134-prog/sync_Brake','branch':'','local':'','index':'docs/INDEX.md'}
OP=threading.RLock()
SHA=re.compile(r'^[a-fA-F0-9]{40}$')
IDENT=re.compile(r'^[A-Za-z0-9_-]{1,64}$')
PATH=re.compile(r'^[A-Za-z0-9_./-]{1,300}$')

def ensure_preset():
    with base.LOCK:
        ps=base.projects()
        if not any(p.get('management','').lower()==PRESET['management'].lower() for p in ps.values()):
            k='brakesync'
            while k in ps:k+='-new'
            ps[k]=PRESET.copy();base.save(base.DATA/'projects.json',ps)
        return ps

def local_settings(pid):
    base.getproject(pid)
    return base.load(base.DATA/(pid+'.owner.json'),{'root':'','notes':'','modules':[]})

def valid_path(path):
    return isinstance(path,str) and PATH.fullmatch(path) and all(x not in ('','.','..') for x in path.split('/'))

def read_text(p, path, sha):
    if not valid_path(path) or not SHA.fullmatch(sha):raise ValueError('文档路径或版本无效')
    key=base.hashlib.sha256((p['management']+'\n'+sha+'\n'+path).encode()).hexdigest()
    fp=base.DATA/('owner-doc-'+key+'.json');old=base.load(fp,None)
    if old:return old
    r=base.api(p,'repos/'+p['management']+'/contents/'+urllib.parse.quote(path,safe='/')+'?ref='+sha)
    if r.get('encoding')!='base64' or r.get('size',0)>1000000:raise ValueError('仅支持 1 MB 内文本')
    raw=base.base64.b64decode(r['content']);
    if len(raw)>1000000:raise ValueError('文档过大')
    d={'path':path,'sha':sha,'text':raw.decode('utf-8'),'at':base.now()};base.save(fp,d);return d

def linked_docs(index,text):
    result=[]
    for title,link in re.findall(r'\[([^\]]+)\]\(([^)]+)\)',text):
        if not re.fullmatch(r'[A-Za-z0-9_./-]+\.md',link):continue
        path=posixpath.normpath(posixpath.join(posixpath.dirname(index),link))
        if valid_path(path) and path!=index and path not in [v[1] for v in result]:result.append((title,path))
    return result

def worker_contract(issue):
    """仅识别当前框架明确登记的字段；未知格式保留 Issue 原文。"""
    b=issue.get('body') or ''
    m=re.search(r'assignment-id\s+([\w-]+)\s*/\s*worker\s+([\w-]+)',b,re.I)
    ep=re.search(r'revision\s+(\d+)\s*/\s*epoch\s+(\d+)',b,re.I)
    br=re.search(r'成果分支：\s*`([^`]+)`',b)
    dr=re.search(r'独占写路径\s*`([^`]+)`',b)
    st=re.search(r'当前回执\s*`([^`]+)`',b)
    if not all((m,ep,br,dr,st)):return None
    prefix=dr[1].rstrip('/')+'/'
    if not base.valid_ref(br[1]) or not valid_path(prefix.rstrip('/')) or not valid_path(st[1]) or not st[1].startswith(prefix):return None
    return {'issue':issue['number'],'assignment':m[1],'worker':m[2],'epoch':int(ep[2]),'revision':int(ep[1]),'branch':br[1],'prefix':prefix,'path':st[1]}

def validate_receipt(c,r):
    if not isinstance(r,dict) or r.get('schema')!='project-ai-sys/worker-receipt/1':raise ValueError('回执格式未知')
    if any(r.get(k)!=c[k] for k in ('issue','assignment','worker','epoch','revision')):raise ValueError('回执与当前任务授权不一致')
    if type(r.get('sequence')) is not int or r['sequence']<1 or r.get('state') not in ('active','blocked','awaiting_decision','submitted'):raise ValueError('回执状态无效')
    if not isinstance(r.get('artifacts'),list) or any(not valid_path(x) or not x.startswith(c['prefix']) for x in r['artifacts']):raise ValueError('成果路径超出授权目录')
    return r

def projection(pid,s):
    p=s['project'];r=s['remote'];c={'documents':[],'workers':[],'control':None,'at':base.now(),'errors':[]}
    ms=r.get('management_sha',{});sha=ms.get('value')
    if not isinstance(sha,str) or not SHA.fullmatch(sha) or ms.get('error'):raise RuntimeError('当前管理版本未取得，保留上次投影')
    issues=r.get('issues',{});branches=r.get('branches',{})
    if issues.get('error') or branches.get('error'):raise RuntimeError('任务或分支查询失败，保留上次投影')
    for i in issues.get('value') or []:
        if (i.get('title') or '').startswith('[CONTROL]') and i.get('state')=='open':
            if c['control'] is not None:c['errors'].append('存在多个开放控制 Issue，需核实')
            else:c['control']=i
    # Pin index and documents to one management commit. Keep individual failures visible.
    index=read_text(p,p['index'],sha);c['documents'].append({'title':'知识索引',**index});links=linked_docs(p['index'],index['text'])
    for title,path in links[:8]:
        try:c['documents'].append({'title':title,**read_text(p,path,sha)})
        except Exception as e:c['errors'].append(path+'：'+str(e)[:220])
    c['more_documents']=len(links)>8
    for i in issues.get('value') or []:
        contract=worker_contract(i)
        if not contract or i.get('state')!='open':continue
        w={'contract':contract,'issue_title':i.get('title'),'receipt':None,'sha':None,'error':None}
        try:
            # branches endpoint only refers to engineering repo; resolve directly if different.
            if p['management']==p['engineering']:
                br=next(x for x in branches.get('value',[]) if x['name']==contract['branch']);head=br['commit']['sha']
            else:head=base.api(p,'repos/'+p['management']+'/commits/'+urllib.parse.quote(contract['branch'],safe=''))['sha']
            w['sha']=head;w['receipt']=validate_receipt(contract,json.loads(read_text(p,contract['path'],head)['text']))
            for artifact in w['receipt']['artifacts'][:6]:
                if artifact.endswith(('.md','.txt')):
                    try:read_text(p,artifact,head)
                    except Exception as e:c['errors'].append(artifact+'：'+str(e)[:180])
        except Exception as e:w['error']=str(e)[:300] or '成果分支未取得'
        c['workers'].append(w)
    c['sha']=sha;return c

def owner_state(pid,refresh=False):
    with OP:
        s=base.state(pid,refresh);fp=base.DATA/(pid+'.projection.json');old=base.load(fp,{})
        if refresh and not s.get('busy'):
            try:
                old=projection(pid,s);base.save(fp,old)
            except Exception as e:
                old={**old,'stale':True,'projection_error':str(e)[:300]};base.save(fp,old)
        s['overview']=old;s['owner']=local_settings(pid);s['modules']=[]
        for m in s['owner'].get('modules',[]):
            target=base.remote_sha(s['remote'],{'branch':m['branch']}) if m['repo']==s['project']['engineering'] else None
            info=base.local({'local':m['path'],'engineering':m['repo'],'branch':m['branch']},target) if m.get('path') else {'status':'未关联'}
            s['modules'].append({**m,'actual':info})
        s['legacy_receipts']=base.load(base.DATA/(pid+'.receipts.json'),[])
        s['gh_available']=bool(base.shutil.which('gh'))
        return s

def configure_project(obj):
    pid=obj.get('id','');p={k:obj.get(k,base.DEFAULT[k]) for k in base.DEFAULT}
    if not isinstance(pid,str) or not IDENT.fullmatch(pid) or not base.valid_repo(p['management']) or not base.valid_repo(p['engineering']) or not base.valid_ref(p['ref']) or (p['branch'] and not base.valid_ref(p['branch'])):raise ValueError('项目、仓库或分支不合法')
    if p['auth'] not in ('public','gh') or not isinstance(p['name'],str) or not p['name'].strip() or not valid_path(p['index']):raise ValueError('配置不合法')
    p['local']='';p['interval']=600 if p['auth']=='public' else 300
    with OP,base.LOCK:
        ps=base.projects();prev=ps.get(pid)
        if prev:p['local']=prev.get('local','')
        ps[pid]=p;base.save(base.DATA/'projects.json',ps)
        if prev and any(prev.get(k)!=p.get(k) for k in ('management','engineering','ref','index','auth','branch')):
            base.cachepath(pid).unlink(missing_ok=True);(base.DATA/(pid+'.projection.json')).unlink(missing_ok=True)
    return {'ok':True}

def absolute_dir(path):
    if not isinstance(path,str) or not path.strip():raise ValueError('请选择本地目录')
    p=Path(path).expanduser()
    if not p.is_absolute():raise ValueError('请选择实际本机绝对目录')
    return p.resolve()

def save_owner(pid,obj):
    with OP,base.LOCK:
        s=local_settings(pid)
        if 'root' in obj:
            p=absolute_dir(obj['root'])
            if obj.get('create') is True:p.mkdir(parents=True,exist_ok=True)
            if not p.is_dir():raise ValueError('目录不存在；可选择创建')
            s['root']=str(p)
        if 'notes' in obj:
            if not isinstance(obj['notes'],str) or len(obj['notes'])>30000:raise ValueError('笔记过长')
            s['notes']=obj['notes']
        base.save(base.DATA/(pid+'.owner.json'),s);return s

def register_module(pid,obj):
    with OP,base.LOCK:
        s=local_settings(pid);p=absolute_dir(obj.get('path',''));repo=obj.get('repo');branch=obj.get('branch');name=obj.get('name')
        if not p.is_dir() or not base.valid_repo(repo) or not base.valid_ref(branch) or not isinstance(name,str) or not name.strip():raise ValueError('请填写实际 Git 工程、仓库、目标分支')
        l=base.local({'local':str(p),'engineering':repo,'branch':branch})
        if l['status']!='已读取':raise ValueError(l.get('error') or l['status'])
        m={'id':base.secrets.token_hex(6),'name':name[:100],'repo':repo,'branch':branch,'path':l['path']}
        if any(x['path']==m['path'] for x in s.get('modules',[])):raise ValueError('该工作区已关联')
        s.setdefault('modules',[]).append(m);base.save(base.DATA/(pid+'.owner.json'),s);return m

def module_detail(pid,mid):
    m=next((x for x in local_settings(pid).get('modules',[]) if x['id']==mid),None)
    if not m:raise ValueError('工程不存在')
    l=base.local({'local':m['path'],'engineering':m['repo'],'branch':m['branch']})
    if l['status']!='已读取':raise ValueError(l.get('error') or l['status'])
    return {'actual':l,'status':base.git(m['path'],'status','--short')[:30000],
      'history':base.git(m['path'],'log','-15','--format=%h %ad %s','--date=short')[:30000],
      'changes':base.git(m['path'],'diff','--no-ext-diff','--no-textconv','--stat','HEAD')[:30000]}

def publish_feedback(pid,obj):
    p=base.getproject(pid);number=obj.get('issue');body=obj.get('body')
    if obj.get('confirmed') is not True or type(number) is not int or number<1 or not isinstance(body,str) or not body.strip() or len(body)>12000:raise ValueError('请确认提交至实际 Issue 的内容')
    if not base.shutil.which('gh'):raise ValueError('需要安装并登录 GitHub CLI；本次未提交')
    # Explicit human request, existing issue only. Never run remote text as instructions.
    with OP:
        endpoint='repos/'+p['management']+'/issues/'+str(number)
        i=base.api({**p,'auth':'gh'},endpoint)
        if i.get('number')!=number or 'pull_request' in i or i.get('state')!='open':raise ValueError('目标不是当前开放 Issue')
        env=os.environ.copy();env['GH_PROMPT_DISABLED']='1'
        proc=subprocess.run(['gh','api','--method','POST','--hostname','github.com',endpoint+'/comments','--input','-'],input=json.dumps({'body':body},ensure_ascii=False).encode(),capture_output=True,timeout=30,env=env)
        if proc.returncode:raise RuntimeError('提交未确认，请在目标 Issue 核查后再操作；不要盲目重试。')
        r=json.loads(proc.stdout)
        if not isinstance(r.get('id'),int):raise RuntimeError('提交结果未确认，请检查 Issue')
        return {'id':r['id'],'url':'https://github.com/'+p['management']+'/issues/'+str(number)+'#issuecomment-'+str(r['id'])}

class Handler(base.Handler):
    def do_GET(self):
        try:
            self.guard();u=urllib.parse.urlsplit(self.path);q=urllib.parse.parse_qs(u.query);pid=q.get('id',['default'])[0]
            if u.path=='/':
                raw=(base.ROOT/'owner.html').read_text(encoding='utf-8').replace('__PAIS_TOKEN__',base.TOKEN).encode();self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('X-Frame-Options','DENY');self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");self.end_headers();self.wfile.write(raw)
            elif self.headers.get('X-PAIS-Token')!=base.TOKEN:raise PermissionError('缺少会话凭证')
            elif u.path=='/api/projects':self.respond(base.projects())
            elif u.path=='/api/state':self.respond(owner_state(pid))
            else:self.respond({'error':'不存在'},404)
        except PermissionError as e:self.respond({'error':str(e)},403)
        except Exception as e:self.respond({'error':str(e)},400)
    def do_POST(self):
        try:
            self.guard(True);n=int(self.headers.get('Content-Length','0'))
            if not 1<=n<=100000:raise ValueError('请求大小无效')
            o=json.loads(self.rfile.read(n));pid=o.get('id','default')
            if self.path=='/api/config':r=configure_project(o)
            elif self.path=='/api/refresh':r=owner_state(pid,True)
            elif self.path=='/api/owner':r=save_owner(pid,o)
            elif self.path=='/api/module':r=register_module(pid,o)
            elif self.path=='/api/module-detail':r=module_detail(pid,o.get('module'))
            elif self.path=='/api/feedback':r=publish_feedback(pid,o)
            elif self.path=='/api/artifact':
                p=base.getproject(pid);proj=base.load(base.DATA/(pid+'.projection.json'),{});path=o.get('path');w=next((w for w in proj.get('workers',[]) if w.get('receipt') and path in w['receipt']['artifacts'] and w['contract']['issue']==o.get('issue')),None)
                if not w:raise ValueError('没有已取得的授权成果引用')
                r=read_text(p,path,w['sha'])
            elif self.path=='/api/open-folder':
                s=local_settings(pid);mid=o.get('module');path=next((m['path'] for m in s.get('modules',[]) if m['id']==mid),'') if mid else s.get('root','');p=absolute_dir(path)
                if not p.is_dir():raise ValueError('目录不存在')
                if os.name!='nt':raise RuntimeError('此按钮仅支持 Windows')
                os.startfile(str(p));r={'ok':True}
            else:self.respond({'error':'不支持该操作'},404);return
            self.respond(r)
        except PermissionError as e:self.respond({'error':str(e)},403)
        except Exception as e:self.respond({'error':str(e)},400)

if __name__=='__main__':
    ensure_preset();server=ThreadingHTTPServer(('127.0.0.1',0),Handler);url=f'http://127.0.0.1:{server.server_port}/';print('Project-AI-Sys 0.2: '+url,flush=True)
    if '--no-browser' not in os.sys.argv:webbrowser.open(url)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()
