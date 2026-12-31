import {privateHome} from './hint.mjs';
import {discoverWork} from './work.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {atomic,keys,read as readFile,sha,strictJson,withLock} from '../workflow/state.mjs';
import {check,validId} from '../continuity/repository.mjs';
import {targetHead} from '../evidence/attempt.mjs';
import {select,restoreReceipt,resolve} from '../methods/compat.mjs';
import {advance,authenticate,repository, catalogPath} from '../methods/release.mjs';
import {approved,identity,snapshot,filesAt,discover,matches} from './source.mjs';

const index='channels/stable.json';
const file=dir=>path.join(dir,'state','entry.json');
const JSONhash=data=>sha(JSON.stringify(data));
const slot=r=>JSONhash([r.account,r.repoId,r.ref,r.product,r.directory]);
const stop=reason=>({reason,methods:[],readOnly:true,writeAuthorized:false,formalSyncAuthorized:false});
export function initialize(dir,projectKey,releaseKey){
  privateHome(dir);
  check(identity(projectKey)!==identity(releaseKey),'key-reuse');
  fs.mkdirSync(path.join(dir,'state'),{mode:0o700});
  const state={schema:1,project:identity(projectKey),publisher:identity(releaseKey),
    approvals:{},channel:null,works:{}};
  fs.writeFileSync(file(dir),JSON.stringify({state,checksum:JSONhash(state)})+'\n',{flag:'wx',mode:0o600});
}

// In production this reads only the configured public repository. Labs supply a separate immutable fixture.
export async function published(read,key){
  const t={repo:repository,repoId:1478730581,branch:'main',login:'',userId:null};
  const commit=await targetHead(read,t);
  const pointer=(await filesAt(read,repository,commit,[index]))[index];
  const data=authenticate(pointer,key);
  const text=(await filesAt(read,repository,data.commit,[catalogPath]))[catalogPath];
  check(await targetHead(read,t)===commit,'channel-changed');
  return {pointer,text};
}
function verifyRelease(bundle,key,previous=null){
  keys(bundle,['pointer','text'],'signed-release');
  return advance(previous,{pointer:bundle.pointer,publicKey:key,
    read:(repo,commit,path)=>({repo,commit,path,text:bundle.text})});
}
function offlineBinding(r,a){
  const {account,repoId,ref,directory,product,isolated}=r;
  const scope={account,repoId,ref,directory,product,isolated};
  const {binding}=resolve(scope,a.observation,[{...scope,ref:r.source,commit:a.summary.from,
    file:r.entry,decision:a.decision,current:true,authorized:true,mappingVerified:r.ref!==r.source,independentContract:isolated}]);
  check(binding,'no-offline-binding');
  return {binding,scope,summary:a.summary};
}
function validWork(w){
  check(w && validId(w.id)&&validId(w.revision)&&validId(w.task)&&['new','resume','review','rework'].includes(w.phase)
    &&w.confirmed===true &&w.conflict===false &&typeof w.anchor==='string'&&w.anchor.length>=6&&w.anchor.length<500
    &&!/[\r\n]/.test(w.anchor),'unconfirmed-work');
}
function decodeTransfer(imported){
  if(imported===undefined)return null;
  const {text,expectedDigest}=imported;
  check(typeof text==='string'&&sha(text)===expectedDigest,'wrong-transfer');
  return keys(strictJson(text),['scope','original','receipt','digest'],'transfer');
}
function write(dir,state){
  check(Buffer.byteLength(JSON.stringify(state,null,2))<1900000,'cache-full');
  atomic(file(dir),{state,checksum:JSONhash(state)});
}

