// The caller is a trusted host, never a renderer-supplied URL, profile or command.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {executable} from '../workflow/git.mjs';
import {atomic,canonical,read,exists,sha,fullSha,id,stamp} from '../workflow/state.mjs';
import {context,check,validId,split0,safePath} from './repository.mjs';
import {workspaceKey} from './desktop.mjs';
import {scan,protectedPath} from './preflight.mjs';
import {checkAssignment} from './progress.mjs';
import {unchangedSources,sourceAt} from './intake.mjs';
import {guard,protectedCopy,sendOnce,remoteHead,fetchIntoNewCopy} from './d4-transport.mjs';

const policyFile=c=>path.join(c.dot,'pais-d4.json');
const stopFile=c=>path.join(c.dot,'pais-d4.stop');
const key=(c,p)=>workspaceKey(c,p.repo,'main');
const target=p=>sha(JSON.stringify([p.account.repoId,p.ref]));
const load=f=>exists(f)?read(f):null;
const denied=n=>protectedPath(n)||/^(project\/(INDEX|STATUS)\.md|core\/(workflow|evidence|continuity)\/|desktop\/(build\.mjs|scripts\/|src\/main\/|vite\.config\.ts|tests\/|src\/shared\/(management|managed-targets))|\.gitignore$)/i.test(n);
function origin(c,p){
  check(p.ref==='refs/heads/main'&&c.g('symbolic-ref','HEAD')===p.ref&&
    c.g('remote')==='origin'&&c.g('remote','get-url','--push','--all','origin')===p.url&&
    c.g('config','--local','--get-all','remote.origin.url')===p.url,'wrong-origin');
  check(!exists(c.dir),'legacy-profile');
}
function approved(c,p,base){
  check(p.direct===true&&p.effectsApproved===true&&Date.parse(p.until)>Date.now()&&
    Number.isSafeInteger(p.limit)&&p.limit>0&&validId(p.work)&&p.paths?.length&&
    p.paths.every(n=>safePath(n.replace(/\/$/,''))),'expired-or-unapproved');
  check(fullSha(p.base)&&fullSha(base)&&c.ancestor(p.base,base),'untrusted-base');
  check(sourceAt(c,p,base).eligible,'no-authority');
  unchangedSources(c,p.base,base);
  checkAssignment(c,p,base);
}
function dirtyState(c){
  check(!['MERGE_HEAD','CHERRY_PICK_HEAD','REVERT_HEAD','rebase-merge','rebase-apply','sequencer','index.lock']
    .some(f=>exists(path.join(c.dot,f))),'unfinished-git-operation');
  const status=c.run(['status','--porcelain=v1','-z','--no-renames','-uall']);
  const rows=split0(status);
  check(!rows.some(r=>r.slice(0,2).includes('U')||['AA','DD'].includes(r.slice(0,2))),'conflict');
  check(!rows.some(r=>denied(r.slice(3))),'dirty-policy');
  return {digest:sha(status),remaining:rows.length};
}
export function evaluateRange(c,p,old,head){
  approved(c,p,old);
  check(c.ancestor(old,head),'diverged-or-behind');
  const issues=[],stats={checked:0};
  if(old!==head){
    const warn=(code,oid,name)=>{if(issues.length<60)issues.push({code,oid,name});};
    scan(c,old,head,p.paths,stats,warn,denied);
    check(stats.complete,'incomplete');
  }
  return {issues,checked:stats.checked};
}
function acquire(file){
  const owner={id:id(),pid:process.pid};
  try{fs.writeFileSync(file,JSON.stringify(owner),{flag:'wx',mode:0o600});}
  catch{check(false,'busy-or-unwritable');}
  return ()=>{check(read(file).id===owner.id,'lock-drift');fs.unlinkSync(file);};
}
export function recoverDeadWriter(file){
  const owner=read(file);
  check(Number.isSafeInteger(owner.pid)&&owner.pid>0&&owner.id,'invalid-lock');
  try{process.kill(owner.pid,0);check(false,'writer-live');}catch(e){check(e.code==='ESRCH','writer-unknown');}
  check(read(file).id===owner.id,'lock-drift');fs.unlinkSync(file);
}

