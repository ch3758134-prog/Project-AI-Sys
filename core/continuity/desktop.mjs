// One projection for both local clones and pinned remote data. No HTML or commands from a project.
import {spawnSync} from 'node:child_process';
import {executable} from '../workflow/git.mjs';
import {dirty} from './progress.mjs';
import {preview,observe} from './preview.mjs';
import {locations,resolveSource,objects} from './intake.mjs';
import {context,check,safePath} from './repository.mjs';
import {fullSha} from '../workflow/state.mjs';

const branchOK=s=>typeof s==='string' && s.length<=200 && s.split('/').every(x=>/^[\w-][\w.-]*$/.test(x)&&!x.includes('..')&&!x.endsWith('.')&&!x.endsWith('.lock'));
export function target({repo,branch,login}){
  check(typeof repo==='string'&&/^[\w-][\w.-]{0,99}\/[\w-][\w.-]{0,99}$/.test(repo)&&branchOK(branch)
    &&typeof login==='string'&&(!login||/^[a-z0-9][a-z0-9-]{0,38}$/i.test(login)),'invalid-target');
  return {repo,branch,login};
}
const clean=(s,n=180)=>String(s??'').replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,n);
const entryPattern=/^(?:AGENTS|README|WORK|(?:project|docs)\/(?:INDEX|STATUS)|docs\/(?:project-management\/|scenarios\/)?[\w-]*(?:contract|scenario|iteration|backend|verification|status|ui-|design)[\w-]*)\.md$/i;
function entries(paths){
  return paths.filter(p=>safePath(p)&&entryPattern.test(p)).sort((a,b)=>Number(b==='AGENTS.md')-Number(a==='AGENTS.md')||a.localeCompare(b)).slice(0,32);
}
function summarize(bytes){
  if(!bytes||bytes.length>524288)return '';
  return clean(new TextDecoder().decode(bytes).replace(/[#*\x60]/g,'').replace(/\s+/g,' '),520);
}
function project(x,files,docs,jobs=[],history){
  const source=resolveSource(Object.fromEntries(Object.entries(files).filter(([,v])=>v!==null)),{repo:x.repo,ref:x.ref});
  const items=source.s?.works??[];
  const recent=[...items].reverse();
  const last=recent.find(w=>w.state==='accepted'&&source.valid(w.id)&&fullSha(w.submission?.version)&&
    w.submission.reference==='https://github.com/'+x.repo+'/commit/'+w.submission.version);
  const current=recent.filter(w=>['active','assigned','submitted','blocked','paused'].includes(w.state));
  const rows=[...current,...recent.filter(w=>!current.includes(w))].map(w=>({
    title:clean(w.title),id:clean(w.id),state:w.state,expected:clean(w.expected),
    candidate:fullSha(w.submission?.version)?w.submission.version:null,
    valid:w.state==='accepted'?source.valid(w.id):null
  }));
  let accepted=null;
  if(last){
    const id=last.id;
    const submit=source.j.entries.findLast(e=>e.command.id===id&&e.command.action==='submit');
    const review=source.j.entries.find(e=>e.id===last.acceptance);
    accepted={id,title:clean(last.title),event:last.acceptance,candidate:last.submission.version,
      scope:clean(review?.command.note,420),contractAt:history?.(id),submittedAt:history?.(submit?.id),acceptedAt:history?.(last.acceptance)};
  }
  return {repo:x.repo,branch:x.ref.slice(11),oid:x.oid,observedAt:x.observedAt,online:x.online,
    comparison:x.comparison,changes:x.changes,cachedOrigin:x.cachedOrigin,next:x.next,management:x.management,
    docs,rows,accepted,jobs,readOnly:true,writeAuthorized:false,formalSyncAuthorized:false};
}

// The R4 reader deliberately ignores global/system settings. Git for Windows often
// checks out CRLF under a system setting. Only apply the one validated value to
// this display count, never a filter, hook, general config or authorization path.
function displayChanges(c,x){
  const setting=spawnSync(executable('git'),['config','--no-includes','--get','core.autocrlf'],{
    cwd:c.root,env:{...c.clean,GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0'},
    encoding:'utf8',timeout:4000,windowsHide:true,maxBuffer:512
  });
  if(setting.status===1)return;
  const mode=setting.stdout?.trim().toLowerCase();
  if(setting.status!==0||!['true','input','false'].includes(mode)){
    x.lineEndings='unknown';return;
  }
  const changes=dirty({run:args=>c.run(['-c','core.autocrlf='+mode,...args])});
  x.lineEndings=mode;
  x.changes=changes;
}
export function inspectLocal(root){
  const x=preview(root);
  if(!x.management)return {limited:x.reason||x.local||x.next,readOnly:true,writeAuthorized:false};
  const c=context(root),files=objects(c,x.oid);
  const names=entries(c.g('ls-tree','-r','--name-only',x.oid,'--','AGENTS.md','WORK.md','README.md','docs','project').split('\n'));
  const docs=names.map(name=>({name,text:''}));
  const intro=docs.find(d=>d.name==='AGENTS.md')??docs[0];
  if(intro){
    const key=x.oid+':'+intro.name;
    if(Number(c.g('cat-file','-s',key))<=524288)intro.text=summarize(c.run(['cat-file','blob',key],{bytes:true}));
  }
  function first(id){
    if(!id||!/^[-\w.]+$/.test(id))return null;
    // Locate an event on this lineage. Never label today's HEAD as the accepted candidate.
    try{
      const value=c.g('log','--no-ext-diff','--no-textconv','--format=%H','--first-parent','-S"id": "'+id+'"',x.oid,'--',...x.management.paths);
      const first=value.split(/\r?\n/).at(-1);
      if(!fullSha(first))return null;
      const past=resolveSource(objects(c,first),{repo:x.repo,ref:x.ref});
      return past.j?.entries.some(e=>e.id===id)?first:null;
    }catch{return null;}
  }
  const result=project(x,files,docs,[],first);
  displayChanges(c,result);
  check(c.head()===x.oid&&c.g('symbolic-ref','HEAD')===x.ref,'changed');
  return result;
}

export function jobsFor(runs,repo,branch,oid){
  const ids=new Map();
  for(const r of runs){
    if(r.repository?.full_name!==repo||r.head_branch!==branch||!fullSha(r.head_sha)||
       !Number.isSafeInteger(r.workflow_id)||!Number.isSafeInteger(r.id)||!Number.isSafeInteger(r.run_attempt))continue;
    const exact=r.head_sha===oid;
    const key=r.workflow_id+'-'+exact;
    const old=ids.get(key);
    if(!old||old.run<r.id||(old.run===r.id&&old.attempt<r.run_attempt))
      ids.set(key,{exact,oid:r.head_sha,run:r.id,attempt:r.run_attempt,name:clean(r.name),state:clean(r.status==='completed'?r.conclusion||'unknown':r.status)});
  }
  return [...ids.values()].sort((a,b)=>Number(b.exact)-Number(a.exact)||b.run-a.run).slice(0,12);
}

// read is scoped to one GitHub GET client. Tests may supply an offline recording.
export async function inspectRemote(input,read){
  const {repo,branch,login}=target(input),base='/repos/'+repo,ref='refs/heads/'+branch;
  if(login){
    const user=await read('/user');
    check(user.login===login&&Number.isSafeInteger(user.id),'wrong-account');
  }
  const info=await read(base);
  check(info.full_name===repo&&Number.isSafeInteger(info.id),'wrong-repository');
  async function tip(){
    const result=await read(base+'/git/ref/heads/'+branch);
    check(result.ref===ref&&result.object?.type==='commit'&&fullSha(result.object.sha),'wrong-ref');
    return result.object.sha;
  }
  const oid=await tip();
  const tree=await read(base+'/git/trees/'+oid+'?recursive=1');
  check(tree.truncated===false&&Array.isArray(tree.tree),'tree-incomplete');
  const all=new Map(tree.tree.map(e=>[e.path,e]));
  async function blob(name,max){
    const item=all.get(name);
    if(!item)return null;
    check(item.type==='blob'&&/^100(644|755)$/.test(item.mode)&&fullSha(item.sha)&&item.size<=max,'unsupported-object');
    const response=await read(base+'/git/blobs/'+item.sha);
    check(response.sha===item.sha&&response.encoding==='base64','wrong-blob');
    const bytes=Buffer.from(response.content,'base64');
    check(bytes.length===item.size,'size-mismatch');
    return bytes;
  }
  const files={};
  for(const name of locations)files[name]=await blob(name,2097152);
  const docs=entries([...all.keys()].filter(k=>all.get(k).type==='blob'&&/^100(644|755)$/.test(all.get(k).mode))).map(name=>({name,text:''}));
  if(docs.length&&all.get(docs[0].name).size<=524288)docs[0].text=summarize(await blob(docs[0].name,524288));
  let jobs=null;
  try{
    const data=await read(base+'/actions/runs?branch='+encodeURIComponent(branch)+'&per_page=20');
    if(Array.isArray(data.workflow_runs))jobs=jobsFor(data.workflow_runs,repo,branch,oid);
  }catch{/* Actions permissions are independent of contents. */}
  check(await tip()===oid&&(await read(base)).id===info.id,'changed');
  const x=observe({repo,ref,oid,files,entries:docs.map(d=>d.name),online:true});
  return {...project(x,files,docs,jobs),repoId:info.id,login:login||null};
}
