import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {context,bind,state,verifyIdentity,transport} from './repository.mjs';
import {status,begin,local,store} from './progress.mjs';
import {sha,json} from '../workflow/state.mjs';

const project=fileURLToPath(new URL('../../',import.meta.url));
const cli=path.join(project,'core/continuity/pais.mjs');
function git(root,...args){
  return execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe'],
    env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TEMP:process.env.TEMP,
      GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:path.join(root,'.empty-config'),
      GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'core.autocrlf',GIT_CONFIG_VALUE_0:'false',
      GIT_AUTHOR_NAME:'Experiment',GIT_AUTHOR_EMAIL:'test@example.org',
      GIT_COMMITTER_NAME:'Experiment',GIT_COMMITTER_EMAIL:'test@example.org'}}).trim();
}
const put=(r,n,s)=>fs.writeFileSync(path.join(r,n),s);
function commit(r,name,content,title='progress'){
  put(r,name,content);git(r,'add','--',name);git(r,'commit','-qm',title);return git(r,'rev-parse','HEAD');
}
function lab(t,b='main',overrides={}){
  const tmp=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'r3 lab ')));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5}));
  const url=path.join(tmp,'remote.git'),a=path.join(tmp,'A');
  git(tmp,'init','-q','--bare','-b',b,url);
  git(tmp,'init','-q','-b',b,a);
  git(a,'remote','add','origin',url);
  put(a,'.gitignore','ignored\n');put(a,'meter.mjs','console.log(0)\n');git(a,'add','.');
  const base=commit(a,'WORK.md','Goal: decode two unsigned channels. Next: add little-endian fixture.\n','Start meter');
  git(a,'push','origin',b);
  const p={schema:'pais/continuity/1',transport:'lab',url,ref:'refs/heads/'+b,repo:'example/meter',
    account:null,product:'meter',work:'decode',mode:'develop',paths:['meter.mjs','WORK.md','tests/'],
    until:new Date(Date.now()+600000).toISOString(),entry:'WORK.md',temporary:false,...overrides};
  const c=context(a);bind(c,p);
  const clone=name=>{const d=path.join(tmp,name);git(tmp,'clone','-q','--no-local',url,d);return d;};
  const remote=()=>git(url,'rev-parse',p.ref);
  return {tmp,a,url,p,c,base,clone,remote};
}

test('P01 account and immutable repository ID must all match; no active login fallback',()=>{
  const identities=['101','202'].map((id,i)=>({account:{id,login:'u'+id,repoId:'3'+id,ownerId:id},repo:'u'+id+'/demo'}));
  for(const p of identities){
    const u={id:p.account.id,login:p.account.login};
    const repo={id:p.account.repoId,owner:{id:u.id},full_name:p.repo,permissions:{pull:true,push:true}};
    verifyIdentity(p,u,repo,true);
    assert.throws(()=>verifyIdentity(p,{...u,id:'other'},repo,true),/account/);
    for(const patch of [{id:1},{owner:{id:42}},{full_name:'wrong/name'},{archived:true},{permissions:{pull:true}}])
      assert.throws(()=>verifyIdentity(p,u,{...repo,...patch},true));
  }
});
test('P02/P05 local observations preserve staged, edited, untracked and ignored data',t=>{
  const {a,c,p,base,clone}=lab(t);
  put(a,'meter.mjs','stage');git(a,'add','meter.mjs');put(a,'meter.mjs','edited');put(a,'new','keep');put(a,'ignored','keep');
  const snap=()=>[git(a,'show-ref'),...['meter.mjs','new','ignored','.git/config','.git/index'].map(f=>sha(fs.readFileSync(path.join(a,f))))];
  const before=snap();
  assert.equal(status(c,p,false).saved,'unknown');
  const s=status(c,p,true);
  assert.deepEqual(s.changes,{staged:1,modified:1,untracked:1,ignored:1,conflict:0});assert.equal(s.saved,'partial');
  const b=clone('B');commit(b,'WORK.md','Next: invalid frames');git(b,'push','origin','main');
  assert.equal(status(c,p,true).next,'preserve-and-compare');
  assert.deepEqual(before,snap());assert.equal(c.head(),base);
});
test('P11/P12 master and product refs, no M2, repeated begin and offline context',t=>{
  for(const b of ['master','motor','experiment/example']){
    const {c,p,base}=lab(t,b);
    const o=status(c,state(c),true);
    assert.equal(o.ref,'refs/heads/'+b);assert.equal(o.remote.context,'read-entry');
    assert.equal(o.remote.management,null);assert.equal(begin(c,p,base).base,base);
    assert.throws(()=>begin(c,p,base),/already/);
    assert.throws(()=>begin(c,{...p,mode:'observe'},base),/read-only/);
    assert.throws(()=>begin(c,{...p,until:new Date(0).toISOString()},base),/expired/);
    store(c,'halt',{reason:'cancelled'});assert.throws(()=>begin(c,p,base),/stopped/);
  }
});

