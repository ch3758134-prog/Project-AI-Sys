import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import {createPrivateKey} from 'node:crypto';
import {fixture,tree,source} from './fixture.mjs';
import {active,activate,files,seal,runtime} from './release.mjs';
import {restore,enroll,pull,publish,audit,protect,workAt,locked} from './service.mjs';
import {discovery} from './cli.mjs';
import {read,sha} from '../core/workflow/state.mjs';
import {vault} from './registry.mjs';

const me={id:33,login:'test-org'},repo=me.login+'/example',h='b'.repeat(40),next='c'.repeat(40);
const entry='AGENTS.md',marker='Supplemental methods v1 for sample only.',doc='# Pilot task';
const route={sequence:1,enabled:true,repo,repoId:123,account:me.id,login:me.login,ref:'main',source:'main',directory:'',
  product:'example',isolated:true,base:'independent',entry,marker,paths:[entry],governance:[entry],groups:['general','desktop'],exclude:[]};
const options={login:me.login,id:me.id,commit:h,recipe:'example,Dexample:'+sha(entry).slice(0,3),digest:sha(JSON.stringify([route]))};
const work={id:'task',revision:'first',task:'change',groups:route.groups,topics:[],covered:[],exclude:[],
  document:entry,anchor:doc,confirmed:true,conflict:false,phase:'new'};
