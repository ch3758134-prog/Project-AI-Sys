// D3 returns observations only. There is deliberately no plan ID, receipt or send operation.
import path from 'node:path';
import {context,check,split0,safePath,state,verifyIdentity} from './repository.mjs';
import {strictJson,fullSha,exists} from '../workflow/state.mjs';
import {sourceAt} from './intake.mjs';
import {inspectContent} from './save.mjs';
import {checkAssignment,dirty,local} from './progress.mjs';
import {inspectLocal,target,workspaceKey} from './desktop.mjs';

export const protectedPath=n=>/(^|\/)(PROJECT_MANAGEMENT\.json|PROJECT_VIEW\.json|AGENTS\.md|\.github|\.gitmodules|\.gitattributes)(\/|$)|^project\/(design|verification)\//i.test(n);
const matches=(scope,n)=>scope.some(p=>p.endsWith('/')?n.startsWith(p):p===n);
const content=(name,bytes)=>inspectContent({paths:[name]},name,bytes);

function contract(c,v,old,work,warn){
  const repo=v.repo,ref='refs/heads/'+v.branch;
  const m=sourceAt(c,{repo,ref,work},old);
  if(!m.eligible){warn('no-authority');return;}
  try{
    const spec=strictJson(m.w.requirements.split('PAIS_DESIGN_CONTRACT_V1:')[1]);
    const paths=spec.allowedPaths.map(p=>p.endsWith('/**')?p.slice(0,-2):p);
    check(paths.length&&paths.every(p=>safePath(p.replace(/\/$/,''))),'unapproved-design');
    const start=m.j.entries.findLast(e=>e.command.id===work&&(e.command.action==='start'||
      (e.command.kind==='assign'&&e.command.start)));
    const deadline=Date.parse(start.at)+spec.budget.totalMinutes*60000;
    if(deadline<=Date.now())warn('expired');
    checkAssignment(c,{work,repo,ref,paths,until:new Date(deadline).toISOString()},old);
    return paths;
  }catch{warn('design-check');}
}

export function scan(c,base,head,scope,out,warn,protectedName=protectedPath){
  const commits=c.g('rev-list','--reverse','--parents','--max-count=33',base+'..'+head).split('\n');
  check(commits.length<=32,'too-many-commits');
  let parent=base;
  const files=new Set();
  for(const row of commits){
    const [oid,before,...extra]=row.split(' ');
    check(!extra.length&&before===parent,'nonlinear');
    const diff=split0(c.run(['diff-tree','-r','--no-commit-id','--no-renames','--no-ext-diff','--no-textconv',
      '--raw','--no-abbrev','-z',parent,oid,'--']));
    check(diff.length<=400&&diff.length%2===0,'too-many-files');
    if(!diff.length)warn('empty-commit',oid);
    try{content('message',c.run(['show','--no-show-signature','-s','--format=%B',oid],{bytes:true}));}
    catch{warn('message',oid);}
    for(let i=0;i<diff.length;i+=2){
      const name=diff[i+1],[from,to,,blob,op]=diff[i].split(' ');
      if(!safePath(name)){warn('unsafe-path',oid);continue;}
      files.add(name);
      if(protectedName(name))warn('protected',oid,name);
      if(scope&&!matches(scope,name))warn('outside',oid,name);
      if(!/^:(100644|100755|000000)$/.test(from)||!/^(100644|100755|000000)$/.test(to)||
        !['A','M','D'].includes(op)||!fullSha(blob)){warn('mode',oid,name);continue;}
      try{
        if(op!=='D'&&Number(c.g('cat-file','-s',blob))>2097152){warn('binary-or-size',oid,name);continue;}
        content(name,op==='D'?null:c.run(['cat-file','blob',blob],{bytes:true}));
      }catch(e){
        if(e.reason!=='blocked-path'||!protectedPath(name))warn(e.reason||'unreadable',oid,name);
      }
    }
    if(c.run(['diff','--check','--no-ext-diff','--no-textconv',parent,oid,'--'],{optional:true}).status!==0)
      warn('whitespace',oid);
    out.checked++;
    parent=oid;
  }
  check(parent===head,'incomplete');
  out.totalFiles=files.size;
  out.paths=[...files].slice(0,50);
  out.complete=true;
}

