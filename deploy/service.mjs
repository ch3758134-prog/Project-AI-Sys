import fs from 'node:fs';
import path from 'node:path';
import {generateKeyPairSync,createPrivateKey,createPublicKey,sign,verify} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {check,validId} from '../core/continuity/repository.mjs';
import {read,exists,atomic,sha,fullSha,withLock} from '../core/workflow/state.mjs';
import {privateHome} from '../core/entry/hint.mjs';
import {approved,snapshot} from '../core/entry/source.mjs';
import {cached,recoverRoutes,approveRoutes} from './scope.mjs';
import {hub,vault,publicSource} from './registry.mjs';
import {inspect,files,trustFor,stage,anchor,setup,settings,activate,runtime,seal,active} from './release.mjs';

const keyPath=dir=>path.join(dir,'signer.json');
const paths=[...files,'methods/catalog.json'];
const release='release.json';
const src=(api,commit)=>publicSource(api,commit,paths);
const pair=()=>generateKeyPairSync('ed25519');
const encoded=k=>k.export({format:'der',type:'pkcs8'}).toString('base64');
const decode=s=>createPrivateKey({key:Buffer.from(s,'base64'),type:'pkcs8',format:'der'});
// Windows CurrentUser DPAPI. No private data in command line, environment or diagnostics.
export function protect(text,open=false){
  check(process.platform==='win32','publisher-requires-windows');
  const exe=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
  const op=open?'Unprotect':'Protect';
  const cmd="$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::ReadLine()); [Console]::Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::"+op+"($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)))";
  const r=spawnSync(exe,['-NoProfile','-NonInteractive','-Command',cmd],{input:text+'\n',encoding:'utf8',windowsHide:true,timeout:15000,maxBuffer:16384});
  check(r.status===0&&/^[A-Za-z0-9+/=]{60,}$/.test(r.stdout),'dpapi-unavailable');
  return r.stdout;
}
export async function locked(dir,fn){
  privateHome(dir);
  const lock=path.join(dir,'state');
  if(!exists(lock))fs.mkdirSync(lock,{mode:0o700});
  check(!exists(path.join(dir,'DISABLED')),'disabled');
  return withLock(dir,fn);
}
function signer(dir,wrap){
  const data=read(keyPath(dir));
  return decode(wrap(data.publisher,true));
}
function registration(dir){
  const {trust}=settings(dir);
  return {login:trust.login,account:trust.account,repoId:trust.repoId,anchor:anchor(trust),floor:active(dir).v.sequence};
}
export async function pull(dir,api){
  const {trust}=settings(dir);
  const remote=await vault(api,trust).read(release);
  check(remote&&anchor(remote.value.trust)===anchor(trust),'anchor-changed');
  const status=await activate(dir,remote.value.packet,c=>src(api,c));
  return {status,...registration(dir)};
}
export async function enroll(dir,api,{login,id,commit,recipe,digest},wrap=protect){
  const pending=path.join(dir,'pending.json');
  if(exists(path.join(dir,'installation.json'))){
    const {trust}=settings(dir);
    check(trust.login===login&&trust.account===id,'different-installation');
    const saved=exists(pending)?inspect(trust,read(pending).packet):active(dir).v;
    const current=saved.approvals.map(a=>approved(a,createPublicKey(trust.projectKey)));
    check(sha(JSON.stringify(current))===digest,'different-scope');
    if(exists(pending)){
      const value=read(pending);
      check(anchor(trust)===anchor(value.trust),'pending-conflict');
      await activate(dir,value.packet,c=>src(api,c));
      await vault(api,trust).put(release,value,null);
      fs.unlinkSync(pending);
    }
    return pull(dir,api);
  }
  check(!exists(keyPath(dir))&&!exists(pending)&&!exists(path.join(dir,'work')),'preserve-incomplete-install');
  const get=cached(api);
  const rows=await recoverRoutes(get,login,id,recipe,digest);
  const a=pair(),b=pair();
  const approvals=await approveRoutes(get,rows,a.privateKey,a.publicKey);
  const source=await src(api,commit);
  const protectedKeys={project:wrap(encoded(a.privateKey)),publisher:wrap(encoded(b.privateKey))};
  check(encoded(decode(wrap(protectedKeys.publisher,true)))===encoded(b.privateKey),'key-storage');
  // Verify a fresh program before any remote side effect. This provisional
  // binding is never persisted and cannot authenticate the final repository.
  const provisional=trustFor({login,account:id,repoId:0},a.publicKey,b.publicKey);
  const testPacket=seal(provisional,b.privateKey,{sequence:1,commit,source,approvals});
  const checkSlot=stage(dir,inspect(provisional,testPacket),provisional,source);
  fs.rmSync(path.join(dir,checkSlot),{recursive:true});
  // Only explicit initial enrollment can create a repository.
  const repoId=await hub(api,login,id,null,true);
  const trust=trustFor({login,account:id,repoId},a.publicKey,b.publicKey);
  const packet=seal(trust,b.privateKey,{sequence:1,commit,source,approvals});
  atomic(keyPath(dir),protectedKeys);
  setup(dir,trust,1);
  atomic(pending,{trust,packet});
  await activate(dir,packet,async()=>source);
  await vault(api,trust).put(release,{trust,packet},null);
  fs.unlinkSync(pending);
  return {status:'enrolled',...registration(dir)};
}
export async function restore(dir,api,{login,id,repoId,fingerprint,floor}){
  check(Number.isSafeInteger(floor)&&floor>0&&Number.isSafeInteger(repoId)&&repoId>0,'restore-input');
  const remote=await vault(api,{login,account:id,repoId}).read(release);
  check(remote,'missing-release');
  const {trust,packet}=remote.value;
  check(trust.login===login&&trust.account===id&&trust.repoId===repoId&&anchor(trust)===fingerprint,'wrong-anchor');
  const v=inspect(trust,packet);
  check(v.sequence>=floor,'below-floor');
  if(exists(path.join(dir,'installation.json')))check(anchor(settings(dir).trust)===fingerprint,'existing-installation');
  else{
    check(!exists(keyPath(dir))&&!exists(path.join(dir,'pending.json')),'existing-publisher');
    setup(dir,trust,floor);
  }
  const status=await activate(dir,packet,c=>src(api,c));
  return {status,...registration(dir)};
}

