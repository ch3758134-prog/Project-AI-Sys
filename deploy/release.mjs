import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createPublicKey,sign,verify,randomUUID} from 'node:crypto';
import {check} from '../core/continuity/repository.mjs';
import {read,canonical,atomic,exists,sha,keys,fullSha,hash,strictJson} from '../core/workflow/state.mjs';
import {initialize} from '../core/entry/session.mjs';
import {approved,identity} from '../core/entry/source.mjs';
import {privateHome} from '../core/entry/hint.mjs';
import {issue,advance} from '../core/methods/release.mjs';

export const files=['deploy/worker.mjs','core/entry/session.mjs','core/entry/source.mjs',
 'core/entry/work.mjs','core/entry/hint.mjs','core/continuity/repository.mjs','core/evidence/attempt.mjs',
 'core/workflow/git.mjs','core/workflow/state.mjs','core/methods/compat.mjs','core/methods/release.mjs',
 'desktop/src/shared/management.ts','desktop/src/shared/continuity.ts','desktop/src/shared/management-capacity.ts'];
const pem=k=>k.export({type:'spki',format:'pem'});
const digest=x=>sha(JSON.stringify(x));
const bytes=text=>Buffer.from('pais/runtime/v1\n'+text);
export const anchor=t=>digest([t.login,t.account,t.repoId,t.projectKey,t.releaseKey]);
export const trustFor=(info,a,b)=>({...info,projectKey:pem(a),releaseKey:pem(b)});
const manifest=source=>Object.fromEntries(files.map(p=>[p,sha(source[p])]));
export function seal(trust,key,{sequence,commit,source,approvals,withdrawn=[]}){
  const text=source['methods/catalog.json'];
  const bundle={pointer:issue({sequence,commit,text,withdrawn},key),text};
  const body=JSON.stringify({protocol:1,anchor:anchor(trust),sequence,commit,manifest:manifest(source),bundle,approvals});
  const packet={body,signature:sign(null,bytes(body),key).toString('base64')};
  inspect(trust,packet);
  return packet;
}
export function inspect(trust,packet,prior){
  const p=createPublicKey(trust.projectKey),k=createPublicKey(trust.releaseKey);
  const {body,signature}=keys(packet,['body','signature'],'packet');
  check(identity(k)!==identity(p)&&k.asymmetricKeyType==='ed25519'&&typeof body==='string'&&body.length<=400000
    &&verify(null,bytes(body),k,Buffer.from(signature,'base64')),'release-signature');
  const v=keys(strictJson(body),['protocol','sequence','commit','anchor','manifest','bundle','approvals'],'deployment');
  check(v.protocol===1&&v.anchor===anchor(trust)&&fullSha(v.commit)
    &&Object.values(keys(v.manifest,files,'program')).every(hash),'incompatible');
  const state=advance(prior?.state??null,{pointer:v.bundle.pointer,publicKey:k,
    read:(repo,commit,path)=>({repo,commit,path,text:v.bundle.text})});
  check(v.sequence===state.sequence&&v.commit===state.commit&&Array.isArray(v.approvals)&&v.approvals.length>0,'version');
  const seen=new Set();
  for(const a of v.approvals){
    const r=approved(a,p);
    check(r.account===trust.account&&r.login===trust.login&&r.repo.startsWith(trust.login+'/')
      &&!seen.has(r.product)&&state.bases.includes(r.base),'scope-mismatch');
    seen.add(r.product);
  }
  // A schema-1 automatic update must not silently change the approved scope.
  if(prior)check(digest(v.approvals)===digest(prior.approvals)&&
    (v.sequence>prior.sequence||prior.tag===sha(body)),'scope-or-version-conflict');
  return {...v,state,tag:sha(body)};
}
function contents(dir){
  return Object.fromEntries(files.map(p=>[p,fs.readFileSync(canonical(path.join(dir,p)))]));
}
function verifyTree(root,v){
  check(digest(manifest(contents(root)))===digest(v.manifest),'runtime-corrupt');
  for(const sub of ['','core','core/entry','core/methods','core/workflow','core/continuity','core/evidence','desktop','desktop/src','desktop/src/shared','deploy'])
    check(!exists(path.join(root,sub,'package.json')),'unknown-package');
}
function probe(root,v,trust){
  const env={};
  for(const k of ['SystemRoot','WINDIR','TEMP','TMP','TMPDIR'])if(process.env[k])env[k]=process.env[k];
  const r=spawnSync(process.execPath,['--experimental-strip-types',path.join(root,files[0])],{
    cwd:root,env,windowsHide:true,timeout:12000,maxBuffer:8192,encoding:'utf8',
    input:JSON.stringify({bundle:v.bundle,key:trust.releaseKey})});
  check(r.status===0&&r.stdout.trim()==='verified','self-check');
}
export function stage(dir,v,trust,source){
  check(digest(manifest(source))===digest(v.manifest),'source-mismatch');
  const temp=fs.mkdtempSync(path.join(privateHome(dir),'staging-'));
  try{
    for(const p of files){
      const dst=path.join(temp,p);
      fs.mkdirSync(path.dirname(dst),{recursive:true});
      fs.writeFileSync(dst,source[p],{flag:'wx',mode:0o600});
    }
    verifyTree(temp,v);probe(temp,v,trust);verifyTree(temp,v);
    const slot=randomUUID();
    fs.renameSync(temp,path.join(dir,slot));
    return slot;
  }finally{if(exists(temp))fs.rmSync(temp,{recursive:true});}
}
const descriptor=dir=>path.join(dir,'installation.json');
export function setup(dir,trust,floor){
  privateHome(dir);
  check(!exists(descriptor(dir))&&Number.isSafeInteger(floor)&&floor>0,'existing-install');
  const data=path.join(dir,'work');
  fs.mkdirSync(data,{mode:0o700});
  initialize(data,createPublicKey(trust.projectKey),createPublicKey(trust.releaseKey));
  atomic(descriptor(dir),{trust,floor});
}
export const settings=dir=>read(descriptor(privateHome(dir)));
const index=dir=>path.join(dir,'active.json');
export function active(dir){
  const {trust,floor}=settings(dir);
  const stored=read(index(dir));
  const v=inspect(trust,stored.packet);
  check(v.sequence>=floor&&/^[0-9a-f-]{36}$/.test(stored.slot),'invalid-state');
  const root=path.join(dir,stored.slot);
  verifyTree(root,v);
  return {v,root,stored,trust};
}
// Caller holds the deployment lock across the check and switch. Block old
// method selections immediately when a newer authentic deployment is known.
export async function activate(dir,packet,fetchSource){
  const {trust,floor}=settings(dir);
  const old=exists(index(dir))?read(index(dir)):null;
  const seen=path.join(dir,'highest.json');
  const prior=old?inspect(trust,old.packet):null;
  const high=exists(seen)?inspect(trust,read(seen),prior):prior;
  const v=inspect(trust,packet,high);
  check(v.sequence>=floor,'below-floor');
  if(!high||v.sequence>high.sequence)atomic(seen,packet);
  if(prior?.tag===v.tag){
    try{active(dir);return 'current';}catch{/* repair only from the exact signed manifest */}
  }
  const slot=stage(dir,v,trust,await fetchSource(v.commit));
  const next={slot,packet,previous:old?{slot:old.slot,packet:old.packet}:null};
  atomic(index(dir),next);
  try{active(dir);}catch(e){if(old)atomic(index(dir),old);throw e;}
  return prior?'updated':'installed';
}
export async function runtime(dir){
  const {v,root,trust}=active(dir);
  const high=inspect(trust,read(path.join(dir,'highest.json')));
  check(v.tag===high.tag,'update-pending');
  const worker=await import(pathToFileURL(path.join(root,files[0])).href);
  return {execute:args=>worker.execute({...args,trust,release:v,dir:path.join(dir,'work')}),v};
}