export function manager(directory,policy,connect,validatePermit=()=>{},prepare,requestedAt){
  // All authority fields are JSON. Utility processes need not provide browser globals.
  const p=JSON.parse(JSON.stringify(policy));
  check(p.ref==='refs/heads/main'&&validId(p.product)&&validId(p.work)&&
    /^\d+$/.test(p.account?.repoId)&&/^\d+$/.test(p.account?.ownerId)&&/^\d+$/.test(p.account?.id)&&
    validId(p.account.login),'invalid-target');
  const home=canonical(path.resolve(directory)),ledger=path.join(home,target(p)+'.json');
  const digest=sha(JSON.stringify(p)),lock=ledger+'.lock';
  const binding=sha(JSON.stringify([p.product,p.repo,p.url,p.ref,p.account,p.private]));
  function verify(c,writing=true){
    const b=read(policyFile(c));
    check(b.key===key(c,p)&&b.binding===binding,'binding-changed');
    if(writing){
      origin(c,p);
      check(protectedCopy(c),'guard-missing');
      check(!exists(stopFile(c)),'stopped');
      check(b.session===digest,'session-changed');
    }
    return b;
  }
  function get(){
    const l=load(ledger)??{used:{},pending:null,last:null};
    check(l.used&&Object.hasOwn(l,'pending')&&Object.hasOwn(l,'last'),'invalid-receipt');
    return l;
  }
  async function locked(c,fn){
    const release=acquire(lock);
    try{
      const unlock=acquire(path.join(c.dot,'pais-d4.lock'));
      try{return await fn(get());}finally{unlock();}
    }finally{release();}
  }
  // Credential maintenance runs before the target lock. Re-open and compare the exact
  // local selection after it returns. A late result never re-enters a cancelled save.
  async function request(c,action,expected,issued,fn){
    if(!prepare)return locked(c,l=>fn(l,()=>connect(c,p)));
    const recovery=['reconcile','closeUnsent'].includes(action);
    const snapshot=()=>{
      validatePermit();
      const fresh=context(c.root),l=get();
      const b=action==='enable'?null:verify(fresh,action==='save');
      if(recovery){
        check(l.pending?.key===b.key&&l.pending.binding===binding,'wrong-recovery-copy');
        if(action==='closeUnsent')check(l.pending.id===expected&&l.pending.observation==='unchanged'&&
          Date.now()>l.pending.expires&&exists(stopFile(fresh)),'review-required');
      }else{
        check(!l.pending,'pending-write');
        origin(fresh,p);
        check(fullSha(expected)&&fresh.head()===expected,'candidate-changed');
        if(action==='enable'){
          fresh.checkHooks();
          check(!exists(policyFile(fresh))&&!exists(fresh.hook)&&!exists(stopFile(fresh))&&expected===p.base,'align-before-enable');
        }else check(protectedCopy(fresh),'guard-missing');
        const base=action==='resume'&&b.session!==digest?p.base:b?.old??p.base;
        approved(fresh,p,base);
        if(action==='save'&&expected!==base){
          const used=l.used[digest]??0;
          check(Number.isSafeInteger(used)&&used>=0&&used<p.limit,'budget-exhausted');
        }
      }
      return sha(JSON.stringify([b,l,load(stopFile(fresh)),action==='save'?dirtyState(fresh).digest:null]));
    };
    const before=snapshot();
    const until=Math.min(issued+60000,recovery?Infinity:Date.parse(p.until));
    check(Date.now()<until,'expired');
    if(action==='save'){
      const {issues,checked}=evaluateRange(c,p,verify(c).old,expected);
      if(issues.length)return {state:'blocked',issues,checked,formalSyncAuthorized:false};
    }
    check(Date.now()<until,'expired');
    const net=await prepare(until);
    return locked(c,l=>{
      check(before===snapshot(),'selection-changed');
      check(Date.now()<until,'expired');
      return fn(l,()=>net);
    });
  }
  async function remote(c,net,write=false){
    const oid=await net.identify(write);
    check(fullSha(oid)&&remoteHead(c,p,net)===oid,'remote-moved');
    return oid;
  }
  function bindAt(c,old){
    atomic(policyFile(c),{key:key(c,p),binding,session:digest,old,at:stamp()});
  }
  async function enable(root,expected){
    const c=context(root);
    return request(c,'enable',expected,Date.now(),async(l,connection)=>{
      check(!l.pending,'pending-write');
      origin(c,p);c.checkHooks();
      check(!exists(policyFile(c))&&!exists(c.hook)&&!exists(stopFile(c)),'already-managed-or-hook');
      check(fullSha(expected)&&expected===c.head(),'candidate-changed');
      const net=await connection();
      const old=await remote(c,net,true);
      check(old===p.base&&old===expected,'align-before-enable');
      approved(c,p,old);
      validatePermit();check(Date.now()<Date.parse(p.until),'expired');
      const dir=path.dirname(c.hook);
      if(!exists(dir))fs.mkdirSync(dir,{mode:0o700});
      canonical(dir);
      fs.writeFileSync(c.hook,guard,{flag:'wx',mode:0o700});
      try{
        fs.chmodSync(c.hook,0o700);origin(c,p);
        check(protectedCopy(c)&&c.head()===old,'guard-unavailable');
        bindAt(c,old);
      }catch(e){if(protectedCopy(c))fs.unlinkSync(c.hook);throw e;}
      return {state:'protected',head:old,login:p.account.login};
    });
  }
  function status(root){
    const c=context(root),l=get(),b=verify(c,false);
    let remaining,localIssue;
    try{remaining=dirtyState(c).remaining;}catch(e){localIssue=e.reason||'unknown';}
    return {state:l.pending?'pending':exists(stopFile(c))?'stopped':!protectedCopy(c)?'guard-missing':
      b.session!==digest||Date.now()>=Date.parse(p.until)?'expired':'protected',head:c.head(),base:b.old,
      login:p.account.login,work:p.work,last:l.last,pending:l.pending?.id,remaining,localIssue,
      used:l.used[digest]??0,limit:p.limit,formalSyncAuthorized:false};
  }
  async function finalize(c,l,head,net){
    const i=l.pending;
    const known=c.run(['cat-file','-e',head+'^{commit}'],{optional:true}).status===0;
    const state=head===i.candidate?'confirmed':head===i.old?'unchanged':
      known?(c.ancestor(i.candidate,head)?'included':'conflict'):
      net.contains?await net.contains(i.candidate,head):'unknown';
    const result={...i,state,head,at:stamp(),formalSyncAuthorized:false,delivered:false};
    if(state==='confirmed'||state==='included'){
      // Only an exact receipt advances this copy's expected value. Later changes need inspection.
      if(state==='confirmed')atomic(policyFile(c),{...verify(c,false),old:head});
      l.last=result;l.pending=null;
    }else l.pending={...i,observation:state};
    atomic(ledger,l);
    return result;
  }
  async function reconcile(root){
    const c=context(root);
    return request(c,'reconcile',null,Date.now(),async(l,connection)=>{
      const b=verify(c,false);
      check(l.pending?.key===b.key&&l.pending.binding===binding,'wrong-recovery-copy');
      const net=await connection();
      return await finalize(c,l,await remote(c,net),net);
    });
  }
  async function closeUnsent(root,requestId){
    const c=context(root);
    return request(c,'closeUnsent',requestId,Date.now(),async(l,connection)=>{
      const b=verify(c,false),i=l.pending;
      check(i&&i.key===b.key&&i.binding===binding&&i.id===requestId&&i.observation==='unchanged'&&
        Date.now()>i.expires&&exists(stopFile(c)),'review-required');
      check(await remote(c,await connection())===i.old,'remote-moved');
      l.reviewed={...i,state:'closed-without-confirmation',at:stamp()};l.pending=null;
      atomic(ledger,l);
      return {state:'stopped',closed:i.id,confirmed:false};
    });
  }
  async function save(root,expected){
    const issued=requestedAt??Date.now(),c=context(root);
    return request(c,'save',expected,issued,async(l,connection)=>{
      check(!l.pending,'pending-write');
      const b=verify(c),candidate=c.head(),before=dirtyState(c);
      check(fullSha(expected)&&candidate===expected,'candidate-changed');
      check(Date.parse(p.until)>Date.now(),'expired');
      validatePermit();
      const net=await connection(),old=await remote(c,net,true);
      check(old===b.old,'remote-moved');
      const {issues,checked}=evaluateRange(c,p,old,candidate);
      if(issues.length)return {state:'blocked',issues,checked,formalSyncAuthorized:false};
      if(old===candidate)return {state:'equal',head:candidate,remaining:before.remaining,formalSyncAuthorized:false};
      const expires=Math.min(issued+60000,Date.parse(p.until));
      const used=l.used[digest]??0;
      check(Number.isSafeInteger(used)&&used>=0&&used<p.limit,'budget-exhausted');
      check(await remote(c,net,true)===old,'remote-moved');
      const fresh=context(root);
      check(verify(fresh).old===old&&fresh.head()===candidate&&dirtyState(fresh).digest===before.digest,'candidate-changed');
      check(Date.now()<expires,'expired');
      validatePermit();
      const intent={id:id(),binding,key:b.key,work:p.work,policy:digest,login:p.account.login,
        repoId:p.account.repoId,ref:p.ref,old,candidate,checked,remaining:before.remaining,expires,started:stamp()};
      l.pending=intent;l.used[digest]=used+1;
      atomic(ledger,l);
      try{
        check(!exists(stopFile(c))&&Date.now()<expires,'stopped');
        validatePermit();
        sendOnce(c,p,net,intent);
        return await finalize(c,l,await remote(c,net),net);
      }catch{return {state:'pending',id:intent.id,candidate,formalSyncAuthorized:false};}
    });
  }
  function stop(root){
    const c=context(root);verify(c,false);
    if(!exists(stopFile(c)))atomic(stopFile(c),{at:stamp()});
    return {state:get().pending?'pending':'stopped'};
  }
  async function detach(root){
    const c=context(root);
    return locked(c,async l=>{
      verify(c,false);check(!l.pending,'pending-write');check(protectedCopy(c),'guard-missing');
      fs.unlinkSync(c.hook);
      fs.renameSync(policyFile(c),path.join(c.dot,'pais-d4.archive-'+id()));
      if(exists(stopFile(c)))fs.unlinkSync(stopFile(c));
      return {state:'detached'};
    });
  }
  async function resume(root,expected){
    const c=context(root);
    return request(c,'resume',expected,Date.now(),async(l,connection)=>{
      check(!l.pending,'pending-write');
      const b=verify(c,false);origin(c,p);check(protectedCopy(c),'guard-missing');
      const net=await connection(),now=await remote(c,net,true);
      check(c.head()===expected&&(now===expected||now===b.old&&b.session===digest&&c.ancestor(now,expected)),'align-before-enable');
      approved(c,p,now);
      // A new assignment needs a separately pinned base. Never invent a receipt for external changes.
      if(b.session!==digest)check(p.base===now,'untrusted-base');
      else if(now!==b.old)check(!evaluateRange(c,p,b.old,now).issues.length,'external-review');
      check(c.head()===expected,'candidate-changed');
      validatePermit();bindAt(c,now);
      if(exists(stopFile(c)))fs.unlinkSync(stopFile(c));
      return {state:'protected',head:expected,source:b.old===now?'unchanged':'external'};
    });
  }
  function unlock(root){
    const c=context(root);verify(c,false);
    for(const f of [lock,path.join(c.dot,'pais-d4.lock')])if(exists(f))recoverDeadWriter(f);
    return {state:get().pending?'pending':'inspect-again'};
  }
  return {enable,status,save,stop,reconcile,closeUnsent,detach,resume,unlock};
}

