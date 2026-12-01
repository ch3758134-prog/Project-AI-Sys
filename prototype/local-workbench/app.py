"""Local-first Project-AI-Sys pilot. Python 3.10+, standard library only."""
import base64, hashlib, json, os, re, secrets, shutil, subprocess, threading, time, urllib.request, urllib.error, urllib.parse, webbrowser
from pathlib import Path
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from datetime import datetime, timezone
ROOT=Path(__file__).resolve().parent
DATA=Path(os.getenv('PAIS_DATA', str(Path.home()/'.project-ai-sys'))).resolve()
DATA.mkdir(parents=True,exist_ok=True)
DEFAULT={'name':'Project-AI-Sys','management':'ch3758134-prog/Project-AI-Sys','ref':'work/1-controlled-orchestration','engineering':'ch3758134-prog/Project-AI-Sys','branch':'work/1-controlled-orchestration','local':'','index':'project/INDEX.md','auth':'public','interval':600}
LOCK=threading.RLock(); TOKEN=secrets.token_urlsafe(32); BUSY=threading.Lock()
def now(): return datetime.now(timezone.utc).isoformat(timespec='seconds')
def load(path,default):
    try: return json.loads(path.read_text(encoding='utf-8'))
    except (OSError,ValueError): return default
def save(path,obj):
    tmp=path.with_name(path.name+'.tmp'); tmp.write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf-8'); os.replace(tmp,path)
def projects(): return load(DATA/'projects.json',{'default':DEFAULT.copy()})
def valid_repo(s): return isinstance(s,str) and bool(re.fullmatch(r'[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+',s)) and all(x not in ('.','..') for x in s.split('/'))
def valid_ref(s): return isinstance(s,str) and len(s)<200 and bool(re.fullmatch(r'[A-Za-z0-9_./-]+',s)) and not any(x in s for x in ('..','//','@{')) and not s.startswith(('-','/')) and not s.endswith(('/','.'))
def getproject(pid):
    if not isinstance(pid,str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,64}',pid): raise ValueError('项目 ID 无效')
    p=projects().get(pid)
    if p is None: raise ValueError('项目不存在')
    return p
def run(args,cwd=None,timeout=30):
    env=os.environ.copy(); env.update(GIT_OPTIONAL_LOCKS='0',GIT_TERMINAL_PROMPT='0')
    r=subprocess.run(args,cwd=cwd,env=env,capture_output=True,timeout=timeout,encoding='utf-8',errors='replace')
    if r.returncode: raise RuntimeError(re.sub(r'(?i)(https?://)[^\s/@]+@',r'\1[redacted]@',(r.stderr or r.stdout or '操作失败')[-1600:]))
    return r.stdout.strip()
def git(path,*args): return run(['git','-c','core.fsmonitor=false','-c','core.untrackedCache=false','-C',str(path),*args])
def repo_matches(url,repo):
    normalized=re.sub(r'^(?:https://github\.com/|git@github\.com:|ssh://git@github\.com/)','',url,flags=re.I)
    return normalized.removesuffix('.git').rstrip('/').lower()==repo.lower()
def local(p,remote=None):
    if not p.get('local'): return {'status':'未登记','at':now()}
    try:
        path=Path(p['local']).expanduser().resolve(); top=git(path,'rev-parse','--show-toplevel'); head=git(path,'rev-parse','HEAD'); origin=git(path,'remote','get-url','origin')
        if not repo_matches(origin,p['engineering']): return {'status':'仓库不匹配','at':now(),'path':str(path),'head':head}
        branch=git(path,'rev-parse','--abbrev-ref','HEAD'); dirty=bool(git(path,'status','--porcelain=v1','--untracked-files=normal')); tracking=None
        try: tracking=git(path,'rev-parse','--verify','refs/remotes/origin/'+p['branch'])
        except RuntimeError: pass
        relation='远程版本未知'; counts=None
        if remote and re.fullmatch(r'[0-9a-fA-F]{40}|[0-9a-fA-F]{64}',remote):
            relation='版本一致' if head==remote else 'SHA 不同，关系未知'
            if head!=remote:
                try:
                    git(path,'cat-file','-e',remote+'^{commit}')
                    if git(path,'rev-parse','--is-shallow-repository')=='false':
                        counts=list(map(int,git(path,'rev-list','--left-right','--count',head+'...'+remote).split())); relation='分叉' if all(counts) else ('本地领先' if counts[0] else '本地落后')
                except (RuntimeError,ValueError): pass
        return {'status':'已读取','at':now(),'path':top,'head':head,'branch':branch,'dirty':dirty,'tracking':tracking,'relation':relation,'counts':counts}
    except (OSError,RuntimeError,subprocess.TimeoutExpired) as e: return {'status':'读取失败','at':now(),'error':str(e)}
