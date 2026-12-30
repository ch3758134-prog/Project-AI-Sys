// Trusted-host API. Neither a checked-out repository nor an exported packet
// supplies the grant, credentials, allowed peer paths or a transport.
import fs from 'node:fs';
import path from 'node:path';
import {atomic,canonical,exists,read,fullSha,hash,json,sha,strictJson,stamp} from '../workflow/state.mjs';
import {append,sameHistory} from '../../desktop/src/shared/management.ts';
import {check,validId,safePath} from '../continuity/repository.mjs';
import {itemPath,itemRecord} from '../continuity/read-history.mjs';
import {digest,journal,fixedSource} from './collect.mjs';

const equal=(a,b)=>digest(a)===digest(b);
const verbs=['submit','accept','return','deliver'];
const positive=n=>Number.isSafeInteger(n)&&n>0;
const unique=a=>Array.isArray(a)&&a.length<=128&&new Set(a).size===a.length;
const parse=b=>strictJson(new TextDecoder('utf8',{fatal:true}).decode(b));
const root='project/verification/items/';
const ref=(p)=>'https://github.com/'+p.repo+'/commit/'+p.candidate;
const issue=(p)=>itemPath(p.work,p.submission);
function identity(x,p){
  check(['userId','ownerId','repoId'].every(k=>positive(p[k])&&p[k]===x[k])&&
    ['login','repo','branch'].every(k=>p[k]===x[k])&&validId(p.login)&&
    p.repo.split('/').length===2&&p.repo.split('/').every(validId)&&
    p.branch==='main'&&fullSha(x.head),'identity');
  return x.head;
}
async function snapshot(host,oid){
  const s=await host.snapshot(oid);
  check(s.oid===oid&&fullSha(oid)&&fullSha(s.tree)&&fullSha(s.parent)&&unique(s.paths)&&
    s.paths.length&&s.paths.every(safePath),'lineage');
  return s;
}
async function history(host,from,to){
  const out=[];
  while(to!==from){
    check(out.length<64,'history-limit');
    const s=await snapshot(host,to);out.push(s);to=s.parent;
  }
  return out.reverse();
}
function validatePolicy(p){
  check(issue(p)&&fullSha(p.candidate)&&fullSha(p.base)&&fullSha(p.head)&&hash(p.contract)&&
    hash(p.baseline)&&unique(p.files)&&p.files.length&&unique(p.inputs)&&unique(p.independent)&&
    [...p.files,...p.inputs,...p.independent].every(safePath)&&p.files.every(n=>!n.startsWith(root)&&n!==journal)&&
    p.independent.every(n=>n!==journal&&!p.files.includes(n)&&!p.inputs.includes(n)),'policy');
}
async function evidence(host,p){
  validatePolicy(p);
  const s=await snapshot(host,p.candidate),raw=await host.file(p.candidate,journal);
  check(s.parent===p.base&&sha(raw)===p.baseline&&sha(await host.file(p.base,journal))===p.baseline&&
    equal([...s.paths].sort(),[...p.files].sort()),'candidate-scope');
  const source=fixedSource(raw,p),w=source.w;
  check(source.eligible&&source.rule.allowedPaths.includes(root+p.work+'/**')&&
    source.rule.allowedPaths.includes(journal)&&p.files.every(n=>source.rule.allowedPaths.includes(n)),'scope');
  const design=source.rule.designFiles;
  check(design.length>0&&design.every(x=>safePath(x.path)&&hash(x.sha256)),'design');
  const inputs=[...new Set([...design.map(x=>x.path),...p.inputs])].sort();
  check(!inputs.some(n=>p.independent.includes(n)||p.files.includes(n)),'protected-input');
  const files=[];
  for(const n of [...p.files].sort())files.push({path:n,sha256:sha(await host.file(p.candidate,n))});
  const fixed=[];
  for(const n of inputs){
    const value=sha(await host.file(p.candidate,n));
    check(!p.independent.includes(n)&&design.every(x=>x.path!==n||value===x.sha256),'design-changed');
    fixed.push({path:n,sha256:value});
  }
  const result=await host.verifyCandidate(p.candidate);
  check(result.passed===true&&result.oid===p.candidate&&positive(result.run)&&positive(result.number)&&
    hash(result.original)&&equal(result.checks,source.rule.acceptanceIds),'verification');
  const proof={schema:'pais/fixed/1',repo:p.repo,repoId:p.repoId,branch:p.branch,work:p.work,
    candidate:p.candidate,tree:s.tree,requirements:sha(w.requirements),contract:p.contract,baseline:p.baseline,
    dependencies:w.dependsOn.map(id=>[id,source.s.works.find(x=>x.id===id).acceptance]),
    files,inputs:fixed,independent:digest([...p.independent].sort()),run:result.run,number:result.number,
    checks:result.checks,original:result.original};
  return {proof,source};
}