// Only allocate a fresh child. Never checkout, merge or clean in the caller's project.
export async function receive(parent,p,connect,expected){
  check(p.ref==='refs/heads/main'&&fullSha(expected),'invalid-receive');
  const folder=canonical(path.resolve(parent));
  const fresh=fs.mkdtempSync(path.join(folder,'received-'));
  const env={GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null'};
  for(const k of ['PATH','Path','SystemRoot','WINDIR','TEMP','TMPDIR'])if(process.env[k])env[k]=process.env[k];
  execFileSync(executable('git'),['init','--template=','-q','-b','main'],{cwd:fresh,env,windowsHide:true,timeout:8000});
  const c=context(fresh),net=await connect(c,p);
  const verifyRemote=async()=>check(await net.identify(false)===expected&&remoteHead(c,p,net)===expected,'remote-moved');
  await verifyRemote();
  fetchIntoNewCopy(c,p,net,expected);
  check(c.ancestor(p.base,expected),'unrelated-history');
  await verifyRemote();
  c.g('remote','add','origin',p.url);
  c.g('checkout','-q','--no-track','-b','main','refs/remotes/origin/main');
  check(c.head()===expected&&!c.g('status','--porcelain'),'checkout-incomplete');
  return {state:'received',root:fresh,head:expected,authorized:false,otherDeviceChanges:'unknown'};
}