def api(p,endpoint):
    if p['auth']=='gh':
        if not shutil.which('gh'): raise RuntimeError('未找到 GitHub CLI；请安装 gh 并在终端 gh auth login，或切换公开只读')
        # GET explicitly; auth handled by gh, never exposed to browser.
        return json.loads(run(['gh','api','--method','GET','--hostname','github.com',endpoint],timeout=25))
    request=urllib.request.Request('https://api.github.com/'+endpoint,headers={'Accept':'application/vnd.github+json','User-Agent':'Project-AI-Sys-local/0.1'})
    with urllib.request.urlopen(request,timeout=12) as resp: return json.load(resp)
def pages(p,endpoint):
    out=[]
    for n in range(1,11):
        x=api(p,endpoint+('&' if '?' in endpoint else '?')+'per_page=100&page='+str(n))
        if not isinstance(x,list): raise RuntimeError('GitHub 返回格式异常')
        out+=x
        if len(x)<100: return out
    raise RuntimeError('超出分页上限，不返回不完整结果')
def cachepath(pid): return DATA/(pid+'.cache.json')
def remote_sha(s,p):
    if s.get('branches',{}).get('error'): return None
    for x in s.get('branches',{}).get('value',[]) or []:
        if x['name']==p['branch']: return x['commit']['sha']
    return None
def state(pid,refresh=False):
    p=getproject(pid); c=load(cachepath(pid),{}); errors=[]
    if refresh:
        if not BUSY.acquire(blocking=False): return {'project':p,'remote':c,'local':local(p,remote_sha(c,p)),'busy':True}
        try:
            m='repos/'+p['management']; e='repos/'+p['engineering']; ref=urllib.parse.quote(p['ref'],safe='')
            jobs={'issues':lambda:[x for x in pages(p,m+'/issues?state=all') if 'pull_request' not in x], 'prs':lambda:pages(p,e+'/pulls?state=all'), 'branches':lambda:pages(p,e+'/branches'), 'knowledge':lambda:api(p,m+'/contents/'+urllib.parse.quote(p.get('index','project/INDEX.md'),safe='/')+'?ref='+ref), 'management_sha':lambda:api(p,m+'/commits/'+ref)['sha']}
            # Pin knowledge to the exact resolved management revision when possible.
            jobs={'management_sha':jobs['management_sha'], 'issues':jobs['issues'],'prs':jobs['prs'],'branches':jobs['branches'], 'knowledge':lambda:api(p,m+'/contents/'+urllib.parse.quote(p.get('index','project/INDEX.md'),safe='/')+'?ref='+urllib.parse.quote(c['management_sha']['value'],safe='')) if c.get('management_sha',{}).get('value') and not c['management_sha'].get('error') else (_ for _ in ()).throw(RuntimeError('管理基线未确认'))}
            throttled=False
            for k,fn in jobs.items():
                if throttled:
                    c[k]={**c.get(k,{'value':None,'at':None}),'error':'限流后本次未查询'}; errors.append(k); continue
                try:
                    c[k]={'value':fn(),'at':now(),'error':None}
                    if k=='knowledge': c[k]['source_sha']=c['management_sha']['value']
                except Exception as ex:
                    c[k]={**c.get(k,{'value':None,'at':None}),'error':str(ex)[:500]}; errors.append(k)
                    if isinstance(ex,urllib.error.HTTPError) and ex.code in (403,429): throttled=True
            c['attempt']=now(); c['errors']=errors
            with LOCK: save(cachepath(pid),c)
        finally: BUSY.release()
    return {'project':p,'remote':c,'local':local(p,remote_sha(c,p)),'busy':False}
def configure(obj):
    pid=obj.get('id',''); p={k:obj.get(k,DEFAULT[k]) for k in DEFAULT}
    if not re.fullmatch(r'[A-Za-z0-9_-]{1,64}',pid) or not valid_repo(p['management']) or not valid_repo(p['engineering']) or not valid_ref(p['ref']) or not valid_ref(p['branch']): raise ValueError('项目 ID、仓库或分支格式错误')
    if p['auth'] not in ('public','gh') or not isinstance(p['name'],str) or not p['name'].strip() or not isinstance(p['local'],str): raise ValueError('项目配置无效')
    if not isinstance(p['index'],str) or not p['index'] or p['index'].startswith('/') or any(x in ('.','..','') for x in p['index'].split('/')): raise ValueError('知识索引路径无效')
    p['interval']=max(300 if p['auth']=='gh' else 600,min(3600,int(p['interval'])))
    with LOCK:
        if BUSY.locked(): raise RuntimeError('正在同步，请稍后保存')
        allp=projects(); old=allp.get(pid); allp[pid]=p; save(DATA/'projects.json',allp)
        if old and any(old.get(k)!=p.get(k) for k in ('management','ref','engineering','branch','auth','index')): cachepath(pid).unlink(missing_ok=True)
    return {'ok':True}