export async function assess(host,p){
  const {proof,source}=await evidence(host,p);
  const seal=digest(proof),index=issue(p);
  let last=source,submission,acceptance,delivered,record;
  const protectedIds=new Set([p.work,...source.w.dependsOn]);
  for(const id of protectedIds)for(const parent of source.s.works.find(w=>w.id===id).dependsOn)protectedIds.add(parent);
  for(const s of await history(host,p.candidate,p.head)){
    const local=s.paths.includes(index),changed=s.paths.includes(journal);
    const other=s.paths.filter(n=>n!==journal&&n!==index);
    // A later projection/report must not strand a previously submitted item.
    // Only a separate, independently pinned, management-only commit qualifies.
    const secondary=other.filter(n=>!p.independent.includes(n)&&
      !(/^project\/verification\/items\/[a-z0-9_-]+\/[a-z0-9_-]+\.json$/.test(n)&&!n.startsWith(root+p.work+'/')));
    if(secondary.length){
      check(submission&&!local&&!changed&&secondary.length===s.paths.length&&
        secondary.every(n=>/^(?:AGENTS\.md|project\/(?:STATUS\.md|INDEX\.md|PROJECT_VIEW\.json|verification\/[\w.-]+\.md))$/.test(n)&&
          source.rule.allowedPaths.includes(n)&&!proof.inputs.some(x=>x.path===n)&&!p.files.includes(n))&&
        await host.materialsVerified?.(s.oid,secondary)===true&&await host.managementVerified(s.oid)===true,'related-change');
    }
    const next=changed?fixedSource(await host.file(s.oid,journal),p):last;
    check(sameHistory(last.j,next.j)&&source.w.requirements===next.w.requirements&&
      proof.dependencies.every(([id,event])=>next.s.works.find(w=>w.id===id)?.acceptance===event),'prerequisite');
    const added=next.j.entries.slice(last.j.entries.length);
    check(!changed||added.length,'empty-journal');
    for(const {command:c} of added){
      check(c.kind==='transition'&&(c.id===p.work?local:!protectedIds.has(c.id)),'related-event');
    }
    if(local){
      check(!other.length&&!delivered&&added.every(e=>e.command.id===p.work),'mixed');
      const value=parse(await host.file(s.oid,index)),item=itemRecord(await host.file(s.oid,index),next,next.w);
      check(item?.stamp===seal&&value.submission===p.submission&&equal(value.proof,proof),'record');
      const actions=added.map(e=>e.command.action);
      if(!submission){
        check(equal(actions,['submit'])&&item.status==='submitted'&&next.w.submission.id===p.submission,'submission');
        submission=s.oid;
      }else if(!acceptance){
        check(equal(actions,['review','accept'])&&item.status==='accepted'&&value.submittedAt===submission&&
          !value.delivery&&next.j.entries.at(-1).id===value.acceptance,'acceptance');
        acceptance=s.oid;
      }else{
        check(!changed&&item.delivered&&item.accepted===acceptance&&
          equal({...record,delivery:value.delivery},value),'delivery');
        delivered=s.oid;
      }
      record=value;
    }
    last=next;
  }
  return {proof,stamp:seal,index,record,submission,acceptance,delivered,source:last};
}