const wrap=process.platform==='win32'?protect:x=>x;
function dir(t){
  const d=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'managed-')));
  t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d;
}
function env(t){
  const db=fixture(me),a=dir(t),b=dir(t),first=source();
  const base='/repos/'+repo;
  db.map[base]={full_name:repo,id:123};
  db.map[base+'/git/ref/heads/main']={ref:'refs/heads/main',object:{type:'commit',sha:h}};
  tree(db.map,repo,h,{[entry]:doc+'\n'+marker});
  db.add(h,first);
  db.add(next,{...first,[files[0]]:first[files[0]]+'\n// updated\n'});
  const init=async()=>{const x=await enroll(a,db.api,options,wrap);return {...x,id:x.account,fingerprint:x.anchor};};
  return {db,a,b,init,first,api:db.api};
}
test('fresh, repeat, empty second device, pinned trust, full readback after unknown PUT',async t=>{
 const {db,a,b,init,api}=env(t);db.timedOut=true;
 const args=await init();
 assert.equal((await init()).status,'current');
 assert.equal(db.writes.length,2);
 assert.equal((await audit(a,api)).rows.length,1);
 await assert.rejects(restore(b,api,{...args,fingerprint:'x'}),/wrong-anchor/);
 assert.equal(fs.readdirSync(b).length,0);
 await restore(b,api,args);
 assert.equal(fs.existsSync(path.join(b,'signer.json')),false);
 assert.equal(active(b).v.tag,active(a).v.tag);
 await assert.rejects(publish(b,api,next,[],wrap));
 assert.equal(db.writes.length,2);
});
test('wrong user, changed scopes, occupied or public vault stop before writing',async t=>{
 const {db,a,b,init,api}=env(t);
 await assert.rejects(enroll(a,api,{...options,id:4},wrap),/account/);
 await assert.rejects(enroll(a,api,{...options,digest:'1'.repeat(64)},wrap),/unapproved/);
 assert.equal(db.writes.length,0);
 const args=await init();
 await assert.rejects(enroll(b,api,options,wrap),/existing-vault/);
 db.map['/repos/'+me.login+'/Project-AI-Sys-Private'].private=false;
 await assert.rejects(restore(b,api,args),/wrong-private/);
 assert.equal(db.writes.length,2);
});
test('automatic update, verification, older work, new work, revocation and forward rollback',async t=>{
 const {a,b,api,init,db}=env(t);
 const args=await init();await restore(b,api,args);
 const w=await workAt(a,api,{product:'example',work,share:true},wrap);
 assert.equal(w.reason,'selected');assert.ok(w.sharedDigest);
 const old=active(a).stored.packet;
 await publish(a,api,next,['decisions@1'],wrap);
 const resume={product:'example',work:{...work,phase:'resume'}};
 const onB=await workAt(b,api,resume,wrap);
 assert.equal(onB.currentSequence,2);assert.equal(onB.selectedSequence,1);
 assert.equal(onB.receiptDigest,w.receiptDigest);assert.deepEqual(onB.removed,['decisions@1']);
 const fresh=await workAt(b,api,{product:'example',work:{...work,id:'different'}},wrap);
 assert.equal(fresh.selectedSequence,2);
 const off=await workAt(b,null,{...resume,offline:true},wrap);
 assert.equal(off.freshness,'last-known');assert.equal(off.receiptDigest,w.receiptDigest);
 await assert.rejects(activate(b,old,assert.fail),/stale/);
 await publish(a,api,h,[],wrap);await pull(b,api);
 assert.equal(active(b).v.sequence,3);assert.equal(active(b).v.commit,h);
 assert.deepEqual(active(b).v.state.withdrawn,['decisions@1']);
 const receipt=Object.keys(db.files).find(x=>x.startsWith('receipts/'));
 db.files[receipt].content=Buffer.from('{}').toString('base64');
 await assert.rejects(workAt(b,api,resume,wrap),/digest/);
});
test('replica handoff requires a separately known digest; replay never overwrites',async t=>{
 const {a,b,api,init}=env(t);
 await restore(b,api,await init());
 const x=await workAt(b,api,{product:'example',work,share:true},wrap);
 assert.equal(x.keepIndependentDigest,true);
 const args={product:'example',work:{...work,phase:'resume'}};
 await assert.rejects(workAt(a,api,args),/independent-receipt/);
 assert.equal((await workAt(a,api,{...args,expectedDigest:x.sharedDigest})).receiptDigest,x.receiptDigest);
 const v=vault(api,active(a).trust);
 await assert.rejects(v.put('release.json',{},null),/conflict/);
});
test('wrong signature, interrupted fetch, corrupt candidate, failed self-check, repaired next release',async t=>{
 const {a,init,first}=env(t);await init();
 const {v,trust,root}=active(a);
 const key=createPrivateKey({key:Buffer.from(wrap(read(path.join(a,'signer.json')).publisher,true),'base64'),type:'pkcs8',format:'der'});
 const bad={...first,[files[0]]:'throw Error("invalid")'};
 const sign=(n,s)=>seal(trust,key,{sequence:n,commit:next,approvals:v.approvals,source:s});
 const pkt=sign(2,bad);
 await assert.rejects(activate(a,{...pkt,signature:'bad'},assert.fail),/release-signature/);
 await assert.rejects(activate(a,pkt,async()=>{throw Error('network')}),/network/);
 await assert.rejects(activate(a,pkt,async()=>first),/source-mismatch/);
 await assert.rejects(activate(a,pkt,async()=>bad),/self-check/);
 assert.equal(active(a).root,root);
 await assert.rejects(runtime(a),/update-pending/);
 await assert.rejects(activate(a,sign(2,first),assert.fail),/conflict/);
 await activate(a,sign(3,first),async()=>first);
 assert.equal(active(a).v.sequence,3);
 const x=active(a);
 fs.appendFileSync(path.join(x.root,files[0]),'change');
 await assert.rejects(runtime(a),/runtime-corrupt/);
 await activate(a,x.stored.packet,async()=>first);assert.equal(active(a).v.sequence,3);
});
test('concurrent writes, local disable, user entry is idempotent and never overwrites another entry',async t=>{
 const d=dir(t);
 const all=await Promise.allSettled([locked(d,async()=>1),locked(d,async()=>2)]);
 assert.equal(all.filter(x=>x.status==='fulfilled').length,1);
 fs.writeFileSync(path.join(d,'DISABLED'),'');
 await assert.rejects(locked(d,async()=>3),/disabled/);
 assert.equal(discovery(d,'trusted'),'installed');assert.equal(discovery(d,'trusted'),'current');
 assert.throws(()=>discovery(d,'unknown'),/preserved/);
});
test('failed first self-check cannot create a vault; an interrupted initial upload rechecks and resumes',async t=>{
 const {db,api,a,first,init}=env(t);
 db.add(h,{...first,[files[0]]:'throw Error("test")'});
 await assert.rejects(init(),/self-check/);
 assert.equal(db.writes.length,0);
 db.add(h,first);
 const flaky=(p,m,b)=>{if(m==='PUT')throw Error('lost');return api(p,m,b);};
 await assert.rejects(enroll(a,flaky,options,wrap),/write-unconfirmed/);
 assert.ok(fs.existsSync(path.join(a,'pending.json')));
 const prior=active(a);
 const ok=await init();
 assert.equal(ok.status,'current');
 assert.equal(active(a).v.tag,prior.v.tag);
 assert.equal(db.writes.length,2);
 assert.ok(!fs.existsSync(path.join(a,'pending.json')));
});
