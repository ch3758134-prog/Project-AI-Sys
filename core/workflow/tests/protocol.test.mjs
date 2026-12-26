import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { init, begin, authorize, status, submit, recover } from '../workflow.mjs';
import { git, remoteHead, workInfo, checkCandidate, cloneExact, JOURNAL, REF } from '../git.mjs';
import { strictJson, atomic, read, sha, json, id, stamp, statePath } from '../state.mjs';
import { extend, event, readJournal } from '../contract.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),cli=path.resolve(here,'../pais-lab.mjs');
const base=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'pais-r1-protocol-'));
const make=name=>path.join(base,name);
const work=root=>path.join(root,'work');
const file=root=>path.join(work(root),'CanLab','Program.cs');
const commit=(root,content)=>{fs.writeFileSync(file(root),content);git(root,work(root),['add','--','CanLab/Program.cs']);git(root,work(root),['commit','-m','ordinary developer change']);return workInfo(root).head;};
const command=(root,op,...args)=>spawnSync(process.execPath,[cli,op,'--root',root,...args],{encoding:'utf8',timeout:30000});
test('strict JSON rejects duplicate escaped keys and trailing bytes',()=>{assert.throws(()=>strictJson('{"x":1,"\\u0078":2}'),/Duplicate/);assert.throws(()=>strictJson('{"a":1}x'));assert.deepEqual(strictJson('{"a":[1,true,null]}'),{a:[1,true,null]});});
test('real init, gate, begin, scope, interrupted work, and fail-closed unavailable verifier',async()=>{
  const root=make('normal'),b=init(root); assert.equal(remoteHead(root),b.head);
  assert.throws(()=>init(root),/existing/);
  await assert.rejects(authorize(root,'lab-invalid-2'),/Prerequisite/);
  assert.equal(remoteHead(root),b.head);
  const started=await begin(root,'lab-decode-1');assert.equal(started.aligned,true);assert.equal(remoteHead(root),started.head);
  await assert.rejects(begin(root,'lab-decode-1'),/assigned|active/);
  const st=status(root);assert.equal(st.works[0].state,'active');assert.equal(st.works[1].state,'planned');
  const original=fs.readFileSync(file(root),'utf8');const candidate=commit(root,original+'\n// ordinary developer checkpoint\n');
  assert.match(checkCandidate(root,started.head,candidate,candidate),/^[0-9a-f]{40}$/);
  fs.appendFileSync(file(root),'// uncommitted interruption\n');const dirty=workInfo(root),bytes=fs.readFileSync(file(root));
  const r=command(root,'status');assert.equal(r.status,0,r.stdout);const resumed=JSON.parse(r.stdout).result;assert.equal(resumed.active.work,'lab-decode-1');assert.equal(resumed.work.dirty,true);assert.equal(resumed.work.head,candidate);
  const recovered=await recover(root);assert.equal(recovered.aligned,false);assert.deepEqual(fs.readFileSync(file(root)),bytes);
  if(process.platform!=='win32'){
    await assert.rejects(submit(root,candidate),/Windows x64/);assert.equal(remoteHead(root),started.head);
    assert.equal(status(root).active.lastStep,'verification-unavailable');assert.deepEqual(workInfo(root),dirty);assert.deepEqual(fs.readFileSync(file(root)),bytes);
  }
  // Real out-of-scope commit followed by a revert must still be refused.
  fs.writeFileSync(path.join(work(root),'extra.txt'),'outside scope');
  git(root,work(root),['add','extra.txt']);git(root,work(root),['commit','-m','outside scope']);
  git(root,work(root),['rm','--','extra.txt']);git(root,work(root),['commit','-m','revert outside scope']);
  const outside=workInfo(root).head;assert.throws(()=>checkCandidate(root,started.head,outside,outside),/disallowed path/);
  assert.throws(()=>checkCandidate(root,started.head,'a'.repeat(40),outside),/history/);
  assert.equal(remoteHead(root),started.head);
});
test('actual remote external ordinary push is detectable, not prevented',async()=>{
  const root=make('external'),b=init(root);
  const other=path.join(root,'scratch',id());cloneExact(root,path.join(root,'remote.git'),other,b.head);
  fs.writeFileSync(path.join(other,'external.txt'),'direct Git operation');
  git(root,other,['add','external.txt']);git(root,other,['commit','-m','direct outside entry']);git(root,other,['push','--',path.join(root,'remote.git'),'HEAD:'+REF]);
  assert.notEqual(remoteHead(root),b.head);assert.equal(status(root).consistent,false);await assert.rejects(begin(root,'lab-decode-1'),/Remote changed/);
});
test('real pushed management commit with missing receipt reconciles exactly once',async()=>{
  const root=make('receipt'),b=init(root),remote=path.join(root,'remote.git');const v=readJournal(root,remote,b.head);
  const dir=path.join(root,'scratch',id());cloneExact(root,remote,dir,b.head);
  const e=event({kind:'transition',id:'lab-decode-1',action:'start',note:'Receipt interruption fixture; genuine M2 event'}),payload=json(extend(v.j,e));
  fs.writeFileSync(path.join(dir,...JOURNAL.split('/')),payload);git(root,dir,['add',JOURNAL]);git(root,dir,['commit','-m','actual management-only fixture']);
  const m=git(root,dir,['rev-parse','HEAD']),started=stamp();
  const next={schema:'pais/r1-lab-active/1',expectedRemote:m,journalSha:sha(payload),active:{work:'lab-decode-1',startCommit:m,started,deadline:new Date(Date.parse(started)+1200000).toISOString(),lastStep:'begun',candidate:null,latestRun:null}};
  const intent={schema:'pais/r1-lab-intent/1',id:id(),operation:'begin',R:b.head,C:b.head,M:m,journalSha:sha(payload),next,eventId:e.id,at:stamp()};
  atomic(statePath(root,'intent.json'),intent);
  assert.equal((await recover(root)).state,'not-applied');assert.equal(remoteHead(root),b.head);
  // Actual Git transport, deliberately omit receipt update to exercise recovery.
  git(root,dir,['push','--',remote,m+':'+REF]);assert.equal(remoteHead(root),m);
  assert.equal((await recover(root)).recovered,true);assert.equal(status(root).expectedRemote,m);
  assert.equal(readJournal(root,remote,m).j.entries.filter(x=>x.id===e.id).length,1);
  assert.equal((await recover(root)).aligned,true);assert.equal(remoteHead(root),m);
});
test('authority tampering and wrong remote are rejected without mutation',async()=>{
  const root=make('authority'),b=init(root);const profile=path.join(root,'authority','profile.json');const bytes=fs.readFileSync(profile);fs.appendFileSync(profile,'\n');
  await assert.rejects(begin(root,'lab-decode-1'),/Authority/);fs.writeFileSync(profile,bytes);
  git(root,work(root),['config','remote.origin.url',path.join(base,'wrong.git')]);
  await assert.rejects(begin(root,'lab-decode-1'),/Wrong remote/);assert.equal(remoteHead(root),b.head);
});
test.after(()=>{fs.rmSync(base,{recursive:true,force:true});});
