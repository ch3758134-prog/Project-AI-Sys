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
const base=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'pais-r1-protocol-'));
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
  assert.equal(resumed.nextStep,'continue-current-work');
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
  const intent={schema:'pais/r1-lab-intent/1',id:id(),operation:'begin',R:b.head,C:b.head,M:m,cloneId:path.basename(dir),journalSha:sha(payload),next,eventId:e.id,at:stamp()};
  atomic(statePath(root,'intent.json'),intent);
  assert.equal((await recover(root)).state,'not-applied');assert.equal(remoteHead(root),b.head);
  await assert.rejects(recover(root,id()),/exact pending ID/);
  assert.equal(remoteHead(root),b.head);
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
test('malformed state, writer conflicts, expiry and unsupported history fail closed',async()=>{
  const root=make('gates'), start=init(root),active=statePath(root,'active.json'),lock=statePath(root,'writer.lock');
  const before=read(active);
  fs.writeFileSync(lock,json({schema:'pais/r1-lab-lock/1',pid:process.pid,id:id(),at:stamp()}));
  await assert.rejects(begin(root,'lab-decode-1'),/lock/);
  await assert.rejects(recover(root),/alive or unknown/);
  fs.unlinkSync(lock);
  fs.writeFileSync(active,'{"schema":');
  assert.throws(()=>status(root),/JSON/);assert.equal(remoteHead(root),start.head);
  fs.writeFileSync(active,json(before));
  await assert.rejects(begin(root,'unknown'),/Unknown work/);
  const began=await begin(root,'lab-decode-1');
  const saved=read(active),expired=structuredClone(saved);
  expired.active.started=new Date(Date.now()-1201000).toISOString();
  expired.active.deadline=new Date(Date.parse(expired.active.started)+1200000).toISOString();
  atomic(active,expired);
  await assert.rejects(submit(root,began.head),/expired/);
  atomic(active,saved);
  const dir=work(root),R=began.head;
  git(root,dir,['switch','-c','side']);
  fs.writeFileSync(file(root),'// side\n');git(root,dir,['add','CanLab/Program.cs']);git(root,dir,['commit','-m','side']);git(root,dir,['switch','main']);
  git(root,dir,['merge','--no-ff','-m','merge counterexample','side']);
  const merged=workInfo(root).head;
  assert.throws(()=>checkCandidate(root,R,merged,merged),/Nonlinear/);
  assert.equal(remoteHead(root),R);
});
test('reject path aliases and fixed design changes, preserve actual Git history',async()=>{
  const root=make('aliases');const b=init(root);
  const alias=make('junction');
  fs.symlinkSync(root,alias,process.platform==='win32'?'junction':'dir');
  assert.throws(()=>status(alias),/Symlink|Noncanonical/);
  const target=path.join(root,'authority','verifier','lab','verify.mjs');
  fs.appendFileSync(target,'\n');
  await assert.rejects(begin(root,'lab-decode-1'),/authority mismatch/);
  assert.equal(remoteHead(root),b.head);
});
test('candidate touching design, M2 or nonregular paths never reaches verifier',async()=>{
  const root=make('bounds');init(root);const R=(await begin(root,'lab-decode-1')).head;
  const dir=work(root);
  for(const f of ['DESIGN.md',JOURNAL,'CanLab/CanLab.csproj']){
    const branch='test-'+id();
    git(root,dir,['switch','-c',branch,R]);fs.appendFileSync(path.join(dir,f),'\n');
    git(root,dir,['add','--',f]);git(root,dir,['commit','-m','out of scope']);
    const c=git(root,dir,['rev-parse','HEAD']);assert.throws(()=>checkCandidate(root,R,c,c),/disallowed path/);
  }
  git(root,dir,['switch','main']);
  git(root,dir,['update-index','--chmod=+x','CanLab/Program.cs']);git(root,dir,['commit','-m','mode change']);
  const changed=workInfo(root).head;assert.throws(()=>checkCandidate(root,R,changed,changed),/mode invalid/);
  assert.equal(remoteHead(root),R);
});
test('explicit same-intent retry is single-use and real divergent push is rejected',async()=>{
  const root=make('retry'),b=init(root),remote=path.join(root,'remote.git');
  const clone=path.join(root,'scratch',id());cloneExact(root,remote,clone,b.head);
  const v=readJournal(root,remote,b.head),e=event({kind:'transition',id:'lab-decode-1',action:'start',note:'Interrupted before push'});
  const payload=json(extend(v.j,e));
  fs.writeFileSync(path.join(clone,...JOURNAL.split('/')),payload);git(root,clone,['add',JOURNAL]);git(root,clone,['commit','-m','start']);
  const m=git(root,clone,['rev-parse','HEAD']),started=stamp();
  const next={schema:'pais/r1-lab-active/1',expectedRemote:m,journalSha:sha(payload),active:{work:'lab-decode-1',startCommit:m,started,deadline:new Date(Date.parse(started)+1200000).toISOString(),lastStep:'begun',candidate:null,latestRun:null}};
  const i={schema:'pais/r1-lab-intent/1',id:id(),operation:'begin',R:b.head,C:b.head,M:m,cloneId:path.basename(clone),journalSha:sha(payload),next,eventId:e.id,at:stamp()};
  atomic(statePath(root,'intent.json'),i);
  assert.equal((await recover(root,i.id)).retried,true);
  assert.equal(remoteHead(root),m);
  await assert.rejects(recover(root,i.id),/No pending/);
  commit(root,'// divergent local work\n');
  const pushed=git(root,work(root),['push','--',remote,'HEAD:'+REF],{allowFailure:true});
  assert.notEqual(pushed.status,0);assert.equal(remoteHead(root),m);
});
test('refuse truncated or duplicate journal and damaged state, check stale locks',async()=>{
  const root=make('corrupt'), b=init(root),dir=path.join(root,'scratch',id());
  cloneExact(root,path.join(root,'remote.git'),dir,b.head);
  const file=path.join(dir,...JOURNAL.split('/')),orig=read(file),remove=structuredClone(orig),dup=structuredClone(orig);
  remove.entries.pop();dup.entries.push(dup.entries.at(-1));
  for(const bad of [remove,dup]){
    fs.writeFileSync(file,json(bad));git(root,dir,['add',JOURNAL]);git(root,dir,['commit','-m','invalid journal']);
    const c=git(root,dir,['rev-parse','HEAD']);
    assert.throws(()=>readJournal(root,dir,c,sha(json(orig))),/M2 bytes/);
    if(bad===dup)assert.throws(()=>readJournal(root,dir,c),/重复/);
  }
  const a=statePath(root,'active.json'),saved=read(a);
  fs.writeFileSync(a,json({...saved,extra:true}));assert.throws(()=>status(root),/fields invalid/);
  fs.writeFileSync(a,json(saved));
  const lock=statePath(root,'writer.lock');
  fs.writeFileSync(lock,'{}');await assert.rejects(recover(root),/fields invalid/);
  assert.equal(fs.readFileSync(lock,'utf8'),'{}');fs.unlinkSync(lock);
  const child=spawnSync(process.execPath,['-e','process.exit(0)']);
  fs.writeFileSync(lock,json({schema:'pais/r1-lab-lock/1',id:id(),pid:child.pid,at:stamp()}));
  assert.equal((await recover(root)).head,b.head);
  assert.equal(fs.existsSync(lock),false);
  assert.equal(remoteHead(root),b.head);
});
