import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {check} from './check.mjs';
import {sha} from '../workflow/state.mjs';
const local=p=>fileURLToPath(new URL(p,import.meta.url));
const names=['./r1-policy.json','./r1-evidence.json','../../project/PROJECT_MANAGEMENT.json'].map(local);
const [policy,ev,journal]=names.map(p=>readFileSync(p));
const p=JSON.parse(policy),e=JSON.parse(ev),j=JSON.parse(journal),c=p.candidate;
const time=Date.parse('2026-12-26T09:18:00Z');
const buf=x=>Buffer.from(JSON.stringify(x));
const run=(replacement=e)=>{const b=buf(replacement);return check(buf({...p,evidenceSha256:sha(b)}),b,journal,c,time);};
test('V01 real R1 submission and Windows record match at review time',()=>{
  const x=check(policy,ev,journal,c,time);assert.equal(x.work,p.work);assert.equal(x.ok,true);assert.equal(x.formalSyncAuthorized,false);
  assert.deepEqual(names.map(f=>sha(readFileSync(f))),[policy,ev,journal].map(sha));
});
test('V02 reject stale or mismatched observations even when fixture digests match',()=>{
  const bad={candidate:'a'.repeat(40),checkout:'b'.repeat(40),repo:'other/repo',ref:'refs/heads/elsewhere',run:1,job:2,attempt:9,jobName:'wrong',artifact:1,artifactDigest:'sha256:'+'0'.repeat(64),workflow:'wrong.yml',expired:true,expiresAt:'2025-01-01T00:00:00Z',runState:'queued',jobState:'in_progress',jobResult:'failure',runResult:'cancelled'};
  for(const [k,v] of Object.entries(bad))assert.throws(()=>run({...e,[k]:v}),k);
  for(const x of [{passed:12},{skipped:1},{failed:1}]){
    const m=structuredClone(e);Object.assign(m.checks.workflow,x);assert.throws(()=>run(m),/incomplete/);
  }
  const partial=structuredClone(e);delete partial.checks.binding;assert.throws(()=>run(partial));
  assert.throws(()=>check(policy,Buffer.concat([ev,Buffer.from(' ')]),journal,c,time),/digest/);
  assert.throws(()=>check(policy,ev,journal,'f'.repeat(40),time),/candidate/);
  assert.throws(()=>check(policy,ev,journal,c,Date.parse(e.expiresAt)),/expired/);
  assert.throws(()=>check(policy,Buffer.from('{"run":1,"run":1}'),journal,c,time),/Duplicate/);
});
test('V03 validate the actual M2 history, source and effective prerequisites',()=>{
  const sub=j.entries.findIndex(x=>x.command.id===p.work&&x.command.action==='submit');
  assert.ok(sub>0);
  const change=entries=>check(policy,ev,buf({...j,entries}),c,time);
  assert.throws(()=>change(j.entries.slice(0,sub)),/no current/);
  assert.throws(()=>change([...j.entries,j.entries[0]]));
  const copy=structuredClone(j.entries);copy[sub].command.version='1'.repeat(40);
  assert.throws(()=>change(copy),/submitted source/);
  assert.throws(()=>change([...j.entries,{id:'test-reopen',at:new Date(time).toISOString(),actor:{name:'fixture',role:'manager'},command:{kind:'transition',id:'r0a-github-account-binding-20261224',action:'reopen',note:'isolated regression'}}]),/prerequisite/);
});
test('V04 CLI read errors, option validation and no production permission',()=>{
  for(const [args,code] of [[['--policy','a','--policy','b'],2],[['--policy',names[0],'--evidence',names[1],'--journal',local('./no-such-journal'),'--candidate',c],4]]){
    const r=spawnSync(process.execPath,[local('./check.mjs'),...args],{encoding:'utf8'});
    assert.equal(r.status,code,r.stderr);assert.equal(JSON.parse(r.stdout).formalSyncAuthorized,false);
  }
});
