import {test} from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {fixture,git,exercise,change} from './d4-lab.mjs';
import {manager,receive} from './managed.mjs';
import {context,verifyIdentity} from './repository.mjs';
import {sendOnce} from './d4-transport.mjs';

function lab(t){
  const x=fixture();t.after(x.clean);
  return {...x,host:manager(x.tmp,x.p,x.connect)};
}
const snap=a=>[git(a,'show-ref'),...['.git/config','.git/index','.git/HEAD','src/meter.txt'].map(f=>fs.readFileSync(path.join(a,f)))];

test('D4 ordinary push refused, one managed send, fresh receiving copy, no private leftovers',async()=>{
  const data=await exercise();assert.equal(data.cleaned,true);assert.equal(data.received,data.head);assert.equal(data.remaining,1);
});
test('D4 no takeover of existing hook, no replacing edited hook or stale binding',async t=>{
  const {host,a,base}=lab(t),hook=path.join(a,'.git','hooks','pre-push');
  fs.mkdirSync(path.dirname(hook),{recursive:true});
  fs.writeFileSync(hook,'keep');
  await assert.rejects(host.enable(a,base),/already-managed/);
  assert.equal(fs.readFileSync(hook,'utf8'),'keep');fs.unlinkSync(hook);
  await host.enable(a,base);fs.writeFileSync(hook,'changed');
  await assert.rejects(host.save(a,base),/guard-missing/);
  await assert.rejects(host.detach(a),/guard-missing/);
  assert.equal(fs.readFileSync(hook,'utf8'),'changed');
});
test('D4 ordinary residual changes, wrong HEAD and no-op remain local',async t=>{
  const {host,a,base,tip}=lab(t);await host.enable(a,base);
  const file=path.join(a,'src/meter.txt');
  fs.writeFileSync(file,'staged');git(a,'add','src/meter.txt');fs.writeFileSync(file,'later');
  fs.writeFileSync(path.join(a,'more'),'untouched');
  const before=snap(a);const v=await host.save(a,base);
  assert.equal(v.remaining,2);assert.equal(v.state,'equal');assert.deepEqual(snap(a),before);
  const head=change(a,'src/new.txt','accepted\n');
  await assert.rejects(host.save(a,base),/candidate-changed/);
  const prev=snap(a),result=await host.save(a,head);
  assert.equal(result.state,'confirmed');assert.equal(result.remaining,2);assert.equal(tip(),head);
  assert.deepEqual(snap(a),prev);assert(!result.formalSyncAuthorized);
});
test('D4 middle protected and out-of-scope files remain visible after removal',async t=>{
  const {host,a,base,tip}=lab(t);await host.enable(a,base);
  const note=change(a,'docs/AGENTS.md','changed\n');git(a,'rm','docs/AGENTS.md');
  const head=change(a,'outside.txt','other\n');
  const result=await host.save(a,head);
  assert(result.issues.some(x=>x.oid===note&&x.code==='protected'));
  assert(result.issues.some(x=>x.code==='outside'));assert.equal(tip(),base);
});
test('D4 stale observed remote even if still a fast-forward, no recreation of deleted branch',async t=>{
  const {a,p,base,tip,url}=lab(t);
  const middle=change(a,'src/meter.txt','two\n'),candidate=change(a,'src/meter.txt','three\n');
  git(url,'fetch','-q',a,middle+':refs/heads/main');
  const run=()=>sendOnce(context(a),p,{}, {old:base,candidate,expires:Date.now()+30000});
  assert.throws(run,/send-unconfirmed/);assert.equal(tip(),middle);
  git(url,'update-ref','-d',p.ref);assert.throws(run,/send-unconfirmed/);
  assert.equal(git(url,'for-each-ref','refs/heads/main'),'');
});
test('D4 interrupted response, restart, same-target lock, pause and readback do not resend',async t=>{
  const {tmp,a,base,p,tip,host,connect}=lab(t);await host.enable(a,base);
  const candidate=change(a,'src/meter.txt','two\n');
  let n=0;
  const interrupted=manager(tmp,p,()=>({identify:async()=>{if(++n===3)throw Error('offline');return tip();}}));
  const result=await interrupted.save(a,candidate);
  assert.equal(result.state,'pending');assert.equal(tip(),candidate);
  const copy=await receive(tmp,p,connect,candidate);
  await assert.rejects(host.enable(copy.root,candidate),/pending-write/);
  assert.equal(host.stop(a).state,'pending');
  assert.equal((await manager(tmp,p,connect).reconcile(a)).state,'confirmed');
  await assert.rejects(host.save(a,candidate),/stopped/);
  await assert.rejects(host.reconcile(a),/wrong-recovery/);
  await host.detach(a);
});
test('D4 simultaneous calls serialize, cancellation at final identity check blocks transfer',async t=>{
  const {tmp,a,p,base,tip,host}=lab(t);await host.enable(a,base);
  const head=change(a,'src/meter.txt','changed\n');let n=0;
  const stopping=manager(tmp,p,()=>({identify:async()=>{if(++n===2)host.stop(a);return tip();}}));
  const results=await Promise.allSettled([stopping.save(a,head),host.save(a,head)]);
  assert.match(results[0].reason.message,/stopped/);assert.match(results[1].reason.message,/busy/);
  assert.equal(tip(),base);
});
test('D4 private smart HTTP: two authenticated writers, denied third, different copies race',async t=>{
  const {tmp,a,p,base,tip}=lab(t);
  const identities=['alpha','beta','observer'].map((login,i)=>({login,id:String(i+11),
    auth:'Basic '+Buffer.from(login+':'+randomUUID()).toString('base64'),push:i!==2}));
  const server=fork(new URL('./d4-http-lab.mjs',import.meta.url),[],{execArgv:[],windowsHide:true});
  try{
    server.send({root:tmp,identities});
    const [{port}]=await once(server,'message',{signal:AbortSignal.timeout(15000)});
    p.url='http://127.0.0.1:'+port+'/private.git';git(a,'remote','set-url','origin',p.url);
    const login=(index)=>(c,policy)=>{
      const u=identities[index];
      return {auth:u.auth,identify:async write=>{
        verifyIdentity(policy,u,{id:51,owner:{id:11},full_name:p.repo,permissions:{pull:true,push:u.push}},write);
        return tip();
      }};
    };
    const account=i=>({...p,account:{...p.account,id:identities[i].id,login:identities[i].login}});
    const second=account(1),parent=path.join(tmp,'second');fs.mkdirSync(parent);
    await assert.rejects(manager(tmp,p,login(1)).enable(a,base),/wrong-account/);
    await assert.rejects(manager(tmp,account(2),login(2)).enable(a,base),/no-write-permission/);
    const A=manager(tmp,p,login(0)),B=manager(parent,second,login(1));
    await A.enable(a,base);
    const b=(await receive(parent,second,login(1),base)).root;
    await B.enable(b,base);
    const ca=change(a,'src/meter.txt','alpha\n'),cb=change(b,'src/meter.txt','beta\n');
    assert.equal((await A.save(a,ca)).state,'confirmed');
    await assert.rejects(B.save(b,cb),/remote-moved/);
    assert.equal(tip(),ca);assert.equal(git(b,'rev-parse','HEAD'),cb);
    const fresh=(await receive(parent,second,login(1),ca)).root;
    const next=manager(parent,{...second,base:ca},login(1));
    await next.enable(fresh,ca);
    const cc=change(fresh,'src/meter.txt','beta after alpha\n');
    assert.equal((await next.save(fresh,cc)).state,'confirmed');
    const final=await receive(tmp,p,login(0),cc);
    assert.equal(final.head,cc);assert.equal(fs.readFileSync(path.join(final.root,'src/meter.txt'),'utf8'),'beta after alpha\n');
    assert.equal(fs.readFileSync(path.join(tmp,'received.log'),'utf8'),'alpha\nbeta\n');
    assert(!JSON.stringify(A.status(a)).includes(identities[0].auth));
  }finally{server.kill();}
});