function constraints(c){
  if(!exists(c.dir))return null;
  const profile=state(c);
  return {profile,halt:local(c,'halt'),intent:local(c,'intent')};
}
async function remoteRef(v,login,read,profile){
  if(profile?.account)check(profile.account.login===login,'wrong-account');
  const {repo,branch}=target({repo:v.repo,branch:v.branch,login});
  const base='/repos/'+repo;
  const user=login?await read('/user'):null;
  check(!login||(user?.login===login&&Number.isSafeInteger(user.id)),'wrong-account');
  const info=await read(base);
  check(info.full_name===repo&&Number.isSafeInteger(info.id),'wrong-repository');
  if(profile?.account)verifyIdentity(profile,user,info,false);
  const r=await read(base+'/git/ref/heads/'+branch);
  check(r.ref==='refs/heads/'+branch&&r.object?.type==='commit'&&fullSha(r.object.sha),'wrong-ref');
  return {oid:r.object.sha,repoId:info.id,userId:user?.id??null};
}

export async function preflight(root,{work,login='',read,checkpoint,expected}={}){
  check(work===undefined||typeof work==='string'&&/^[-\w.]{1,160}$/.test(work),'invalid-work');
  const v=inspectLocal(root,checkpoint);
  check(!v.limited&&v.workspaceKey&&(!expected||v.workspaceKey===expected),'changed');
  const c=context(root),head=v.oid;
  const out={head,work:work||null,observedAt:v.observedAt,source:read?'github':'cache',base:null,
    relation:'unknown',issues:[],issueCount:0,checked:0,paths:[],complete:false,scopeChecked:false,
    writeAuthorized:false,formalSyncAuthorized:false};
  const warn=(code,oid,name)=>{
    out.issueCount++;
    if(out.issues.length<60)out.issues.push({code,oid,name});
  };
  const guard=constraints(c);
  if(guard?.intent&&!guard.intent.closed)warn('reconcile');
  if(guard?.halt)warn('stopped');
  if(guard&&guard.profile.work!==work)warn('different-work');
  if(v.changes.conflict||['MERGE_HEAD','CHERRY_PICK_HEAD','REVERT_HEAD','rebase-merge','rebase-apply']
    .some(f=>exists(path.join(c.dot,f))))warn('unresolved');
  if(v.lineEndings==='unknown')warn('line-endings');
  if(v.sinceMark===null)warn('history-changed');
  if(checkpoint?.paused)warn('paused');
  if(c.g('remote','get-url','--push','--all','origin')!=='https://github.com/'+v.repo+'.git'||
     c.g('config','--local','--get-all','remote.origin.url')!=='https://github.com/'+v.repo+'.git')warn('origin');
  try{c.checkHooks();if(exists(c.hook))warn('hook');}catch{warn('hook');}
  const statusArgs=['status','--porcelain=v1','-z','--no-renames','--ignored=matching','-uall'];
  const status=()=>c.run(v.lineEndings&&v.lineEndings!=='unknown'?['-c','core.autocrlf='+v.lineEndings,...statusArgs]:statusArgs);
  const initial=status();
  const counts=dirty({run:()=>initial});
  check(Object.keys(counts).every(k=>counts[k]===v.changes[k]),'changed');
  const leftovers=split0(initial).filter(r=>!r.startsWith('!!'));
  out.remaining=leftovers.length;
  if(leftovers.some(r=>protectedPath(r.slice(3))))warn('dirty-policy');
  let observed;
  if(read){
    observed=await remoteRef(v,login,read,guard?.profile);
    out.repoId=observed.repoId;out.userId=observed.userId;
  }
  const base=out.base=read?observed.oid:v.cachedOrigin??null;
  if(!base)warn('no-base');
  else if(c.run(['cat-file','-e',base+'^{commit}'],{optional:true}).status!==0)warn('missing-object');
  else if(base===head){out.relation='equal';out.complete=true;}
  else if(!c.ancestor(base,head)){
    out.relation=c.ancestor(head,base)?'behind':'diverged';warn(out.relation);
  }else{
    out.relation='ahead';
    out.ahead=Number(c.g('rev-list','--count',base+'..'+head));
    try{
      const scope=contract(c,v,base,work,warn);
      out.scopeChecked=!!scope;
      scan(c,base,head,scope,out,warn);
    }catch(e){warn(e.reason||'incomplete');}
  }
  if(read)check(JSON.stringify(await remoteRef(v,login,read,guard?.profile))===JSON.stringify(observed),'changed');
  const current=c.run(['rev-parse','--verify','--quiet','refs/remotes/origin/'+v.branch+'^{commit}'],{optional:true});
  check((current.status===0?current.stdout.toString().trim():undefined)===v.cachedOrigin&&
    JSON.stringify(guard)===JSON.stringify(constraints(c))&&
    c.head()===head&&c.g('symbolic-ref','HEAD')==='refs/heads/'+v.branch&&initial===status()&&
    workspaceKey(c,v.repo,v.branch)===v.workspaceKey,'changed');
  out.finishedAt=new Date().toISOString();
  return {...v,plan:out};
}