import {save,reconcile,handoff,closeUnsent,install,uninstall} from './save.mjs';
function command(r,op,...args){
  const result=spawnSync(process.execPath,[cli,op,r,...args],{encoding:'utf8',timeout:60000,windowsHide:true});
  assert.ifError(result.error);
  return JSON.parse((result.status===0?result.stdout:result.stderr||result.stdout).trim());
}
const runMeter=r=>execFileSync(process.execPath,[path.join(r,'meter.mjs'),'7b00c801'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const wrong="const b=Buffer.from(process.argv[2],'hex');console.log(b.readUInt16BE(0),b.readUInt16BE(2))\n";
const fixed=wrong.replaceAll('BE','LE');

test('P03/P04/P05 real meter defect saved, B corrects, A diverges without overwrite',t=>{
  const {c,p,a,base,clone,remote}=lab(t);
  assert.equal(command(a,'resume').remote.oid,base);
  assert.equal(command(a,'begin','observed').base,base);
  const bad=commit(a,'meter.mjs',wrong,'Meter: decode both channels; vector pending');
  assert.notEqual(runMeter(a),'123 456');
  put(a,'private-local','never transfer');
  const sent=command(a,'save','observed','HEAD');
  assert.equal(sent.outcome,'confirmed',JSON.stringify(sent));
  const b=clone('independent B');
  assert.equal(fs.existsSync(path.join(b,'private-local')),false);
  const second=context(b);bind(second,p);
  const observed=command(b,'resume');
  assert.equal(observed.remote.oid,bad);
  assert.equal(observed.remote.entry.sha256,sha(fs.readFileSync(path.join(b,'WORK.md'))));
  assert.notEqual(runMeter(b),'123 456');
  begin(second,p,bad);
  const good=commit(b,'meter.mjs',fixed,'Meter: repair byte order');
  assert.equal(runMeter(b),'123 456');assert.equal(save(second,p,bad,good).outcome,'confirmed');
  const localHead=commit(a,'WORK.md','Another direction');
  assert.equal(status(c,p,true).comparison,'diverged');
  assert.throws(()=>save(c,p,bad,localHead),/remote-moved/);
  assert.equal(remote(),good);assert.equal(c.head(),localHead);
  assert.equal(fs.readFileSync(path.join(a,'private-local'),'utf8'),'never transfer');
});
test('P06 lost receipt: new process reconciles exactly once, even after remote progress',t=>{
  for(const moved of [false,true]){
    const {a,c,p,base,clone,remote}=lab(t);begin(c,p,base);
    const oid=commit(a,'meter.mjs',fixed);
    assert.throws(()=>save(c,p,base,oid,()=>{throw Error('simulated lost response');}),/pending-write/);
    assert.equal(remote(),oid);
    assert.throws(()=>save(c,p,base,oid),/pending-write/);
    if(moved){const b=clone('other');commit(b,'WORK.md','Confirmed');git(b,'push','origin','main');}
    const before=remote(),r=command(a,'reconcile');
    assert.equal(r.outcome,moved?'included':'confirmed');
    assert.deepEqual(command(a,'reconcile'),r);assert.equal(before,remote());
    assert.equal(git(a,'rev-list','--count',before),moved?'3':'2');
  }
});
test('P06 cancellation and non-arrival leave remote untouched, conflicts require inspection',t=>{
  const {a,c,p,base,clone,remote}=lab(t);begin(c,p,base);
  const oid=commit(a,'meter.mjs',fixed);
  store(c,'intent',{work:p.work,id:'missing',ref:p.ref,old:base,oid,closed:false});
  assert.equal(reconcile(c,p).outcome,'unchanged');
  const b=clone('other');const peer=commit(b,'WORK.md','Conflicting task');git(b,'push','origin','main');
  assert.equal(reconcile(c,p).outcome,'conflict');
  assert.throws(()=>closeUnsent(c,p,'wrong'));
  assert.equal(closeUnsent(c,p,'missing').outcome,'abandoned-after-inspection');
  assert.equal(command(a,'halt','cancelled').reason,'cancelled');
  assert.throws(()=>save(c,p,base,oid),/stopped/);assert.equal(remote(),peer);
});
test('P07 real pre-push rejects unsafe commits, accepts scoped work, detects external change',t=>{
  const {c,p,a,base,clone,remote}=lab(t);begin(c,p,base);
  put(path.join(a,'.git','hooks'),'pre-push','original');
  assert.throws(()=>install(c),/existing-hook/);fs.unlinkSync(c.hook);
  assert.equal(command(a,'install').installed,true);
  const good=commit(a,'meter.mjs',fixed);
  git(a,'push','origin','main');
  assert.equal(remote(),good);assert.equal(status(c,p,true).origin,'hook-checked');
  commit(a,'not-allowed.txt','out of bounds');
  assert.throws(()=>git(a,'push','origin','main'),/blocked-path/);assert.equal(remote(),good);
  const b=clone('unmanaged');const external=commit(b,'WORK.md','unreviewed');git(b,'push','origin','main');
  const s=status(c,p,true);assert.equal(s.origin,'needs-reconciliation');assert.equal(s.remote.oid,external);
  assert.equal(uninstall(c).installed,false);assert.equal(fs.existsSync(c.hook),false);
});
test('P09 reverted out-of-scope files, sensitive text, ignored handoff and wrong URL',t=>{
  const {c,p,a,base,remote}=lab(t);begin(c,p,base);
  assert.throws(()=>handoff(c,p,'new',['meter.mjs']),/not-authorized/);
  commit(a,'meter.mjs','access_token=fixture-secret-value');
  const next=commit(a,'meter.mjs',fixed);
  assert.throws(()=>save(c,p,base,next),/sensitive/);
  git(a,'remote','set-url','--push','origin',a);
  assert.equal(command(a,'status').ok,false);
  assert.equal(remote(),base);
});
test('P10 opt-in temporary transfer of selected broken file, restore elsewhere, verify repair',t=>{
  const {c,p,a,base,clone,remote,url}=lab(t,'main',{temporary:true});
  begin(c,p,base);
  put(a,'meter.mjs','const damaged =');put(a,'new','not selected');
  put(a,'WORK.md','unstaged');git(a,'add','WORK.md');
  const before=sha(fs.readFileSync(path.join(a,'.git/index')));
  const first=handoff(c,p,'new',['meter.mjs']);
  assert.equal(first.outcome,'confirmed');
  assert.throws(()=>handoff(c,p,'new',['meter.mjs']),/wrong-handoff/);
  put(a,'meter.mjs','const damaged = (');
  const second=handoff(c,p,first.oid,['meter.mjs']);
  assert.equal(second.outcome,'confirmed');assert.equal(remote(),base);
  assert.equal(c.head(),base);assert.equal(before,sha(fs.readFileSync(path.join(a,'.git/index'))));
  const b=clone('rescue');const dest=context(b);bind(dest,p);
  const receipt=command(b,'inspectHandoff');assert.equal(receipt.oid,second.oid);
  assert.equal(git(b,'show',receipt.oid+':meter.mjs'),'const damaged = (');
  assert.equal(git(b,'show',receipt.oid+':WORK.md'),git(b,'show',base+':WORK.md'));
  assert.equal(git(url,'for-each-ref','--format=%(refname)','refs/heads/handoff'),'refs/heads/handoff/decode');
  begin(dest,p,base);put(b,'meter.mjs',git(b,'show',receipt.oid+':meter.mjs'));
  assert.throws(()=>runMeter(b));const repaired=commit(b,'meter.mjs',fixed);
  assert.equal(runMeter(b),'123 456');assert.equal(save(dest,p,base,repaired).outcome,'confirmed');
  assert.equal(remote(),repaired);assert.equal(git(url,'rev-list','--count','main'),'2');
});
test('Five real primary-line saves and fresh readbacks, no extra branches',t=>{
  const {c,p,a,base,url}=lab(t);begin(c,p,base);
  let prior=base;const ms=[];
  for(let i=0;i<5;i++){
    const next=commit(a,'WORK.md','Step '+i);const start=performance.now();
    assert.equal(save(c,p,prior,next).outcome,'confirmed');
    ms.push(Math.round(performance.now()-start));prior=next;
  }
  assert.equal(git(url,'for-each-ref','--format=%(refname)','refs/heads'),'refs/heads/main');
  console.log('R3_LAB save/readback ms',JSON.stringify(ms));
});

import {append} from '../../desktop/src/shared/management.ts';
import {gate} from '../evidence/gate.mjs';
import {review} from './progress.mjs';

test('P03/P08/P13 real M2 proposal, rejected evidence, acceptance followed by later development',t=>{
  const {tmp,c,p,a,clone}=lab(t);
  const time=new Date(Date.now()-1000).toISOString(),actor='meter-developer';
  const marker='PAIS_DESIGN_CONTRACT_V1:';
  const contract={schema:'pais/design-contract/1',workId:p.work,goalId:'goal',designDecisionId:'design',
    classification:'structural',repository:{host:'github.com',fullName:p.repo,ref:p.ref},
    designFiles:[{path:'DESIGN.md',sha256:sha('two little endian channels')}],
    reviewChecks:['D01','D02','D03','D04','D05','D06','D07','D08','D09'],startWhen:{kind:'explicit-authorization'},
    allowedPaths:['meter.mjs','WORK.md','tests/**'],deliverables:['decoder'],nonGoals:['release'],
    acceptanceIds:['vector'],budget:{totalMinutes:30,maxExperimentMinutes:10,progressMinutes:5},
    stopOn:['completed','blocked','budget-expired','cancelled']};
  let j={schema:'project-ai-sys/management/1',name:'Meter',projectId:'meter',source:{repo:p.repo,ref:'main'},entries:[]};
  function add(id,command,role='manager'){
    j=append(j,j.entries.length,{id,at:time,actor:{name:role==='owner'?'simulated owner':actor,role},command});
  }
  add('definition',{kind:'define',purpose:'meter',scope:'lab',success:'vector',owner:'simulated owner',constraints:'local only'},'owner');
  add('goal',{kind:'goal',title:'meter',expected:'decoder',conditions:['vector'],dependsOn:[]});
  add('active',{kind:'lifecycle',target:'active',note:'fixture'},'owner');
  add('design',{kind:'decision',title:'contract',note:'fixed design'});
  add('approved',{kind:'resolve',id:'design',approved:true,note:'fixture only'},'owner');
  add(p.work,{kind:'work',goalId:'goal',title:'decoder',requirements:marker+JSON.stringify(contract),
    dependsOn:[],expected:'123 456',completion:'vector passes'});
  add('start',{kind:'assign',id:p.work,responsible:actor,boundary:'lab',start:true});
  const journalPath='project/PROJECT_MANAGEMENT.json';
  fs.mkdirSync(path.join(a,'project'));put(a,'DESIGN.md','two little endian channels');
  git(a,'add','DESIGN.md');const base=commit(a,journalPath,json(j));git(a,'push','origin','main');
  assert.throws(()=>begin(c,{...p,paths:['not-authorized']},base),/wider-than-assigned/);
  assert.throws(()=>begin(c,{...p,until:new Date(Date.now()+86400000).toISOString()},base),/budget/);
  begin(c,p,base);
  const candidate=commit(a,'meter.mjs',fixed);save(c,p,base,candidate);
  const copy=clone('verification'),dir=path.join(tmp,'reviewer');
  git(copy,'remote','set-url','origin','https://github.com/'+p.repo+'.git');
  fs.mkdirSync(dir);
  const bytes=json(j);put(dir,'journal.json',bytes);
  const verifier=sha('7b00c801 -> 123 456'),policy={repo:p.repo,ref:p.ref,work:p.work,actor,base,candidate,
    contract:sha(JSON.stringify(contract)),epoch:1,attempt:1,issued:time,expires:p.until,inputs:sha('fixture'),
    required:[{type:'simulation',verifier,count:1}]};
  const authority={schema:'pais/review/1',policy,journal:sha(bytes),records:{}};
  function pin(){const s=json(authority);put(dir,'authority.json',s);return sha(s);}
  const {seal}=gate('seal',copy,dir,pin(),actor,candidate);
  const answer=runMeter(copy);assert.equal(answer,'123 456');
  const proof=answer+'\n';put(dir,'simulation.proof',proof);
  function record(patch={}){
    const text=json({seal,type:'simulation',verifier,source:'isolated vector',ended:new Date().toISOString(),
      exit:0,passed:1,skipped:0,failed:0,original:sha(proof),...patch});
    put(dir,'simulation.json',text);authority.records.simulation=sha(text);return pin();
  }
  const attempt=(which,token,sha=candidate)=>review(c,p,which,copy,dir,token,actor,sha);
  assert.throws(()=>attempt('submit',pin()));
  for(const patch of [{skipped:1},{failed:1},{exit:1},{verifier:sha('changed')},{seal:sha('wrong')},{passed:0}])
    assert.throws(()=>attempt('submit',record(patch)));
  const token=record();
  assert.throws(()=>attempt('verify',token,base));
  assert.equal(attempt('verify',token).reviewEligible,true);
  const result=command(a,'submit',copy,dir,token,actor,candidate);
  assert.equal(result.accepted,false,JSON.stringify(result));
  assert.equal(result.proposal.version,candidate);
  assert.equal(status(c,p,true).verification,'previously-checked-reverify-before-submit');
  assert.equal(status(c,p,true).remote.management.accepted,null);
  add('submitted',result.proposal);
  commit(a,journalPath,json(j));git(a,'push','origin','main');
  assert.equal(status(c,p,true).remote.management.workState,'submitted');
  assert.equal(status(c,p,true).verification,'different-commit');
  assert.throws(()=>attempt('submit',token),/stale-authority/);
  add('accept',{kind:'transition',id:p.work,action:'reviewAccept',note:'simulated only'},'owner');
  commit(a,journalPath,json(j));commit(a,'WORK.md','next experiment');git(a,'push','origin','main');
  const latest=status(c,p,true).remote;
  assert.notEqual(latest.oid,candidate);
  assert.deepEqual(latest.management.accepted,{candidate,event:'accept',scope:'source-record-only',packageVerified:false});
  add('reopen',{kind:'transition',id:p.work,action:'reopen',note:'correct'});
  commit(a,journalPath,json(j));git(a,'push','origin','main');
  assert.equal(status(c,p,true).remote.management.accepted,null);
});

test('P02/P07/P11 explicit attachment life cycle and foreign hooks preserved',t=>{
  const {c,p,a,tmp,base,remote}=lab(t);
  const file=path.join(tmp,'profile.json');put(tmp,'profile.json',json(p));
  assert.equal(command(a,'detach','other').ok,false);
  const archive=command(a,'detach',p.work);
  assert.equal(archive.detached,true);
  assert.ok(fs.existsSync(path.join(a,'.git',archive.archive,'binding.json')));
  const next=commit(a,'meter.mjs',fixed);
  assert.equal(command(a,'bind',file).ok,true);
  assert.equal(command(a,'begin',base).base,base);
  put(path.dirname(c.hook),'pre-push','original');
  assert.throws(()=>save(c,p,base,next),/existing-hook/);
  assert.equal(remote(),base);
  assert.equal(command(a,'uninstall').ok,false);
  assert.equal(fs.readFileSync(c.hook,'utf8'),'original');fs.unlinkSync(c.hook);
  assert.equal(command(a,'install').installed,true);
  assert.equal(command(a,'detach',p.work).ok,false);
  assert.equal(command(a,'uninstall').installed,false);
  assert.equal(command(a,'halt','paused').ok,true);
  assert.equal(command(a,'save',base,next).ok,false);
  assert.equal(remote(),base);
  git(a,'config','core.hooksPath',tmp);
  assert.equal(command(a,'install').ok,false);
});
test('P09 intermediate violations, ignored transfer, stale target and branch aliases',t=>{
  const {c,p,a,base,remote}=lab(t,'main',{temporary:true});begin(c,p,base);
  commit(a,'outside','unexpected');git(a,'rm','outside');
  const next=commit(a,'meter.mjs',fixed);
  assert.throws(()=>save(c,p,base,next),/blocked-path/);
  assert.equal(remote(),base);
  put(a,'ignored','not allowed');
  assert.throws(()=>handoff(c,{...p,paths:['ignored']},'new',['ignored']),/ignored/);
  git(a,'branch','-m','new-target');
  assert.throws(()=>save(c,p,base,next),/branch/);
});

test('P06/P11 CLI process exits after real push, lock and intent survive',t=>{
  const {a,c,p,tmp,base,remote}=lab(t);begin(c,p,base);
  const target=commit(a,'meter.mjs',fixed);
  // Terminate the child without returning from the successful Git push.
  put(tmp,'exit.cjs',`
    const child=require('node:child_process'),run=child.spawnSync;
    child.spawnSync=(tool,args,opts)=>{
      const result=run(tool,args,opts);
      if(args.includes('push')&&result.status===0)process.exit(86);
      return result;
    };
    require('node:module').syncBuiltinESMExports();
  `);
  const child=spawnSync(process.execPath,['--require',path.join(tmp,'exit.cjs'),cli,'save',a,base,target],
    {encoding:'utf8',timeout:60000,windowsHide:true});
  assert.equal(child.status,86,child.stderr);
  const s=command(a,'status');assert.equal(s.writer.pid,child.pid);
  assert.equal(s.pending,true);assert.equal(remote(),target);
  assert.equal(command(a,'unlock','wrong').ok,false);
  assert.equal(command(a,'reconcile').ok,false);
  assert.equal(command(a,'unlock',s.writer.id).ok,true);
  assert.equal(command(a,'reconcile').outcome,'confirmed');
  assert.equal(command(a,'status').pending,false);
  assert.equal(remote(),target);assert.equal(git(a,'rev-list','--count',target),'2');
});

test('P01 synthetic gh selection and Git environment are scoped to the requested login',async t=>{
  const {tmp}=lab(t);
  const binary=process.platform==='win32'?'gh.exe':'gh';
  put(tmp,binary,'stub');
  const cp=(await import('node:child_process')).default;
  const {syncBuiltinESMExports}=await import('node:module');
  const original=cp.spawnSync,oldPath=process.env.PATH;
  const calls=[];
  try{
    process.env.PATH=tmp+path.delimiter+oldPath;
    cp.spawnSync=(exe,args,options)=>{
      assert.equal(path.relative(tmp,exe),binary);
      calls.push(args);
      assert.equal(options.env.GH_TOKEN,args[0]==='api'?'synthetic':undefined);
      const data=args[0]==='auth'?'synthetic':args.at(-1)==='user'?JSON.stringify({login:'selected',id:22}):
        JSON.stringify({id:33,owner:{id:44},full_name:'owner/demo',permissions:{push:true,pull:true}});
      return {status:0,stdout:Buffer.from(data)};
    };
    syncBuiltinESMExports();
    const ref='refs/heads/main',oid='f'.repeat(40);
    const profile={ref,repo:'owner/demo',transport:'github',url:'https://github.com/owner/demo.git',
      account:{login:'selected',id:'22',ownerId:'44',repoId:'33'}};
    const stub={dir:tmp,clean:{},run(args,{env}){
      assert.deepEqual(args,['push','--porcelain',profile.url,oid+':'+ref]);
      assert.equal(env.GIT_CONFIG_KEY_0,'http.https://github.com/.extraheader');
      assert.equal(env.GIT_CONFIG_VALUE_0,'Authorization: Basic '+Buffer.from('x-access-token:synthetic').toString('base64'));
    }};
    transport(stub,profile,true).push(oid,ref);
    assert.deepEqual(calls,[['auth','token','--hostname','github.com','--user','selected','--no-refresh'],
      ['api','--hostname','github.com','user'],['api','--hostname','github.com','repos/owner/demo']]);
    assert.throws(()=>transport(stub,{...profile,account:{...profile.account,login:'different'}},true),/wrong-account/);
  }finally{cp.spawnSync=original;syncBuiltinESMExports();process.env.PATH=oldPath;}
});