import {qualified} from './d4-entry.mjs';
import {refuseLegacy} from '../../desktop/src/shared/managed-targets.ts';
test('D4 production interlock, old target routing, expired permits and stop with local commits',async t=>{
  const {tmp,p,a,base,host,tip,connect}=lab(t);
  const receipt={userId:'11',repoId:'51',transport:'github',private:true,ref:p.ref,
    before:base,after:'a'.repeat(40),readBack:'a'.repeat(40),received:'a'.repeat(40)};
  const pair={status:'owner-verified',receipts:[receipt,{...receipt,repoId:'52'}]};
  assert(!qualified(pair));assert(!qualified(null));
  pair.receipts[1].userId='12';assert(qualified(pair));
  pair.receipts[1].transport='lab';assert(!qualified(pair));
  assert.throws(()=>refuseLegacy(p.repo,'main',undefined,[{...p,root:a}]),/受管同步/);
  assert.doesNotThrow(()=>refuseLegacy('demo/nonmember','main',undefined,[]));
  await assert.rejects(manager(tmp,{...p,until:new Date(0).toISOString()},connect).enable(a,base),/expired/);
  await host.enable(a,base);assert.throws(()=>refuseLegacy('other','test',a,[]),/受管同步/);
  const head=change(a,'src/meter.txt','paused\n');
  host.stop(a);await assert.rejects(host.save(a,head),/stopped/);
  assert.equal((await host.resume(a,head)).head,head);assert.equal(tip(),base);
  assert.equal((await host.save(a,head)).state,'confirmed');
});

