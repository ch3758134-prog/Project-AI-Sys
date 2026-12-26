import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {fullSha,id,canonical,exists,read,sha} from '../workflow/state.mjs';
import {JOURNAL} from '../workflow/git.mjs';
import {check,safePath,split0,transport} from './repository.mjs';
import {at,local,store,checkAssignment,dirty,openWindow} from './progress.mjs';

export const handoffRef=p=>'refs/heads/handoff/'+p.work;
const inScope=(p,n)=>safePath(n)&&p.paths.some(x=>x.endsWith('/')?n.startsWith(x):n===x);
export function inspectContent(p,name,blob){
  check(inScope(p,name)&&!/^(\.github\/|project\/design\/)/i.test(name)&&name!==JOURNAL&&
    !/(^|\/)(\.env($|\.)|\.gitmodules$|\.gitattributes$|\.npmrc$|id_rsa|credentials|secrets?([./]|$))|\.(pem|key|pfx|p12|log|bundle|zip|exe|dll)$/i.test(name),'blocked-path');
  if(blob===null)return;
  check(blob.length<=2097152&&!blob.includes(0),'binary-or-size');
  const str=new TextDecoder('utf-8',{fatal:true}).decode(blob);
  check(!/-{5}BEGIN [^\n]*PRIVATE KEY-{5}|gh[pousr]_[A-Za-z0-9]{20,}|github[_]pat_|(?:password|api[_-]?key|access[_-]?token)\s*[:=]\s*["']?[^\s"']{6,}|^version https:\/\/git-lfs|^(?:<<<<<<< |>>>>>>> )/im.test(str),'sensitive-or-unsupported-content');
}
function active(c,p){
  openWindow(c,p);
  c.checkHooks();
  check(!exists(c.hook)||installed(c),'existing-hook');
  const session=local(c,'begin');
  check(session?.work===p.work&&session.until===p.until&&fullSha(session.base),'begin-required');
  check(!dirty(c).conflict&&!['MERGE_HEAD','CHERRY_PICK_HEAD','REVERT_HEAD','rebase-merge','rebase-apply']
    .some(x=>exists(path.join(c.dot,x))),'unresolved-operation');
  const pending=local(c,'intent');
  check(!pending||pending.closed,'pending-write');
  return session;
}
export function inspectRange(c,p,old,oid,temporary=false){
  const session=active(c,p);
  check(fullSha(old)&&fullSha(oid)&&old!==oid&&c.ancestor(session.base,old)&&c.ancestor(old,oid),'not-fast-forward');
  if(!temporary){
    check(c.head()===oid,'unexpected-local-version');
    checkAssignment(c,p,old);
  }
  const commits=c.g('rev-list','--reverse','--parents','--max-count=33',old+'..'+oid).split('\n');
  check(commits.length<=32,'split-large-progress');
  let parent=old;
  for(const row of commits){
    const [child,before,...rest]=row.split(' ');
    check(!rest.length&&before===parent,'linear-history-required');
    const changes=split0(c.run(['diff-tree','-r','--no-commit-id','--no-renames','--no-ext-diff','--no-textconv','--raw',
      '--no-abbrev','-z',parent,child,'--']));
    check(changes.length>0&&changes.length<=400&&changes.length%2===0,'empty-or-oversize-change');
    for(let i=0;i<changes.length;i+=2){
      const [from,to,,object,op]=changes[i].split(' ');
      check(/^:(100644|100755|000000)$/.test(from)&&/^(100644|100755|000000)$/.test(to)&&
        ['A','M','D'].includes(op)&&fullSha(object),'nonregular-change');
      inspectContent(p,changes[i+1],op==='D'?null:c.run(['cat-file','blob',object],{bytes:true}));
    }
    // Scan commit messages as well as all intermediate file versions.
    inspectContent({...p,paths:['message']},'message',c.run(['show','--no-show-signature','-s','--format=%B',child],{bytes:true}));
    if(!temporary)c.run(['diff','--check','--no-ext-diff','--no-textconv',parent,child,'--']);
    parent=child;
  }
  check(parent===oid,'incomplete-history');
}

export function reconcile(c,p,net=transport(c,p)){
  const item=local(c,'intent');
  check(item&&item.work===p.work&&[p.ref,...(p.temporary?[handoffRef(p)]:[])].includes(item.ref)&&
    fullSha(item.oid)&&(item.old===null||fullSha(item.old)),'no-valid-intent');
  if(item.closed)return item;
  const head=net.remote(item.ref,true);
  const outcome=head===item.oid?'confirmed':head===item.old?'unchanged':
    head&&c.ancestor(item.oid,head)?'included':'conflict';
  const closed=outcome==='confirmed'||outcome==='included';
  const result={...item,head,outcome,closed};
  if(closed)store(c,item.ref===p.ref?'saved':'handoff',{oid:item.oid,id:item.id,ref:item.ref});
  store(c,'intent',result);
  return result;
}
export function closeUnsent(c,p,expectedId){
  const item=reconcile(c,p);
  check(!item.closed&&item.id===expectedId&&['unchanged','conflict'].includes(item.outcome),'check-pending-intent');
  const result={...item,closed:true,outcome:'abandoned-after-inspection'};
  store(c,'intent',result);return result;
}
function transmit(c,p,net,ref,old,oid,afterSend){
  check(net.remote(ref,old===null)===old,'remote-moved');
  openWindow(c,p);
  const intent={id:id(),work:p.work,ref,old,oid,closed:false,outcome:'unknown',started:new Date().toISOString()};
  store(c,'intent',intent);
  try{net.push(oid,ref);afterSend?.();return reconcile(c,p,net);}
  catch{throw Object.assign(new Error('pending-write'),{reason:'pending-write-use-reconcile'});}
}
export function save(c,p,old,oid,afterSend){
  inspectRange(c,p,old,oid);
  const net=transport(c,p,true);
  return transmit(c,p,net,p.ref,old,oid,afterSend);
}

// A snapshot based only on the shared base and explicitly named files.
// The original index, HEAD, refs and unselected local commits are never pushed.
export function handoff(c,p,expected,files){
  check(p.temporary&&p.transport==='lab','handoff-not-authorized');
  const session=active(c,p),net=transport(c,p,true),ref=handoffRef(p);
  const previous=net.remote(ref,true);
  check((previous??'new')===expected&&files.length>0&&files.length<=64&&
    new Set(files).size===files.length,'wrong-handoff-base-or-selection');
  const base=previous??session.base;
  checkAssignment(c,p,session.base);
  check(net.remote(p.ref)===session.base&&c.ancestor(session.base,base)&&c.ancestor(session.base,c.head()),'recheck-shared-base');
  const index=path.join(c.dir,'snapshot-'+id());
  const env={GIT_INDEX_FILE:index,GIT_AUTHOR_NAME:'PAIS handoff',GIT_AUTHOR_EMAIL:'handoff@example.invalid',
    GIT_COMMITTER_NAME:'PAIS handoff',GIT_COMMITTER_EMAIL:'handoff@example.invalid'};
  const g=(...args)=>c.run(args,{env}).trim();
  try{
    g('read-tree',base);
    for(const name of files){
      check(inScope(p,name),'outside-selection');
      const f=canonical(path.join(c.root,name)),s=fs.lstatSync(f);
      check(s.isFile()&&s.nlink===1&&s.size<=2097152,'nonregular-selection');
      check(c.run(['check-ignore','--no-index','-q','--',name],{optional:true}).status===1,'ignored-selection');
      const bytes=fs.readFileSync(f);inspectContent(p,name,bytes);
      const object=c.run(['hash-object','-w','--stdin'],{input:bytes}).trim();
      const mode=c.g('ls-tree',base,'--',name).startsWith('100755 ')?'100755':'100644';
      g('update-index','--add','--cacheinfo',mode,object,name);
    }
    const tree=g('write-tree');
    const oid=g('commit-tree',tree,'-p',base,'-m','Incomplete work '+p.work+'; resume at '+session.base);
    inspectRange(c,p,base,oid,true);
    return transmit(c,p,net,ref,previous,oid);
  }finally{fs.rmSync(index,{force:true});}
}

function hookBytes(){
  const quote=s=>"'"+s.replaceAll('\\','/').replaceAll("'","'\\''")+"'";
  const cli=fileURLToPath(new URL('./pais.mjs',import.meta.url));
  return '#!/bin/sh\n# Project-AI-Sys R3\nexec '+quote(process.execPath)+' '+quote(cli)+' hook . "$@"\n';
}
export function installed(c){
  return exists(c.hook)&&fs.lstatSync(canonical(c.hook)).isFile()&&
    fs.readFileSync(c.hook,'utf8')===hookBytes()&&(process.platform==='win32'||(fs.statSync(c.hook).mode&0o111)!==0);
}
export function install(c){
  c.checkHooks();
  const home=path.dirname(c.hook);
  if(!exists(home))fs.mkdirSync(home);
  canonical(home);
  if(!installed(c)){
    check(!exists(c.hook),'existing-hook');
    fs.writeFileSync(c.hook,hookBytes(),{flag:'wx',mode:0o755});
  }
  return {installed:installed(c),scope:'this-clone-only'};
}
export function uninstall(c){
  const pending=local(c,'intent');
  check(!pending||pending.closed,'pending-write');
  check(installed(c),'foreign-or-missing-hook');
  fs.unlinkSync(c.hook);
  return {installed:false,sidecarPreserved:true};
}
export function hook(c,p,name,url,stdin){
  check(name==='origin'&&url===p.url,'wrong-push-target');
  if(!stdin.trim())return {noop:true};
  const rows=stdin.trim().split(/\r?\n/);
  check(rows.length===1,'one-ref-only');
  const pieces=rows[0].split(' '),[source,oid,ref,old]=pieces;
  check(pieces.length===4&&source===p.ref&&ref===p.ref&&fullSha(old)&&!/^0+$/.test(old),'unexpected-ref');
  // Ordinary Git credentials cannot be inferred from a successful API read.
  check(p.transport==='lab','use-managed-save-to-pin-account');
  inspectRange(c,p,old,oid);
  store(c,'hook-check',{oid,old,at:new Date().toISOString()});
  return {checked:true,confirmed:false};
}
