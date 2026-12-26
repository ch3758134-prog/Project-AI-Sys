import fs from 'node:fs';
import path from 'node:path';
import {registry,controlHome} from '../../desktop/src/shared/managed-targets.ts';
import {canonical,fullSha} from '../workflow/state.mjs';
import {context,check} from './repository.mjs';
import {manager,receive} from './managed.mjs';
import {githubConnection} from './d4-transport.mjs';
import {exercise} from './d4-lab.mjs';

export function qualified(q){
  if(!q||q.status!=='owner-verified'||!Array.isArray(q.receipts))return false;
  const valid=q.receipts.filter(r=>r?.private===true&&r.transport==='github'&&
    /^\d+$/.test(r.userId)&&/^\d+$/.test(r.repoId)&&r.ref==='refs/heads/main'&&
    fullSha(r.before)&&fullSha(r.after)&&r.before!==r.after&&r.after===r.readBack&&r.after===r.received);
  return new Set(valid.map(x=>x.userId)).size>=2&&new Set(valid.map(x=>x.repoId)).size>=2;
}
export async function dispatch(action,root,expected,parent){
  if(action==='exercise')return exercise();
  if(!root&&action==='inspect')return {state:'choose'};
  const c=context(root),r=registry();
  const choices=r.targets.filter(p=>path.relative(p.root,c.root)==='');
  if(!choices.length&&action==='inspect')return {state:'unmanaged',head:c.head()};
  check(choices.length===1,'no-approved-target');
  const p=choices[0];
  const info={repo:p.repo,ref:p.ref,login:p.account.login,work:p.work,head:c.head(),
    until:p.until,paths:p.paths,effects:p.effects};
  check(p.url==='https://github.com/'+p.repo+'.git'&&p.ref==='refs/heads/main','invalid-target');
  const host=manager(canonical(controlHome()),p,githubConnection);
  if(action==='inspect'){
    if(!fs.existsSync(path.join(c.dot,'pais-d4.json')))return {...info,state:qualified(r.qualification)?'available':'not-qualified'};
    return {...info,...host.status(root)};
  }
  if(['stop','reconcile','detach','unlock'].includes(action))return host[action](root);
  check(qualified(r.qualification)&&p.actor==='interactive'&&typeof p.effects==='string'&&p.effects.trim().length,'not-qualified');
  if(action==='receive'){
    check(parent&&expected===c.head(),'candidate-changed');
    const net=githubConnection(c,p);
    return receive(parent,p,()=>net,await net.identify(false));
  }
  if(action==='closeUnsent')return host.closeUnsent(root,expected);
  check(['enable','resume','save'].includes(action),'invalid-action');
  return host[action](root,expected);
}
export function diagnostic(e){
  const code=e?.reason||'unavailable';
  return {state:'failed',code:/^[a-z0-9-]{1,64}$/.test(code)?code:'unavailable',formalSyncAuthorized:false};
}