import {experimentAllowed} from './d4-entry.mjs';
import {githubApi} from './d4-transport.mjs';
test('D4 dedicated experiment requires separate consent, marker and no workflows',async t=>{
  const {tmp,p,a,base,tip,connect}=lab(t);
  const permit={...p,actor:'private-experiment',dedicated:true,limit:1,feeCeiling:0,paths:['src/']};
  assert(!experimentAllowed(context(a),permit));
  permit.base=change(a,'project/PAIS_D4_PRIVATE_LAB.json',JSON.stringify({schema:'pais/private-lab/1',
    repo:p.repo,ref:p.ref,repoId:p.account.repoId,dedicated:true}));
  assert(experimentAllowed(context(a),permit));
  for(const mismatch of [{private:false},{limit:2},{feeCeiling:1},{paths:['docs/']},{account:{repoId:'52'}}])
    assert(!experimentAllowed(context(a),{...permit,...mismatch}));
  permit.base=change(a,'.github/workflows/example.yml','disabled\n');
  assert(!experimentAllowed(context(a),permit));
});
test('D4 revocation immediately before persistence keeps the send budget intact',async t=>{
  const {tmp,p,a,base,tip,connect}=lab(t);
  let count=0;
  const host=manager(tmp,p,connect,()=>{if(++count>=3)throw Error('approval-changed');});
  await host.enable(a,base);
  await assert.rejects(host.save(a,change(a,'src/meter.txt','3\n')),/approval-changed/);
  assert.equal(tip(),base);assert.equal(host.status(a).used,0);
});
test('D4 API adapter refuses expired login, hidden repo, reused name, transfer, protected branch and wrong identity',async()=>{
  const p={repo:'demo/isolated',private:true,account:{id:'11',repoId:'51',ownerId:'11',login:'alpha'},direct:true,effectsApproved:true};
  const head='1'.repeat(40),user={id:11,login:'alpha'},repo={owner:{id:11},id:51,full_name:p.repo,private:true,permissions:{pull:true,push:true}};
  const main={name:'main',protected:false,commit:{sha:head}};
  const api=(responses)=>githubApi(p,randomUUID(),async(url,init)=>{
    assert.equal(init.redirect,'error');assert.equal(init.method,'GET');assert(url.startsWith('https://api.github.com/'));
    const next=responses.shift();
    return typeof next==='number'?new Response('{}',{status:next}):Response.json(next);
  });
  assert.equal(await api([user,repo,main]).identify(true),head);
  for(const [data,reason] of [[[401],/account-unavailable/],[[user,404],/private-or-missing/],
     [[{...user,id:12}],/wrong-account/],[[user,{...repo,id:98}],/wrong-repository/],
     [[user,{...repo,owner:{id:22}}],/wrong-repository/],[[user,{...repo,full_name:'demo/new'}],/wrong-repository/],
     [[user,{...repo,private:false}],/wrong-visibility/],[[user,repo,{...main,protected:true}],/policy-unknown/]])
    await assert.rejects(api(data).identify(true),reason);
  const previous='2'.repeat(40);
  assert.equal(await api([{base_commit:{sha:previous},merge_base_commit:{sha:previous},status:'ahead'},main]).contains(previous,head),'included');
});
test('D4 approved budget persists on restart, no second write and no source mutation',async t=>{
  const {tmp,a,p,base,tip,connect}=lab(t);p.limit=1;
  const host=manager(tmp,p,connect);
  await host.enable(a,base);
  const one=change(a,'src/meter.txt','2\n');
  assert.equal((await host.save(a,one)).state,'confirmed');
  const two=change(a,'src/meter.txt','3\n'),before=snap(a);
  await assert.rejects(manager(tmp,p,connect).save(a,two),/budget-exhausted/);
  assert.equal(tip(),one);assert.deepEqual(snap(a),before);
});
test('D4 bad session scope, design hash mismatch, single commit over limit and more than 32 commits',async t=>{
  const {tmp,p,a,base,tip,connect,host}=lab(t);
  await assert.rejects(manager(tmp,{...p,paths:['outside/']},connect).enable(a,base),/wider-than-assigned/);
  await host.enable(a,base);
  for(let k=1;k<=201;k++)fs.writeFileSync(path.join(a,'src',k+'.txt'),'x');
  git(a,'add','src');git(a,'commit','-qm','too many files');
  await assert.rejects(host.save(a,git(a,'rev-parse','HEAD')),/too-many-files/);
  let head;
  for(let k=1;k<=32;k++)head=change(a,'src/meter.txt',k+' updates\n');
  await assert.rejects(host.save(a,head),/too-many-commits/);
  assert.equal(tip(),base);
  const extra=lab(t),altered=change(extra.a,'DESIGN.md','altered\n');
  git(extra.a,'push','origin','main');
  await assert.rejects(manager(extra.tmp,{...extra.p,base:altered},extra.connect).enable(extra.a,altered),/design-unavailable/);
});