async function operate({dir,approval,projectKey,releaseKey,read,cwd,work,online=true,channel,transfer,request}){
  const r=approved(approval,projectKey);
  const {state,checksum}=keys(readFile(file(dir)),['state','checksum'],'cache');
  check(JSONhash(state)===checksum,'cache-corrupt');
  const s=keys(state,['schema','project','publisher','approvals','channel','works'],'entry-cache');
  check(s.schema===1&&s.project===identity(projectKey)&&s.publisher===identity(releaseKey)&&s.project!==s.publisher,
    'wrong-trust');
  const key=slot(r), prior=s.approvals[key], stamp=sha(approval);
  if(prior){
    const old=approved(prior.approval,projectKey);
    check(slot(old)===key && (r.sequence>old.sequence || (r.sequence===old.sequence && stamp===sha(prior.approval))),
      'stale-approval');
  }
  if(!r.enabled){
    s.approvals[key]={approval}; write(dir,s); return stop('disabled');
  }
  check(typeof online==='boolean','invalid-connectivity');
  if(!online)check(prior?.summary&&stamp===sha(prior.approval)&&!transfer,'no-offline-anchor');
  if(!online&&cwd){
    const here=discover(cwd);
    check(matches(r,here),'wrong-workspace');
    check(!here.dirty && here.oid===prior.summary.oid,'local-differences');
  }
  if(online&&prior?.retired&&stamp===sha(prior.approval))return stop('decision-retired');
  let view;
  if(online){
    s.approvals[key]={approval};write(dir,s);
    try{view=await snapshot(r,read,cwd);}
    catch(error){
      // A removed declaration must not spring back after a branch revert.
      if(['decision-missing','not-compatible','not-regular-document'].includes(error.reason)){
        s.approvals[key]={approval,retired:true};write(dir,s);
      }else if(!error.reason&&prior?.summary&&stamp===sha(prior.approval)){
        s.approvals[key]=prior;write(dir,s);
      }
      throw error;
    }
  }else view=offlineBinding(r,prior);
  const {scope,binding,summary}=view;
  const output={...stop('located'),summary,freshness:online?'checked':'last-known'};
  let recorded=false;
  if(!work && online){
    try{ work=discoverWork(r,view.docs,request); }
    catch(error){return {...output,reason:error.reason??'unknown-work'};}
    if(work){
      recorded=true;
      if(work.state==='active' && request?.confirmedNew===work.id && request.revision===work.revision)work.phase='new';
    }
  }
  if(!work&&!online)work=prior.work;
  if(!work)return output;
  output.work={id:work.id,revision:work.revision,task:work.task,state:work.state};
  if(request?.id && request.id!==work.id)return {...output,reason:'wrong-work'};
  if(!work.confirmed)return {...output,reason:'inactive-work'};
  validWork(work);
  check(r.paths.includes(work.document),'unknown-anchor');
  if(online&&!recorded)check(view.docs[work.document].split(/\r?\n/).filter(x=>x===work.anchor).length===1,'work-changed');
  const anchor=JSONhash([work.document,work.anchor]);
  const id=JSONhash([key,work.id,work.revision]);
  const local=s.works[id], incoming=decodeTransfer(transfer);
  if(incoming&&local?.packet)check(JSONhash(incoming)===JSONhash(local.packet),'concurrent-receipts');
  const packet=local?.packet??incoming;
  if(local)check(local.anchor===anchor,'anchor-changed');
  if(!online)check(local,'unknown-offline-work');
  if(summary.local!=='unknown'&&(!summary.local.aligned||summary.local.dirty))
    return {...output,reason:'local-differences'};
  if(local&&!packet&&work.phase==='new')work={...work,phase:'resume'};
  if(online&&!packet&&work.phase!=='new'&&!local){
    s.works[id]={anchor};write(dir,s); // observed history cannot later become a first use
  }
  if(online){
    const {decision,observation}=view;
    s.approvals[key]={approval,summary,decision,observation,...(recorded?{work}:{})};
  }
  const previous=s.channel===null?null:verifyRelease(s.channel,releaseKey);
  let current=previous;
  if(online){
    try {
      const bundle=channel?await channel():await published(read,releaseKey);
      current=verifyRelease(bundle,releaseKey,previous);
      s.channel=bundle;
    } catch {write(dir,s);return {...output,reason:'channel-unverified'};}
    write(dir,s);
  }
  check(current,'missing-release');
  if(packet)check(packet.scope===JSONhash([id,anchor]),'wrong-work');
  const fixed=packet?verifyRelease(packet.original,releaseKey):null;
  const receipt=packet?restoreReceipt(packet.receipt,packet.digest):null;
  check(!packet||receipt,'invalid-prior');
  const w={...work,...scope,authorized:true};
  if(packet && w.phase==='new')w.phase='resume';
  const result=select({binding,work:w,current,prior:receipt,fixed,online});
  if(!result.receipt)return {...output,reason:result.reason};
  const saved=packet??{scope:JSONhash([id,anchor]),original:s.channel,
    receipt:JSON.stringify(result.receipt),digest:result.receiptDigest};
  if(!local?.packet){
    check(online,'offline-first');
    s.works[id]={packet:saved,anchor};write(dir,s);
  }
  return {...output,reason:result.reason,methods:result.methods,removed:result.removed,
    currentSequence:current.sequence,
    selectedSequence:fixed?.sequence??current.sequence,receiptDigest:result.receiptDigest,
    transfer:{text:JSON.stringify(saved),digest:JSONhash(saved)}};
}

export async function connect(input){
  try {
    privateHome(input.dir);
    if(input.cwd){
      const {root}=discover(input.cwd);
      const relative=path.relative(root,input.dir);
      check(relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative),'cache-in-workspace');
    }
    const result=await withLock(input.dir,()=>operate(input));
    const next=result.freshness==='last-known'?'沿用历史，联网后复核原件和撤回状态。':
      result.reason==='local-differences'?'保留本地修改，核对与共享版本的差异。':
      result.reason==='choose-work'?'按现有任务标识区分并行工作。':
      result.receiptDigest?'按项目原件继续，核对受测版本及尚缺证据。':
      '沿用项目原有决定，不补选方法或推定授权。';
    return {...result,next};
  } catch(e) {
    return stop(e.reason??'unavailable');
  }
}
