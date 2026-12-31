// The launcher passes an account-scoped read function, never a credential.
import {discoverWork} from '../core/entry/work.mjs';
import {connect} from '../core/entry/session.mjs';
import {approved,snapshot,discover,matches} from '../core/entry/source.mjs';
import {check} from '../core/continuity/repository.mjs';
import {advance} from '../core/methods/release.mjs';
import {readFileSync} from 'node:fs';
import {createPublicKey} from 'node:crypto';
import {pathToFileURL} from 'node:url';

export async function execute({dir,read,cwd,product,work,transfer,online=true,release,trust}){
  const projectKey=createPublicKey(trust.projectKey),releaseKey=createPublicKey(trust.releaseKey);
  const here=cwd?discover(cwd):null;
  const selected=release.approvals.map(approval=>({approval,r:approved(approval,projectKey)}))
    .filter(({r})=>(!product||r.product===product)&&(!here||matches(r,here)));
  check(selected.length===1,'choose-scope');
  const {r,approval}=selected[0];check(r.enabled,'disabled');
  if(!work){
    check(online,'offline-work-required');
    const {summary,docs}=await snapshot(r,read,cwd);
    let currentWork=null;
    try{
      const w=discoverWork(r,docs);
      if(w?.confirmed)currentWork={id:w.id,revision:w.revision,state:w.state};
    }catch(e){currentWork={reason:e.reason??'unknown-work'};}
    return {summary,currentWork,reason:'located',writeAuthorized:false,methods:[]};
  }
  return connect({dir,approval,projectKey,releaseKey,read,cwd,work,online,transfer,channel:()=>release.bundle});
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const {bundle,key}=JSON.parse(readFileSync(0,'utf8'));
  advance(null,{pointer:bundle.pointer,publicKey:createPublicKey(key),read:(repo,commit,path)=>({repo,commit,path,text:bundle.text})});
  check(typeof connect==='function'&&typeof snapshot==='function','missing-runtime');
  console.log('verified');
}
