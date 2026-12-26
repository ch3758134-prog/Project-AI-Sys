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
const runMeter=r=>execFileSync(process.execPath,[path.join(r,'meter.mjs'),'7b00c801'],{encoding:'utf8'}).trim();
const wrong="const b=Buffer.from(process.argv[2],'hex');console.log(b.readUInt16BE(0),b.readUInt16BE(2))\n";
const fixed=wrong.replaceAll('BE','LE');

test('P03/P04/P05 real meter defect saved, B corrects, A diverges without overwrite',t=>{
  const {c,p,a,base,clone,remote}=lab(t);
  assert.equal(command(a,'begin',base).base,base);
  const bad=commit(a,'meter.mjs',wrong,'Meter: decode both channels; vector pending');
  assert.notEqual(runMeter(a),'123 456');
  put(a,'private-local','never transfer');
  const sent=command(a,'save',base,bad);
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