// The caller selects one private directory per repository ID and target ref.
// The lock is short-lived. No UI, model, clone or receipt can issue a grant.
export function parallel(dir,host){
  canonical(dir);
  const file=path.join(dir,'parallel.json'),lock=path.join(dir,'parallel.lock');
  const state=()=>exists(file)?read(file):{pending:null,done:[]};
  async function locked(fn){
    const fd=fs.openSync(lock,'wx',0o600);
    try{
      const s=state();check(Array.isArray(s.done)&&Object.hasOwn(s,'pending'),'ledger');
      return await fn(s);
    }finally{fs.closeSync(fd);fs.unlinkSync(lock);}
  }
  async function confirm(s){
    const q=s.pending;check(q,'no-pending');
    const tip=identity(await host.identity(),q.identity);
    const first=(await history(host,q.parent,tip))[0];
    check(first&&equal([...first.paths].sort(),Object.keys(q.files).sort()),'unknown');
    for(const [n,d] of Object.entries(q.files))
      check(sha(await host.file(first.oid,n))===d,'other-commit');
    const receipt={...q,commit:first.oid,observedAt:stamp()};
    s.done.push(receipt);s.pending=null;atomic(file,s);return receipt;
  }
  async function perform(s,action){
    check(!s.pending&&verbs.includes(action),'pending-or-invalid');
    const p=structuredClone(await host.permit());
    async function guard(){
      check(equal(p,await host.permit())&&p.enabled===true&&p.mode==='internal'&&p.target==='repository'&&
        p.action===action&&positive(p.epoch)&&validId(p.operation)&&/^[a-z0-9][a-z0-9_-]{0,74}$/.test(p.operation)&&
        Date.parse(p.expires)>Date.now()&&!exists(path.join(dir,'STOP'))&&
        identity(await host.identity(),p)===p.head,'no-permit-or-moved');
    }
    await guard();
    const key=digest([p.repoId,p.branch,p.work,p.submission,action]);
    check(!s.done.some(x=>x.key===key||x.operation===p.operation),'duplicate');
    const a=await assess(host,p);
    const {stamp:seal,proof,index,source}=a;
    check(!a.delivered,'already-delivered');
    let j=source.j,record;
    const event=(verb,note,extra={})=>{
      const id=verb==='submit'?p.submission:p.operation+'-'+verb;
      j=append(j,j.entries.length,{id,at:stamp(),actor:{name:'PAIS-MGR',role:'manager'},
        command:{kind:'transition',action:verb,id:p.work,note,...extra}});
      return id;
    };
    if(action==='submit'){
      const start=j.entries.findLast(x=>x.command.id===p.work&&(x.command.action==='start'||x.command.kind==='assign'&&x.command.start));
      check(start&&Date.parse(start.at)<=Date.now()&&Date.parse(start.at)+source.rule.budget.totalMinutes*60000>Date.now(),'budget');
      check(!a.submission&&source.eligible&&await host.absent(p.head,index)===true,'wrong-state');
      record={schema:'pais/item/1',proof,stamp:seal,submission:event('submit','Fixed submission '+seal,
        {version:p.candidate,reference:ref(p)})};
    }else{
      const delivery=action==='deliver',prior=delivery?a.acceptance:a.submission;
      check(prior&&(delivery?source.valid(p.work):!a.acceptance&&source.w.state==='submitted'),'wrong-state');
      const prev=s.done.find(x=>x.commit===prior&&x.stamp===seal&&x.action===(delivery?'accept':'submit'));
      check(prev&&prev.identity.repoId===p.repoId&&prev.identity.branch===p.branch&&
        prev.files[index]===sha(await host.file(prior,index))&&prev.files[journal]===sha(await host.file(prior,journal)),'prior');
      check(await host.managementVerified(prior)===true,'management');
      check(equal(p.decision,{work:p.work,repo:p.repo,branch:p.branch,candidate:p.candidate,
        submission:p.submission,prior,stamp:seal,action,target:p.target}),'decision');
      record={...a.record};
      if(delivery)record.delivery={candidate:p.candidate,acceptedAt:prior,operation:p.operation,stamp:seal,target:p.target,at:stamp()};
      else{
        record.submittedAt=prior;
        event('review','Independent review '+seal);
        const id=event(action,'Owner '+action+' '+seal+' '+prior);
        if(action==='accept')record.acceptance=id;
        else record.returned=id;
      }
    }
    const files={[index]:json(record)};
    if(action!=='deliver')files[journal]=json(j);
    check(Buffer.byteLength(files[index])<=262144&&sameHistory(source.j,j)&&
      (await assess(host,p)).stamp===seal,'changed');
    await guard();
    const {userId,ownerId,repoId,login,branch,repo}=p;
    s.pending={key,identity:{userId,ownerId,repoId,login,branch,repo},operation:p.operation,
      action,parent:p.head,stamp:seal,files:Object.fromEntries(Object.entries(files).map(([n,v])=>[n,sha(v)]))};
    atomic(file,s);
    // A changed ref before transport starts is a known non-send. Once the
    // transport is invoked, ambiguous outcomes must instead be reconciled.
    try{await guard();}catch(e){s.pending=null;atomic(file,s);throw e;}
    await host.commit({parent:p.head,files,message:'Internal '+action+' '+p.operation});
    return confirm(s);
  }
  return {inspect:state,perform:action=>locked(s=>perform(s,action)),reconcile:()=>locked(confirm)};
}