def document(pid,obj):
    p=getproject(pid); path=obj.get('path',''); c=load(cachepath(pid),{}); sha=c.get('knowledge',{}).get('source_sha') or c.get('management_sha',{}).get('value')
    if not isinstance(path,str) or not re.fullmatch(r'[A-Za-z0-9_./-]{1,300}',path) or any(x in ('','.','..') for x in path.split('/')) or not path.lower().endswith(('.md','.txt')): raise ValueError('仅允许有效的仓库内 Markdown / 文本路径')
    if not isinstance(sha,str) or not re.fullmatch(r'[a-fA-F0-9]{40}|[a-fA-F0-9]{64}',sha): raise ValueError('请先获取有效的知识基线')
    key=hashlib.sha256((p['management']+'\n'+sha+'\n'+path).encode()).hexdigest(); fp=DATA/('doc-'+key+'.json'); old=load(fp,None)
    if old: return old
    if not BUSY.acquire(blocking=False): raise RuntimeError('正在同步，请稍后打开文档')
    try:
        r=api(p,'repos/'+p['management']+'/contents/'+urllib.parse.quote(path,safe='/')+'?ref='+sha)
        if r.get('encoding')!='base64' or r.get('size',0)>1000000: raise ValueError('仅支持 1 MB 以内的文本文件')
        content=base64.b64decode(r['content']);
        if len(content)>1000000: raise ValueError('文档过大')
        result={'repo':p['management'],'path':path,'sha':sha,'at':now(),'text':content.decode('utf-8',errors='replace')}; save(fp,result); return result
    finally: BUSY.release()
def receipt(pid,obj):
    p=getproject(pid); l=local(p); result=obj.get('result'); note=obj.get('note',''); artifact=obj.get('artifact','')
    if result not in ('通过','失败','未完成') or not isinstance(note,str) or not note.strip() or len(note)>12000 or not isinstance(artifact,str): raise ValueError('请填写真实测试结果与观察')
    if l['status']!='已读取': raise ValueError('需先登记并验证本地工程')
    # Source HEAD is observed now; it is not proof of the binary that was tested.
    issue=obj.get('issue','');
    if issue and (not isinstance(issue,str) or not re.fullmatch(r'[1-9][0-9]{0,8}',issue)): raise ValueError('关联 Issue 编号无效')
    rec={'issue':issue,'management':p['management'],'id':secrets.token_hex(8),'at':now(),'project':p['name'],'repo':p['engineering'],'observed_head':l['head'],'dirty':l['dirty'],'reported_artifact':artifact[:500],'result':result,'note':note,'provenance':'人工报告；当前源码 HEAD 不证明实际运行产物'}
    with LOCK:
        fp=DATA/(pid+'.receipts.json'); arr=load(fp,[]); arr.insert(0,rec); save(fp,arr)
    return rec
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def respond(self,obj,status=200):
        raw=json.dumps(obj,ensure_ascii=False).encode(); self.send_response(status); self.send_header('Content-Type','application/json; charset=utf-8'); self.send_header('Cache-Control','no-store'); self.send_header('X-Content-Type-Options','nosniff'); self.end_headers(); self.wfile.write(raw)
    def guard(self,post=False):
        host=f'127.0.0.1:{self.server.server_port}'
        if self.headers.get('Host')!=host: raise PermissionError('Host 不合法')
        if post and (self.headers.get('Origin')!='http://'+host or self.headers.get('X-PAIS-Token')!=TOKEN): raise PermissionError('操作来源不合法')
    def do_GET(self):
        try:
            self.guard(); u=urllib.parse.urlsplit(self.path); q=urllib.parse.parse_qs(u.query); pid=q.get('id',['default'])[0]
            if u.path=='/':
                raw=(ROOT/'index.html').read_text(encoding='utf-8').replace('__PAIS_TOKEN__',TOKEN).encode(); self.send_response(200); self.send_header('Content-Type','text/html; charset=utf-8'); self.send_header('Cache-Control','no-store'); self.send_header('X-Frame-Options','DENY'); self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"); self.end_headers(); self.wfile.write(raw)
            elif self.headers.get('X-PAIS-Token')!=TOKEN: raise PermissionError('缺少会话凭证')
            elif u.path=='/api/projects': self.respond(projects())
            elif u.path=='/api/state': self.respond(state(pid))
            elif u.path=='/api/receipts': getproject(pid); self.respond(load(DATA/(pid+'.receipts.json'),[]))
            else: self.respond({'error':'不存在'},404)
        except PermissionError as e: self.respond({'error':str(e)},403)
        except Exception as e: self.respond({'error':str(e)},400)
    def do_POST(self):
        try:
            self.guard(True); n=int(self.headers.get('Content-Length','0'))
            if n<1 or n>100000: raise ValueError('请求大小不合法')
            obj=json.loads(self.rfile.read(n)); pid=obj.get('id','default')
            if self.path=='/api/config': self.respond(configure(obj))
            elif self.path=='/api/refresh': self.respond(state(pid,True))
            elif self.path=='/api/receipt': self.respond(receipt(pid,obj))
            elif self.path=='/api/doc': self.respond(document(pid,obj))
            else: self.respond({'error':'不支持该操作'},404)
        except PermissionError as e: self.respond({'error':str(e)},403)
        except Exception as e: self.respond({'error':str(e)},400)
if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler); url=f'http://127.0.0.1:{server.server_port}/'; print('本地工作台: '+url,flush=True)
    if '--no-browser' not in os.sys.argv: webbrowser.open(url)
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()
