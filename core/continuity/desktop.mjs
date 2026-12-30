// One projection for both local clones and pinned remote data. No HTML or commands from a project.
import {spawnSync} from 'node:child_process';
import {executable} from '../workflow/git.mjs';
import {historicalRun,archived,receiptFile} from './read-history.mjs';
import {dirty} from './progress.mjs';
import {preview,observe} from './preview.mjs';
import {locations,resolveSource,objects} from './intake.mjs';
import {context,check,safePath,split0} from './repository.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {controlHome,registry} from '../../desktop/src/shared/managed-targets.ts';
import {canonical,sha,fullSha,exists,read} from '../workflow/state.mjs';

const branchOK=s=>typeof s==='string' && s.length<=200 && s.split('/').every(x=>/^[\w-][\w.-]*$/.test(x)&&!x.includes('..')&&!x.endsWith('.')&&!x.endsWith('.lock'));
export function target({repo,branch,login}){
  check(typeof repo==='string'&&/^[\w-][\w.-]{0,99}\/[\w-][\w.-]{0,99}$/.test(repo)&&branchOK(branch)
    &&typeof login==='string'&&(!login||/^[a-z0-9][a-z0-9-]{0,38}$/i.test(login)),'invalid-target');
  return {repo,branch,login};
}
const clean=(s,n=180)=>String(s??'').replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,n);
const entryPattern=/^(?:AGENTS|README|WORK|project\/(?:INDEX|STATUS|(?:design|verification)\/[^/]+)|docs\/(?:(?:project-management|scenarios|evidence\/[^/]+)\/)?[^/]+)\.md$/i;
// A small fixed set of document families. Never follow links supplied by a project.
const dailyDoc=/^docs\/(?:evidence\/[\w.-]+\/[\w.-]+|project-management\/current|(?:[\w.-]+\/)?product-design|decisions)\/[^/]+\.md$/i;
const readable=name=>safePath(name)&&(entryPattern.test(name)||dailyDoc.test(name));
function entries(paths){
  const priorities=[/^docs\/project-management\/current\/README\.md$/i,/\/(?:STATUS|SCENARIO_LEDGER)\.md$/i,/^AGENTS\.md$/i,/^docs\/(?:project-management\/|BACKEND\.|UI-ITERATION\.)/i,/\/INDEX\.md$/i,/^README\.md$/i,/\/product-design\//i,dailyDoc];
  const rank=p=>priorities.findIndex(re=>re.test(p))+1||99;
  return paths.filter(readable).sort((a,b)=>rank(a)-rank(b)||a.localeCompare(b));
}
function documentText(bytes){
  check(bytes&&bytes.length<=524288&&!bytes.includes(0),'unsupported-document');
  const body=new TextDecoder('utf-8',{fatal:true}).decode(bytes).replace(/[\x00-\x08\x0b-\x1f\u202a-\u202e\u2066-\u2069]/g,'');
  return body.replace(/\r?\n/g,'\n');
}
// Standard linked worktrees have a two-way registration. Only observe them,
// using the common checkout's existing config checks. Do not issue a key.
function linkedContext(input){
  const root=canonical(path.resolve(input)),marker=canonical(path.join(root,'.git'));
  const line=n=>{
    const s=fs.lstatSync(canonical(n));check(s.isFile()&&s.size<=4096,'marker');
    const value=fs.readFileSync(n,'utf8').trimEnd();
    check(!/[\r\n\0]/.test(value),'marker');return value;
  };
  const link=line(marker);
  check(link.startsWith('gitdir: '),'marker');
  const dot=canonical(path.resolve(root,link.slice(8)));
  const parent=path.dirname(dot),common=path.dirname(parent);
  check(path.basename(parent)==='worktrees'&&path.basename(common)==='.git'&&
    path.resolve(dot,line(path.join(dot,'commondir')))===common&&
    !path.relative(marker,path.resolve(dot,line(path.join(dot,'gitdir')))),'backlink');
  const base=context(path.dirname(common));
  for(const n of ['HEAD','index'])canonical(path.join(dot,n));
  check(!exists(base.dir)&&!['config.worktree','pais-r3','shallow'].some(n=>exists(path.join(dot,n))),'managed-or-custom');
  const run=(args,options)=>base.run(['-C',root,'--git-dir='+dot,'--work-tree='+root,...args],options);
  const g=(...args)=>run(args).trimEnd();
  check(!path.relative(dot,g('rev-parse','--absolute-git-dir')),'worktree');
  return {...base,root,dot,g,run,head:()=>g('rev-parse','--verify','HEAD')};
}
function linkedView(c){
  const url=c.g('config','--local','--get-all','remote.origin.url');
  const repo=/^(?:https:\/\/github\.com\/|git@github\.com:)([\w.-]+\/[\w.-]+?)(?:\.git)?$/i.exec(url)?.[1];
  const ref=c.g('symbolic-ref','HEAD'),oid=c.head();
  check(repo&&ref.startsWith('refs/heads/'),'linked-source');
  const raw=objects(c,oid),files=Object.fromEntries(locations.map(n=>[n,raw[n]??null]));
  return {...observe({repo,ref,oid,files}),changes:dirty(c),comparison:'unknown'};
}
export function localDocument(root,oid,name){
  return documentAt(fs.lstatSync(path.join(root,".git")).isFile()?linkedContext(root):context(root),oid,name);
}
function documentAt(c,oid,name){
  check(fullSha(oid)&&readable(name),'invalid-document');
  const [entry]=split0(c.run(['ls-tree','-z',oid,'--',name]));
  const [meta,path]=(entry||'').split('\t');
  check(path===name&&/^100(?:644|755) blob /.test(meta),'invalid-document');
  const hash=meta.split(' ')[2];
  check(Number(c.g('cat-file','-s',hash))<=524288,'document-too-large');
  return documentText(c.run(['cat-file','blob',hash],{bytes:true}));
}
async function remoteBlob(read,base,item,max){
  check(item.type==='blob'&&/^100(644|755)$/.test(item.mode)&&fullSha(item.sha)&&item.size<=max,'unsupported-object');
  const response=await read(base+'/git/blobs/'+item.sha);
  check(response.sha===item.sha&&response.encoding==='base64','wrong-blob');
  const bytes=Buffer.from(response.content,'base64');
  check(bytes.length===item.size,'size-mismatch');
  return bytes;
}
async function identify(read,login,repo){
  if(login){
    const user=await read('/user');
    check(user.login===login&&Number.isSafeInteger(user.id),'wrong-account');
  }
  const info=await read('/repos/'+repo);
  check(info.full_name===repo&&Number.isSafeInteger(info.id),'wrong-repository');
  return info.id;
}
// The main process supplies a tree entry from the selected snapshot, never a renderer URL.
export async function remoteDocument(input,read,{repoId,item}){
  const {repo,login}=target(input);
  check(await identify(read,login,repo)===repoId,'wrong-repository');
  return documentText(await remoteBlob(read,'/repos/'+repo,item,524288));
}
function project(x,files,docs,jobs=[],history,receipt){
  const source=resolveSource(Object.fromEntries(Object.entries(files).filter(([,v])=>v!==null)),{repo:x.repo,ref:x.ref});
  const items=source.s?.works??[];
  const recent=[...items].reverse();
  // Work creation order is unrelated to review order. Never skip a newer
  // acceptance just because its submitted reference is not a commit URL.
  const valid=new Map(recent.filter(w=>w.state==='accepted'&&source.valid(w.id)).map(w=>[w.acceptance,w]));
  const acceptedEvent=source.j?.entries.findLast(e=>valid.has(e.id));
  const last=acceptedEvent&&valid.get(acceptedEvent.id);
  const current=recent.filter(w=>['active','assigned','submitted','review','blocked','paused'].includes(w.state));
  const rows=[...current,...recent.filter(w=>!current.includes(w))].map(w=>({
    title:clean(w.title),id:clean(w.id),state:w.state,expected:clean(w.expected),
    candidate:['submitted','review','accepted'].includes(w.state)&&fullSha(w.submission?.version)&&
      w.submission.reference==='https://github.com/'+x.repo+'/commit/'+w.submission.version?w.submission.version:null,
    delivery:['submitted','review'].includes(w.state)?clean(source.j.entries.findLast(e=>e.command.id===w.id&&e.command.action==='submit')?.command.note,420):'',
    prerequisiteGap:w.dependsOn.some(dep=>!source.valid(dep)),
    valid:w.state==='accepted'?source.valid(w.id):null
  }));
  let accepted=null;
  if(last){
    const id=last.id;
    const submit=source.j.entries.findLast(e=>e.command.id===id&&e.command.action==='submit');
    const review=source.j.entries.find(e=>e.id===last.acceptance);
    const proof=source.kind==='canonical'?historicalRun(source.j,last)??archived(receipt,source,last):undefined;
    const ref=last.submission?.version;
    const reference=fullSha(ref)&&last.submission.reference==='https://github.com/'+x.repo+'/commit/'+ref?ref:null;
    accepted={id,title:clean(last.title),event:last.acceptance,reference,
      candidate:proof?.tested??null,tested:proof?.tested??null,testRun:proof?.run,testAttempt:proof?.number,archived:proof?.archived,reportAt:proof?.report,
      scope:clean(review?.command.note,420),contractAt:history?.(id),submittedAt:proof?.submitted??history?.(submit?.id),acceptedAt:proof?.accepted??history?.(last.acceptance)};
  }
  const attention=source.s?.priorities?.ids?.some(id=>current.some(w=>w.id===id&&w.state==='blocked'));
  return {attention,repo:x.repo,branch:x.ref.slice(11),oid:x.oid,observedAt:x.observedAt,online:x.online,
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
export function workspaceKey(c,repo,branch){
  const stat=fs.statSync(c.dot,{bigint:true});
  return sha(JSON.stringify([c.root,repo,branch,String(stat.dev),String(stat.ino),String(stat.birthtimeNs)]));
}
// Only a warning crosses the read bridge. The managed host alone can
// reconcile a transfer. Never load a target URL or receipt path from a clone.
function transferWarning(c,x,key){
  const marker=path.join(c.dot,'pais-d4.json');
  if(!exists(marker))return;
  try{
    const targets=registry().targets.filter(t=>path.relative(t.root,c.root)==='');
    const p=targets[0];
    if(targets.length!==1||p.repo!==x.repo||p.ref!==x.ref||!/^\d+$/.test(p.account?.repoId)||
       fs.lstatSync(marker).size>16384||read(marker).key!==key)return 'check-transfer';
    const file=path.join(controlHome(),sha(JSON.stringify([p.account.repoId,p.ref]))+'.json');
    if(exists(file)){
      const st=fs.lstatSync(file);
      if(st.nlink!==1||st.size>2097152)return 'check-transfer';
      const receipt=read(file);
      if(receipt.pending)return 'reconcile';
      if(receipt.pending!==null)return 'check-transfer';
    }
    if(exists(path.join(c.dot,'pais-d4.stop')))return 'stopped';
  }catch{return 'check-transfer';}
}

import {localResume,remoteResume} from './resume.mjs';

export function inspectLocal(root,checkpoint){
  let x=preview(root),linked;
  if(x.local==='linked-or-unsupported'){
    try{linked=linkedContext(root);x=linkedView(linked);}catch{/* Preserve the limited view. */}
  }
  if(!x.management)return {limited:x.reason||x.local||x.next,readOnly:true,writeAuthorized:false};
  const c=linked??context(root),files=objects(c,x.oid);
  const listing=split0(c.run(['ls-tree','-r','-l','-z',x.oid,'--','AGENTS.md','WORK.md','README.md','docs','project']))
    .filter(e=>/^100(644|755) blob /.test(e));
  const sizes=new Map(listing.map(e=>[e.slice(e.indexOf('\t')+1),Number(e.split('\t')[0].split(/ +/).at(-1))]));
  const paths=[...sizes.keys()];
  const names=entries(paths);
  const key=workspaceKey(c,x.repo,x.ref.slice(11));
  if(checkpoint?.key===key&&checkpoint.focus?.startsWith('file:')){
    const index=names.indexOf(checkpoint.focus.slice(5));
    if(index>0)names.unshift(...names.splice(index,1));
  }
  const docs=names.slice(0,256).map(name=>({name}));
  if(docs.length)try{docs[0].text=documentAt(c,x.oid,docs[0].name);}catch{/* optional */}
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
  let receipt;
  if(paths.includes(receiptFile))try{
    if(Number(c.g('cat-file','-s',x.oid+':'+receiptFile))<=524288)
      receipt=c.run(['cat-file','blob',x.oid+':'+receiptFile],{bytes:true});
  }catch{/* Unavailable archive stays unknown. */}
  const result=project(x,files,docs,[],first,receipt);
  if(!linked)result.workspaceKey=key;
  if(result.next!=='reconcile')result.next=transferWarning(c,x,key)??result.next;
  if(result.comparison==='ahead'&&fullSha(result.cachedOrigin))
    result.ahead=Number(c.g('rev-list','--count',result.cachedOrigin+'..'+x.oid));
  if(!linked&&checkpoint?.key===result.workspaceKey&&fullSha(checkpoint.oid)){
    try{
      result.sinceMark=c.ancestor(checkpoint.oid,x.oid)?
        Number(c.g('rev-list','--count',checkpoint.oid+'..'+x.oid)):null;
    }catch{result.sinceMark=null;}
  }
  result.docCount=names.length;
  displayChanges(c,result);
  localResume(result,files,paths,receipt,name=>{
    const spec=x.oid+':'+name;
    check(sizes.get(name)<=524288,'size');
    return c.run(['cat-file','blob',spec],{bytes:true});
  });
  if(linked)result.resume.gaps.push('关联工作树仅查看，未启用受管保存或交付');
  check(c.head()===x.oid&&c.g('symbolic-ref','HEAD')===x.ref,'changed');
  return result;
}

export function jobsFor(runs,repo,branch,oid,candidates=[]){
  const ids=new Map();
  for(const r of runs){
    if(r.repository?.full_name!==repo||r.head_branch!==branch||!fullSha(r.head_sha)||
       !Number.isSafeInteger(r.workflow_id)||!Number.isSafeInteger(r.id)||!Number.isSafeInteger(r.run_attempt))continue;
    const exact=r.head_sha===oid;
    const key=r.workflow_id+'-'+(exact||candidates.includes(r.head_sha)?r.head_sha:'other');
    const old=ids.get(key);
    if(!old||old.run<r.id||(old.run===r.id&&old.attempt<r.run_attempt))
      ids.set(key,{exact,oid:r.head_sha,run:r.id,attempt:r.run_attempt,name:clean(r.name),state:clean(r.status==='completed'?r.conclusion||'unknown':r.status)});
  }
  return [...ids.values()].sort((a,b)=>Number(b.exact)-Number(a.exact)||b.run-a.run);
}

// read is scoped to one GitHub GET client. Tests may supply an offline recording.
export async function inspectRemote(input,read){
  const {repo,branch,login}=target(input),base='/repos/'+repo,ref='refs/heads/'+branch;
  const repoId=await identify(read,login,repo);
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
    return remoteBlob(read,base,item,max);
  }
  const files={};
  for(const name of locations)files[name]=await blob(name,2097152);
  const names=entries([...all.keys()].filter(k=>all.get(k).type==='blob'&&/^100(644|755)$/.test(all.get(k).mode)));
  const docs=names.slice(0,256).map(name=>{
    const {sha,mode,size,type}=all.get(name);
    return {name,item:{sha,mode,size,type}};
  });
  if(docs.length)try{docs[0].text=documentText(await blob(docs[0].name,524288));}catch{/* optional */}
  const x=observe({repo,ref,oid,files,entries:docs.map(d=>d.name),online:true});
  let receipt;
  if(all.has(receiptFile))try{receipt=await blob(receiptFile,524288);}catch{/* optional */}
  const v=project(x,files,docs,[],undefined,receipt);
  await remoteResume(v,files,[...all.keys()].filter(k=>all.get(k).type==='blob'&&/^100(644|755)$/.test(all.get(k).mode)),receipt,blob,read);
  const candidates=v.rows.filter(w=>['submitted','review'].includes(w.state)&&w.candidate).map(w=>w.candidate);
  let jobs=null;
  try{
    const data=await read(base+'/actions/runs?branch='+encodeURIComponent(branch)+'&per_page=20');
    if(Array.isArray(data.workflow_runs))jobs=jobsFor(data.workflow_runs.slice(0,20),repo,branch,oid,candidates);
  }catch{/* Actions permissions are independent of contents. */}
  check(await tip()===oid&&(await read(base)).id===repoId,'changed');
  return {...v,jobs,repoId,docCount:names.length,login:login||null};
}
