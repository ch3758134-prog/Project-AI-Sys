import fs from 'node:fs';
import path from 'node:path';
import {registry,controlHome} from '../../desktop/src/shared/managed-targets.ts';
import {canonical,fullSha,strictJson} from '../workflow/state.mjs';
import {context,check} from './repository.mjs';
import {manager,receive} from './managed.mjs';
import {rotationSummary} from './d4-rotation.mjs';
import {githubConnection} from './d4-transport.mjs';
import {exercise} from './d4-lab.mjs';

export function qualified(q){
  if(!q||q.status!=='owner-verified'||!Array.isArray(q.receipts))return false;
  const valid=q.receipts.filter(r=>r?.private===true&&r.transport==='github'&&
    /^\d+$/.test(r.userId)&&/^\d+$/.test(r.repoId)&&r.ref==='refs/heads/main'&&
    fullSha(r.before)&&fullSha(r.after)&&r.before!==r.after&&r.after===r.readBack&&r.after===r.received);
  return new Set(valid.map(x=>x.userId)).size>=2&&new Set(valid.map(x=>x.repoId)).size>=2;
}
// A laboratory needs a separate owner permit and a pre-existing, pinned lab marker.
// It never grants eligibility to a production target. No experiments in business repositories.
export function experimentAllowed(c,p){
  if(!(p.actor==='private-experiment'&&p.dedicated===true&&p.private===true&&p.limit===1&&
    p.feeCeiling===0&&p.effectsApproved===true&&p.direct===true&&fullSha(p.base)&&
    p.paths?.length===1&&p.paths[0]==='src/'&&Date.parse(p.until)>Date.now()))return false;
  try{
    const m=strictJson(c.g('show',p.base+':project/PAIS_D4_PRIVATE_LAB.json'));
    return m.schema==='pais/private-lab/1'&&m.dedicated===true&&m.repoId===p.account.repoId&&
      m.repo===p.repo&&m.ref===p.ref&&!c.g('ls-tree','-r','--name-only',p.base,'--','.github/workflows');
  }catch{return false;}
}
export async function dispatch(action,root,expected,parent,channel='desktop'){
  const requestedAt=Date.now();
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
  const experiment=p.actor==='private-experiment';
  const eligible=experiment?experimentAllowed(c,p):qualified(r.qualification)&&
    (p.actor==='interactive'||p.actor==='automation'&&p.actions?.length===1&&p.actions[0]==='save');
  const valid=()=>check(JSON.stringify(registry())===JSON.stringify(r),'approval-changed');
  const home=canonical(controlHome());
  const prepare=until=>{valid();return githubConnection(home,p,until);};
  const host=manager(home,p,undefined,valid,prepare,requestedAt);
  if(action==='inspect'){
    const approved=eligible&&!experiment;
    info.rotation=rotationSummary(home,p.account);
    if(!fs.existsSync(path.join(c.dot,'pais-d4.json')))return {...info,state:approved?'available':'not-qualified',experiment};
    return {...info,...host.status(root),authorized:approved,experiment};
  }
  if(channel==='batch')check(['stop','reconcile','save'].includes(action),'automation-not-approved');
  if(['stop','reconcile','detach','unlock'].includes(action))return host[action](root);
  if(action==='closeUnsent'){
    check(channel==='terminal','review-required');
    return host.closeUnsent(root,expected);
  }
  check(eligible&&typeof p.effects==='string'&&p.effects.trim().length,'not-qualified');
  if(experiment)check(channel==='terminal','lab-terminal-only');
  if(channel==='batch')check(action==='save'&&p.actor==='automation'&&fullSha(expected),'automation-not-approved');
  if(action==='receive'){
    check(parent&&expected===c.head(),'candidate-changed');
    for(const target of r.targets){
      const rel=path.relative(target.root,canonical(path.resolve(parent)));
      check(path.isAbsolute(rel)||rel==='..'||rel.startsWith('..'+path.sep),'choose-outside-workspace');
    }
    const net=await prepare(Date.parse(p.until));
    valid();check(c.head()===expected,'candidate-changed');
    return receive(parent,p,()=>net,await net.identify(false));
  }

  check(['enable','resume','save'].includes(action),'invalid-action');
  return host[action](root,expected);
}
export function diagnostic(e){
  const code=e?.reason||'unavailable';
  return {state:'failed',code:/^[a-z0-9-]{1,64}$/.test(code)?code:'unavailable',formalSyncAuthorized:false};
}
