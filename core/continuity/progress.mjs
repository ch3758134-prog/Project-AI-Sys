import {sourceAt,unchangedSources,allowUnmanagedLab} from './intake.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {parseJournal,replay} from '../../desktop/src/shared/management.ts';
import {gate} from '../evidence/gate.mjs';
import {JOURNAL} from '../workflow/git.mjs';
import {strictJson,fullSha,hash,atomic,exists,read,sha,canonical} from '../workflow/state.mjs';
import {check,split0,transport,safePath} from './repository.mjs';

export const at=(c,key)=>path.join(c.dir,key+'.json');
export const local=(c,key)=>exists(at(c,key))?read(at(c,key)):null;
export const store=(c,key,data)=>atomic(at(c,key),data);
export const branch=c=>c.g('rev-parse','--symbolic-full-name','HEAD');
export function dirty(c){
  const rows=split0(c.run(['status','--porcelain=v1','-z','--no-renames','--ignored=matching','-uall']));
  const d={staged:0,modified:0,untracked:0,ignored:0,conflict:0};
  for(const line of rows){
    const xy=line.slice(0,2);
    if(xy==='??')d.untracked++;
    else if(xy==='!!')d.ignored++;
    else if(xy.includes('U')||['AA','DD'].includes(xy))d.conflict++;
    else {if(xy[0]!==' ')d.staged++;if(xy[1]!==' ')d.modified++;}
  }
  return d;
}
function blob(c,oid,name){
  check(fullSha(oid),'invalid-source');
  const info=c.g('ls-tree',oid,'--',name);
  if(!info)return null;
  check(/^100(644|755) blob /.test(info),'invalid-entry-type');
  return c.run(['cat-file','blob',oid+':'+name],{bytes:true});
}
export function management(c,p,oid){
  const source=sourceAt(c,p,oid);
  if(source.kind==='not-found-at-known-paths')return null;
  const {kind,found,digest,j,w,eligible,valid}=source;
  if(kind!=='canonical')return {kind,found,digest,eligible:false,workState:'unknown',accepted:null};
  let accepted=null;
  if(w?.state==='accepted'&&valid(w.id)){
    const v=w.submission?.version;
    if(fullSha(v)&&w.submission.reference==='https://github.com/'+p.repo+'/commit/'+v&&c.ancestor(v,oid))
      accepted={candidate:v,event:w.acceptance,scope:'source-record-only',packageVerified:false};
  }
  return {kind,digest,events:j.entries.length,workState:w?.state??'unknown',eligible,
    next:w?.progress?.next??w?.note??null,accepted};
}

export function snapshot(c,p,oid){
  const m=management(c,p,oid);
  const entry=p.entry&&blob(c,oid,p.entry);
  const subject=c.g('show','--no-show-signature','-s','--format=%s',oid).slice(0,180);
  return {oid,subject,management:m,entry:entry?{path:p.entry,sha256:sha(entry)}:null,
    context:m?(m.kind==='canonical'?'M2':'check-source'):entry?'read-entry':'missing'};
}
export function openWindow(c,p){
  check(p.mode==='develop'&&Date.now()<Date.parse(p.until),'read-only-or-expired');
  check(branch(c)===p.ref,'wrong-branch');
  check(!local(c,'halt'),'work-stopped');
}
export function begin(c,p,expected){
  openWindow(c,p);
  const intent=local(c,'intent');
  check(!intent||intent.closed,'pending-write');
  const oid=transport(c,p).remote(p.ref);
  check(oid===expected&&c.ancestor(oid,c.head()),'align-before-begin');
  unchangedSources(c,oid,c.head());
  checkAssignment(c,p,oid);
  const snap=snapshot(c,p,oid);
  check(snap.management?snap.management.eligible:snap.context==='read-entry','work-not-active-or-missing');
  check(!local(c,'begin'),'already-started');
  const session={base:oid,work:p.work,until:p.until,started:new Date().toISOString()};
  store(c,'begin',session);return session;
}

function relation(c,a,b){
  if(!b)return 'unknown';
  if(a===b)return 'equal';
  if(c.ancestor(a,b))return 'behind';
  return c.ancestor(b,a)?'ahead':'diverged';
}
export function status(c,p,online){
  const h=c.head(),changes=dirty(c),previous=local(c,'observed');
  const oid=online?transport(c,p).remote(p.ref):previous?.oid;
  const snap=oid?snapshot(c,p,oid):null;
  const intent=local(c,'intent'),allowed=local(c,'hook-check');
  const receipt=local(c,'saved');
  const origin=!oid?'unknown':receipt?.oid===oid?'read-back':
    allowed?.oid===oid?'hook-checked':previous?.oid===oid?previous.origin:'needs-reconciliation';
  if(online)store(c,'observed',{oid,origin,at:new Date().toISOString()});
  const comparison=relation(c,h,oid);
  const pending=!!intent&&!intent.closed;
  const saved=online&&['equal','behind'].includes(comparison);
  const stop=local(c,'halt')?.reason??(Date.now()>=Date.parse(p.until)?'expired':null);
  const remaining=changes.staged+changes.modified+changes.untracked+changes.conflict;
  const next=pending?'reconcile':branch(c)!==p.ref?'check-branch':
    !online?'resume':comparison==='diverged'?'preserve-and-compare':
    comparison==='behind'?(remaining?'preserve-and-compare':'align-before-work'):
    !snap||snap.context==='missing'?'recover-context':stop||p.mode==='observe'?'observe-only':
    snap.management&&!snap.management.eligible?'check-work-state':
    origin==='needs-reconciliation'?'check-external-changes':'check-authorization';
  const last=local(c,'review');
  const verification=!last?'unknown':!online?'offline-history':last.candidate!==oid?'different-commit':
    Date.now()>=Date.parse(last.expires)?'expired':'previously-checked-reverify-before-submit';
  return {verification,lastReview:last,product:p.product,work:p.work,repo:p.repo,ref:p.ref,branch:branch(c),head:h,changes,comparison,
    remote:snap,online,lastObserved:local(c,'observed')?.at??null,origin,pending,stop,next,
    saved:!online?'unknown':saved?remaining?'partial':'commit-confirmed':'local-differences',
    ignoredExcluded:true,otherDevicesUnpublished:'unknown',environment:'not-checked',formalSyncAuthorized:false};
}

