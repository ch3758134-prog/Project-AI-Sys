import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { canonical, exists, read, atomic, keys, requireThat, LabError, hash, sha, fullSha, id, stamp, json, statePath, withLock } from './state.mjs';
import { REF, JOURNAL, SOURCE, executable, git, remoteHead, workInfo, localConfig, inspectRepo, cloneExact, journalBytes, checkCandidate, align, ancestor } from './git.mjs';
import { TASKS, DESIGN_SHA, checkFrozenDesign, profileFile, profileSha, verifierSha, copyVerifier, initialJournal, event, extend, verifyAuthority, readJournal, task } from './contract.mjs';
import { verifyCandidate, validateEvidence } from './lab/verify.mjs';

const here=path.dirname(fileURLToPath(import.meta.url)), stateFile=root=>statePath(root,'active.json'), intentFile=root=>statePath(root,'intent.json');
const receipt=(head,journalSha,active=null)=>({schema:'pais/r1-lab-active/1',expectedRemote:head,journalSha,active});
const pending=root=>exists(intentFile(root));
function save(root,r) { atomic(stateFile(root),r); }
function checkActive(r) {
  keys(r,['schema','expectedRemote','journalSha','active'],'active');
  requireThat(r.schema==='pais/r1-lab-active/1'&&fullSha(r.expectedRemote)&&hash(r.journalSha),'Active receipt invalid',4);
  if(r.active!==null) {
    const a=keys(r.active,['work','startCommit','started','deadline','lastStep','candidate','latestRun'],'active work');
    requireThat(TASKS.includes(a.work)&&fullSha(a.startCommit)&&Number.isFinite(Date.parse(a.started))&&Date.parse(a.deadline)-Date.parse(a.started)===1200000&&typeof a.lastStep==='string'&&(a.candidate===null||fullSha(a.candidate))&&(a.latestRun===null||/^[a-f0-9-]{36}$/.test(a.latestRun)),'Active work invalid',4);
  }
  return r;
}
function readActive(root) { return checkActive(read(stateFile(root))); }
function checked(root,{allowIntent=false}={}) {
  canonical(root); const authority=verifyAuthority(root), r=readActive(root);
  requireThat(allowIntent||!pending(root),'Unresolved synchronization intent; recover first',4);
  const actual=remoteHead(root); requireThat(actual===r.expectedRemote,'Remote changed outside managed entry; no managed write',4);
  return {...readJournal(root,path.join(root,'remote.git'),actual,r.journalSha),r,actual,authority,info:workInfo(root)};
}
function requireTime(active) { requireThat(active&&Date.now()<Date.parse(active.deadline),'Task not active or expired'); }
function requireClean(info,head) { requireThat(!info.dirty&&info.head===head,'Work not clean/aligned; preserve and recover'); }
function verifyIntent(root,i) {
  keys(i,['schema','id','operation','R','C','M','cloneId','journalSha','next','eventId','at'],'intent');
  requireThat(i.schema==='pais/r1-lab-intent/1'&&/^[a-f0-9-]{36}$/.test(i.id)&&['begin','authorize','submit','accept'].includes(i.operation)&&typeof i.cloneId==='string'&&/^[a-f0-9-]{36}$/.test(i.cloneId)&&[i.R,i.C,i.M].every(fullSha)&&hash(i.journalSha)&&typeof i.eventId==='string'&&Number.isFinite(Date.parse(i.at)),'Invalid intent',4);
  checkActive(i.next); requireThat(i.next.expectedRemote===i.M&&i.next.journalSha===i.journalSha,'Intent receipt mismatch',4);
  return i;
}
export function finalizeIntent(root,i) {
  verifyIntent(root,i);
  const remote=path.join(root,'remote.git'); requireThat(remoteHead(root)===i.M,'Remote receipt not exact',4);
  const view=readJournal(root,remote,i.M,i.journalSha);
  requireThat(view.j.entries.filter(e=>e.id===i.eventId).length===1,'Receipt event missing/duplicate',4);
  requireThat(git(root,remote,['rev-list','--parents','-n','1',i.M])===i.M+' '+i.C,'Management parent mismatch',4);
  requireThat(git(root,remote,['diff','--name-only',i.C,i.M])===JOURNAL,'Management commit scope mismatch',4);
  const old=readActive(root);
  requireThat(old.expectedRemote===i.R||old.expectedRemote===i.M,'Receipt old baseline mismatch',4);
  const prior=readJournal(root,remote,i.R,old.expectedRemote===i.R?old.journalSha:undefined);
  requireThat(ancestor(root,remote,i.R,i.M)&&view.j.entries.length===prior.j.entries.length+1&&view.j.entries.at(-1).id===i.eventId&&JSON.stringify(view.j.entries.slice(0,-1))===JSON.stringify(prior.j.entries),'M2 history/receipt mismatch',4);
  save(root,i.next); fs.unlinkSync(intentFile(root)); return {head:i.M,event:i.eventId,operation:i.operation};
}
function managed(root,view,operation,evt,{candidate=view.actual,clone=null,active=view.r.active,alignAfter=false}={}) {
  const remote=path.join(root,'remote.git');
  const dir=clone??path.join(root,'scratch',id());
  if(!clone)cloneExact(root,remote,dir,candidate);
  const bytes=journalBytes(root,dir,candidate);
  requireThat(sha(bytes)===view.r.journalSha,'Candidate changes M2',4);
  const next=extend(view.j,evt), payload=json(next);
  const file=path.join(dir,...JOURNAL.split('/')); canonical(file);fs.writeFileSync(file,payload);
  git(root,dir,['add','--',JOURNAL]);git(root,dir,['commit','-m','CAN-Lab '+operation+' '+evt.id]);
  const M=git(root,dir,['rev-parse','HEAD']);
  requireThat(git(root,dir,['rev-list','--parents','-n','1',M])===M+' '+candidate&&git(root,dir,['diff','--name-only',candidate,M])===JOURNAL,'Management-only commit invariant',4);
  if(operation==='begin')active={...active,startCommit:M};
  const i={schema:'pais/r1-lab-intent/1',id:id(),operation,R:view.actual,C:candidate,M,cloneId:path.basename(dir),journalSha:sha(payload),next:receipt(M,sha(payload),active),eventId:evt.id,at:stamp()};
  verifyIntent(root,i);
  if(operation==='submit')requireTime(view.r.active);
  requireThat(remoteHead(root)===i.R,'Remote changed before push',4);
  atomic(intentFile(root),i); // Durable before transport. On error never discard or blindly retry.
  git(root,dir,['push','--',remote,M+':'+REF]);
  const result=finalizeIntent(root,i);
  if(alignAfter) { try { result.aligned=align(root,M); } catch(e) {result.aligned=false;result.alignmentError=e.message;} }
  return result;
}
export function init(root) {
  checkFrozenDesign(); canonical(root,true); requireThat(!exists(root),'Init refuses existing directory',2);
  requireThat(Number(process.versions.node.split('.')[0])===24,'Node 24 required',4);
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(root,'global.json'),json({sdk:{version:'10.0.100',rollForward:'latestFeature',allowPrerelease:false}}),{flag:'wx'});
  for(const d of ['authority','state','scratch'])fs.mkdirSync(path.join(root,d));
  fs.mkdirSync(path.join(root,'authority','empty-hooks'));fs.writeFileSync(path.join(root,'authority','empty.gitconfig'),'');
  fs.copyFileSync(profileFile,path.join(root,'authority','profile.json'));copyVerifier(root);
  fs.mkdirSync(path.join(root,'state','runs')); fs.mkdirSync(path.join(root,'state','dotnet-home'));fs.mkdirSync(path.join(root,'state','packages'));
  const cfg={schema:'pais/r1-lab-config/1',id:id(),root,ref:REF,designSha:DESIGN_SHA,profileSha:profileSha(),verifierSha:verifierSha(),git:executable('git')};
  atomic(statePath(root,'lab.json'),cfg);
  const remote=path.join(root,'remote.git'),work=path.join(root,'work');
  git(root,root,['init','--bare','--initial-branch=main',remote]);git(root,root,['clone','--no-local','--',remote,work]);localConfig(root,work);
  fs.mkdirSync(path.join(work,'CanLab'));fs.mkdirSync(path.join(work,'project'));
  for(const f of ['CanLab.csproj','Program.cs'])fs.copyFileSync(path.join(here,'lab',f),path.join(work,'CanLab',f));
  fs.writeFileSync(path.join(work,'.gitignore'),'bin/\nobj/\n');
  fs.writeFileSync(path.join(work,'DESIGN.md'),'# CAN-Lab\nFrozen R1 '+DESIGN_SHA+'\nFixed profile '+profileSha()+'\nLAB-1: decode ID 321 as two little-endian uint16. LAB-2: deterministic invalid-frame exit 2. Only Program.cs can change.\n');
  const payload=json(initialJournal()); fs.writeFileSync(path.join(work,...JOURNAL.split('/')),payload);
  git(root,work,['add','.']);git(root,work,['commit','-m','CAN-Lab initial incomplete project and frozen work']);git(root,work,['push','--',remote,'HEAD:'+REF]);
  const head=remoteHead(root);requireThat(head===workInfo(root).head,'Initial remote mismatch',4);save(root,receipt(head,sha(payload)));
  return {head,work:'work',state:'assigned',scope:'lab-protocol',windowsVerification:process.platform==='win32'?'not-yet-run':'unavailable'};
}
export async function authorize(root,work) {
  return withLock(root,()=>{const v=checked(root);requireThat(work===TASKS[1],'Only LAB-2 may be separately authorized');task(v.state,work,'planned');requireThat(v.r.active===null,'Another work active');requireClean(v.info,v.actual);
    return managed(root,v,'authorize',event({kind:'assign',id:work,responsible:'CAN-Lab simulated manager',boundary:'Fixed LAB-2; explicit begin required; 20 minute deadline',start:false},'owner'),{active:null,alignAfter:true});});
}
export async function begin(root,work) {
  return withLock(root,()=>{const v=checked(root);task(v.state,work,'assigned');requireThat(v.r.active===null,'Already active');requireClean(v.info,v.actual);const started=stamp();
    return managed(root,v,'begin',event({kind:'transition',id:work,action:'start',note:'Explicit managed begin; fixed 20 minute deadline'}),{active:{work,startCommit:v.actual,started,deadline:new Date(Date.parse(started)+1200000).toISOString(),lastStep:'begun',candidate:null,latestRun:null},alignAfter:true});});
}
export async function submit(root,candidate) {
  return withLock(root,async()=>{const v=checked(root),a=v.r.active;requireTime(a);task(v.state,a.work,'active');
    requireThat(a.startCommit===v.actual,'Start baseline changed',4);
    const tree=checkCandidate(root,a.startCommit,candidate,v.info.head);
    const dir=path.join(root,'scratch',id());cloneExact(root,path.join(root,'work'),dir,candidate);
    const run=id(); fs.mkdirSync(path.join(root,'state','runs',run)); const observed={...a,lastStep:'verifying',candidate,latestRun:run};save(root,receipt(v.actual,v.r.journalSha,observed));
    let evidence;
    try { evidence=await verifyCandidate(root,dir,v.authority.profile,a.work,candidate,tree,run,a.deadline); }
    catch(e){save(root,receipt(v.actual,v.r.journalSha,{...observed,lastStep:'verification-unavailable'}));throw e;}
    const latest={...observed,lastStep:evidence.passed?'verified':evidence.commands.at(-1)?.stopped?'stopped':'verification-failed'};
    save(root,receipt(v.actual,v.r.journalSha,latest));
    verifyAuthority(root);
    requireThat(evidence.passed,'Independent verification failed: '+run);
    requireTime(latest);validateEvidence(root,evidence,a.work,candidate,tree);
    return managed(root,v,'submit',event({kind:'transition',id:a.work,action:'submit',reference:'git:can-lab@'+candidate,version:candidate,note:'Real independent verification run '+run+' evidence '+sha(json(evidence))}),{candidate,clone:dir,active:{...latest,lastStep:'submitted'},alignAfter:true});});
}
export async function accept(root,work,candidate) {
  return withLock(root,()=>{const v=checked(root),a=v.r.active;const w=task(v.state,work,'submitted');
    requireTime(a);
    requireThat(a?.work===work&&a.lastStep==='submitted'&&w.submission?.version===candidate&&a.candidate===candidate&&a.latestRun,'Wrong submission/candidate');
    const evidence=read(path.join(root,'state','runs',a.latestRun,'result.json'));
    const tree=git(root,path.join(root,'remote.git'),['rev-parse',candidate+'^{tree}']);
    validateEvidence(root,evidence,work,candidate,tree);
    requireThat(w.submission.note.endsWith('evidence '+sha(json(evidence))),'Evidence digest differs');
    return managed(root,v,'accept',event({kind:'transition',id:work,action:'reviewAccept',note:'Explicit simulated experiment owner accepted exact '+candidate},'owner'),{active:null,alignAfter:true});});
}
export function status(root) {
  canonical(root);verifyAuthority(root);const r=readActive(root);let actual=null,info=null,view=null,error=null;
  try{actual=remoteHead(root);info=workInfo(root);view=readJournal(root,path.join(root,'remote.git'),actual,actual===r.expectedRemote?r.journalSha:undefined).state;}catch(e){error=e.message;}
  const intent=pending(root)?verifyIntent(root,read(intentFile(root))):null;
  let run=null;
  if(r.active?.latestRun){const p=path.join(root,'state','runs',r.active.latestRun,'result.json');if(exists(p))run=read(p);}
  const lock=exists(statePath(root,'writer.lock'))?read(statePath(root,'writer.lock')):null;
  const nextStep=error?'inspect-failure':intent?'recover':actual!==r.expectedRemote?'inspect-remote':lock?'inspect-writer':
    r.active?(Date.now()>=Date.parse(r.active.deadline)?'expired':r.active.lastStep==='submitted'?'explicit-owner-review':'continue-current-work'):
    view?.works.every(w=>w.state==='accepted')?'complete':view?.works.some(w=>w.state==='assigned')?'explicit-begin':'explicit-authorization';
  return {scope:'lab-protocol',lock,nextStep,processControl:process.platform==='win32'?'owned-job-only; verification required':'unavailable',ledgerTamperProtected:false,gitWriteIdentity:'unknown',formalSyncAuthorized:false,expectedRemote:r.expectedRemote,remote:actual,consistent:actual===r.expectedRemote&&!intent&&!error,work:info,works:view?.works.map(w=>({id:w.id,state:w.state,candidate:w.submission?.version})),active:r.active,remainingSeconds:r.active?Math.max(0,Math.floor((Date.parse(r.active.deadline)-Date.now())/1000)):null,run,intent,error,externalAI:'unmanaged; last known facts only'};
}
export async function recover(root,retryId) {
  canonical(root);verifyAuthority(root);
  const lock=statePath(root,'writer.lock');
  if(exists(lock)){
    const owner=keys(read(lock),['schema','pid','id','at'],'writer lock');
    requireThat(owner.schema==='pais/r1-lab-lock/1'&&Number.isSafeInteger(owner.pid)&&owner.pid>0&&typeof owner.id==='string'&&/^[a-f0-9-]{36}$/.test(owner.id),'Invalid lock',4);
    let dead=false;
    try{process.kill(owner.pid,0);}catch(e){dead=e.code==='ESRCH';}
    requireThat(dead,'Lock owner alive or unknown; preserve',4);
    const a=readActive(root).active;
    if(a?.lastStep==='verifying'){
      const result=path.join(root,'state','runs',a.latestRun,'result.json');
      requireThat(exists(result),'Verification process state unknown; preserve lock',4);
      const evidence=read(result);
      requireThat(Array.isArray(evidence.commands)&&evidence.commands.length&&evidence.commands.every(c=>c.confirmed&&c.activeCount===0),'Owned Job state not confirmed; preserve lock',4);
    }
    requireThat(read(lock).id===owner.id,'Lock changed',4);
    fs.renameSync(lock,statePath(root,'recovered-lock-'+owner.id+'.json'));
  }
  return withLock(root,()=>{verifyAuthority(root);const r=readActive(root),actual=remoteHead(root);if(pending(root)){
    const i=verifyIntent(root,read(intentFile(root)));
    if(actual===i.M)return {...finalizeIntent(root,i),recovered:true};
    if(actual===i.R){
      if(!retryId)return {recovered:false,state:'not-applied',id:i.id,action:'Preserve intent; no automatic retry'};
      requireThat(retryId===i.id && r.expectedRemote===i.R,'Retry requires the exact pending ID');
      const dir=path.join(root,'scratch',i.cloneId);
      inspectRepo(root,dir);
      const old=readJournal(root,path.join(root,'remote.git'),i.R,r.journalSha);
      const view=readJournal(root,dir,i.M,i.journalSha);
      const evt=view.j.entries.at(-1);
      requireThat(evt.id===i.eventId && json(extend(old.j,evt))===json(view.j),'Retry M2 mismatch',4);
      const action={begin:'start',authorize:'assign',submit:'submit',accept:'reviewAccept'}[i.operation];
      requireThat((evt.command.action??evt.command.kind)===action,'Retry action mismatch',4);
      requireThat(git(root,dir,['rev-list','--parents','-n','1',i.M])===i.M+' '+i.C &&
        git(root,dir,['diff','--name-only',i.C,i.M])===JOURNAL,'Retry commit mismatch',4);
      const info=workInfo(root);
      if(i.operation==='submit'||i.operation==='accept'){
        const a=r.active;
        requireTime(a);
        requireThat(a.work===evt.command.id && a.latestRun && a.candidate,'Invalid retry evidence');
        if(i.operation==='submit'){
          requireThat(i.C===a.candidate&&i.C===evt.command.version&&a.startCommit===i.R,'Candidate changed');
          checkCandidate(root,i.R,i.C,info.head);
        }else requireThat(i.C===i.R,'Unexpected acceptance parent');
        const ev=read(path.join(root,'state','runs',a.latestRun,'result.json'));
        validateEvidence(root,ev,a.work,a.candidate,git(root,dir,['rev-parse',a.candidate+'^{tree}']));
        const submission=task(i.operation==='submit'?view.state:old.state,a.work,'submitted').submission;
        requireThat(submission.version===a.candidate&&submission.note.endsWith('evidence '+sha(json(ev))),'Evidence mismatch');
      }else{
        requireClean(info,i.R);
        requireThat(i.C===i.R,'Unexpected management parent');
        if(i.operation==='begin')requireTime(i.next.active);
      }
      requireThat(remoteHead(root)===i.R,'Remote changed before retry',4);
      const marker=statePath(root,'retry-'+i.id+'.json');
      requireThat(!exists(marker),'Retry already used');
      fs.writeFileSync(marker,json({id:i.id,at:stamp(),M:i.M}),{flag:'wx'});
      git(root,dir,['push','--',path.join(root,'remote.git'),i.M+':'+REF]);
      return {...finalizeIntent(root,i),recovered:true,retried:true};
    }
    throw new LabError('Unknown remote state; preserve intent',4);
  }requireThat(!retryId,'No pending intent to retry');requireThat(actual===r.expectedRemote,'Unexpected remote; preserve',4);
  const v=checked(root);return {head:actual,aligned:!v.info.dirty&&align(root,actual),state:v.r.active?.lastStep??'idle'};});
}
export async function stop(root,run) {
  verifyAuthority(root); requireThat(/^[a-f0-9-]{36}$/.test(run),'Invalid run id',2);
  const a=readActive(root).active;requireThat(a?.latestRun===run&&a.lastStep==='verifying','No matching managed run');
  const dir=path.join(root,'state','runs',run);canonical(dir);const result=path.join(dir,'result.json');requireThat(!exists(result),'Run already finished');
  const marker=path.join(dir,'stop'); try{fs.writeFileSync(marker,'stop\n',{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;}
  const until=performance.now()+7000;
  while(performance.now()<until){
    if(exists(result)){
      const outcome=read(result);
      const last=outcome.commands?.at(-1);
      if(outcome.id===run && !outcome.passed && last?.stopped && last.confirmed && last.activeCount===0)
        return {run,requested:true,stopped:true,activeCount:0};
      throw new LabError('Run ended without confirmed managed stop; inspect result',4);
    }
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  throw new LabError('Stop requested; no confirmed Job exit yet. Inspect status',4);
}