// Publish requires an explicit reviewed public commit, never a moving ref.
export async function publish(dir,api,commit,withdraw=[],wrap=protect){
  check(fullSha(commit)&&Array.isArray(withdraw),'reviewed-commit');
  const key=signer(dir,wrap);
  const {trust}=settings(dir),store=vault(api,trust);
  const remote=await store.read(release);
  check(remote&&anchor(remote.value.trust)===anchor(trust),'anchor-changed');
  const {v}=active(dir);
  const before=inspect(trust,remote.value.packet,v);
  check(before.tag===v.tag,'refresh-first');
  const source=await src(api,commit);
  const packet=seal(trust,key,{sequence:before.sequence+1,commit,source,approvals:before.approvals,
    withdrawn:[...new Set([...before.state.withdrawn,...withdraw])]});
  const candidate=inspect(trust,packet,before);
  const slot=stage(dir,candidate,trust,source);
  fs.rmSync(path.join(dir,slot),{recursive:true});
  await store.put(release,{trust,packet},remote.sha);
  return pull(dir,api);
}

export async function audit(dir,api){
  const summary=await pull(dir,api),{execute,v}=await runtime(dir);
  const {trust}=settings(dir),key=createPublicKey(trust.projectKey);
  const rows=[],readApi=cached(api);
  for(const a of v.approvals){
    const r=approved(a,key),result=await execute({product:r.product,read:readApi});
    rows.push({product:r.product,source:result.summary.from,target:result.summary.oid,documents:result.summary.evidence.length});
  }
  return {...summary,repositories:new Set(v.approvals.map(a=>approved(a,key).repoId)).size,
    scopes:rows.length,documents:rows.reduce((n,r)=>n+r.documents,0),rows};
}
const domain=s=>Buffer.from('pais/work-checkpoint/v1\n'+s);
// The shared lookup is keyed by the original identity. Never guess "latest".
const binding=(key,digest,hint)=>domain(key+'\n'+digest+'\n'+sha(JSON.stringify(hint??null)));
function locator(w){
  return {document:w.document,line:sha(w.anchor),task:w.task,groups:w.groups,topics:w.topics??[],covered:w.covered,exclude:w.exclude};
}
export async function workAt(dir,api,{product,cwd,work,resume,offline=false,share=false,expectedDigest},wrap=protect){
  check(!share||(!offline&&work&&product),'invalid-share');
  if(resume){
    check(!work&&!share&&!offline&&validId(resume.id)&&validId(resume.revision),'invalid-resume');
    work={id:resume.id,revision:resume.revision};
  }
  if(!offline){api=cached(api);await pull(dir,api);}
  const {execute,v}=await runtime(dir);
  const {trust}=settings(dir);
  let transfer,key,store;
  if(!offline&&work){
    check(product,'product-required');
    key='receipts/'+sha(JSON.stringify([anchor(trust),product,work.id,work.revision]))+'.json';
    store=vault(api,trust);
    const remote=await store.read(key);
    if(remote){
      const {text,signature,hint}=remote.value;
      const digest=sha(text);
      const signed=typeof signature==='string'&&verify(null,binding(key,digest,hint),createPublicKey(trust.releaseKey),Buffer.from(signature,'base64'));
      check(signed||expectedDigest===digest,'independent-receipt-required');
      if(resume){
        check(signed&&hint,'signed-selection-required');
        const r=v.approvals.map(a=>approved(a,createPublicKey(trust.projectKey))).find(x=>x.product===product);
        check(r?.enabled&&r.paths.includes(hint.document),'wrong-scope');
        const {docs}=await snapshot(r,api,cwd);
        const lines=docs[hint.document].split(/\r?\n/).filter(x=>sha(x)===hint.line);
        check(lines.length===1,'work-changed');
        const {task,groups,topics,covered,exclude,document}=hint;
        work={...work,task,groups,topics,covered,exclude,document,anchor:lines[0],phase:'resume',confirmed:true,conflict:false};
      }
      transfer={text,expectedDigest:digest};
    }else check(!resume&&!expectedDigest,'missing-handoff');
  }
  const result=await execute({read:api,cwd,product,work,transfer,online:!offline});
  if(share&&result.transfer){
    const {text,digest}=result.transfer;
    if(!transfer){
      const hint=exists(keyPath(dir))?locator(work):null;
      const signature=hint?sign(null,binding(key,digest,hint),signer(dir,wrap)).toString('base64'):null;
      await store.put(key,{text,signature,hint},null);
      result.keepIndependentDigest=!signature;
    }
    result.sharedDigest=digest;
  }
  delete result.transfer;
  return result;
}