// Treat current authority, proof bytes and Git objects as separate inputs.
// A submit result is a proposal, not an owner transition.
export function review(c,p,mode,copy,dir,pin,actor,oid){
  openWindow(c,p);
  check(p.ref==='refs/heads/main'&&fullSha(oid)&&hash(pin),'unsupported-review-or-pin');
  check(canonical(copy)!==c.root&&canonical(dir)!==c.root,'separate-verifier-copy-required');
  const intent=local(c,'intent');check(!intent||intent.closed,'pending-write');
  const net=transport(c,p);
  const remote=net.remote(p.ref);
  check(c.ancestor(oid,remote),'candidate-not-saved');
  const session=local(c,'begin');
  check(session?.work===p.work&&session.until===p.until,'begin-required');
  const m=management(c,p,remote);
  if(m?.kind==='canonical')check(m.digest===sha(fs.readFileSync(canonical(path.join(dir,'journal.json')))),'stale-authority');
  unchangedSources(c,session.base,remote);
  unchangedSources(c,session.base,oid);
  checkAssignment(c,p,remote);
  check(m?.kind==='canonical','stale-authority');
  const result=gate('review',copy,dir,pin,actor,oid);
  check(result.work===p.work&&result.candidate===oid&&result.reviewEligible&&
    result.tree===c.g('rev-parse',oid+'^{tree}'),'wrong-reviewed-work');
  check(net.remote(p.ref)===remote&&Date.now()<Date.parse(result.expires),'review-stale');
  openWindow(c,p);
  store(c,'review',{candidate:oid,seal:result.seal,expires:result.expires,at:new Date().toISOString()});
  if(mode==='verify')return result;
  check(m.eligible&&result.state==='active'&&remote===oid,'not-current-active-candidate');
  return {proposal:{kind:'transition',id:p.work,action:'submit',version:oid,
    reference:'https://github.com/'+p.repo+'/commit/'+oid,note:'Reviewed evidence '+result.seal},
    proof:result.refs,formalSyncAuthorized:false,accepted:false};
}

// A local request cannot widen the scope or duration of a structural M2 assignment.
export function checkAssignment(c,p,oid){
  const started=local(c,'begin');
  if(started){
    unchangedSources(c,started.base,c.head());
    if(oid!==started.base&&oid!==c.head())unchangedSources(c,started.base,oid);
  }
  const m=management(c,p,oid);
  if(!m)return allowUnmanagedLab(c,p,oid);
  check(m.eligible,'work-no-longer-active');
  const j=parseJournal(strictJson(blob(c,oid,JOURNAL).toString('utf8')));
  const state=replay(j),w=state.works.find(x=>x.id===p.work);
  const parts=w.requirements.split('PAIS_DESIGN_CONTRACT_V1:');
  check(parts.length===2,'missing-design-contract');
  const spec=strictJson(parts[1]),decision=state.decisions.find(d=>d.id===spec.designDecisionId);
  const start=j.entries.findLast(e=>e.command.id===p.work&&
    ((e.command.kind==='transition'&&e.command.action==='start')||(e.command.kind==='assign'&&e.command.start)));
  check(spec.schema==='pais/design-contract/1'&&spec.workId===w.id&&spec.goalId===w.goalId&&
    spec.repository?.fullName===p.repo&&spec.repository.ref===p.ref&&spec.repository.host==='github.com'&&
    spec.startWhen?.kind==='explicit-authorization'&&spec.classification==='structural'&&
    decision?.state==='approved'&&decision.resolutionEvent.order<=j.entries.findIndex(e=>e.id===w.id)&&
    JSON.stringify(spec.reviewChecks)==='["D01","D02","D03","D04","D05","D06","D07","D08","D09"]','unapproved-design');
  const minutes=spec.budget?.totalMinutes;
  check(start&&Date.parse(start.at)<=Date.now()&&Number.isSafeInteger(minutes)&&minutes>0&&minutes<=10080&&
    Date.parse(p.until)<=Date.parse(start.at)+minutes*60000,'work-budget');
  check(Array.isArray(spec.designFiles)&&spec.designFiles.length>0&&spec.designFiles.every(f=>{
    if(!safePath(f.path)||!hash(f.sha256))return false;
    const bytes=blob(c,oid,f.path);
    return bytes!==null&&sha(bytes)===f.sha256&&
      !p.paths.some(x=>x.endsWith('/')?f.path.startsWith(x):x===f.path);
  }),'design-unavailable-or-writable');
  check(p.paths.every(x=>spec.allowedPaths.some(a=>a.endsWith('/**')?
    x.startsWith(a.slice(0,-2)):x===a)),'wider-than-assigned');
}
