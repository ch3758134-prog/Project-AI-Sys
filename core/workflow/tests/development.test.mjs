import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {git, remoteHead, workInfo, JOURNAL, env, executable} from '../git.mjs';
import {readJournal, TASKS} from '../contract.mjs';
import {sha, read} from '../state.mjs';

const cli=fileURLToPath(new URL('../pais-lab.mjs',import.meta.url));
test('CAN-Lab real development on Windows', {skip:process.platform!=='win32',timeout:600000},()=>{
  const base=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'r1-dev-'));
  const root=path.join(base,'lab'), work=path.join(root,'work'), remote=path.join(root,'remote.git');
  const file=path.join(work,'CanLab','Program.cs');
  const report=[], record=(entry)=>{report.push(entry);console.log(JSON.stringify(entry));};
  const phase=(op,...args)=>{
    const start=performance.now();
    const r=spawnSync(process.execPath,[cli,op,'--root',root,...args],{encoding:'utf8',timeout:205000});
    assert.ok(r.stdout,r.stderr||String(r.error));const resp=JSON.parse(r.stdout);
    const ms=Math.round(performance.now()-start);
    record({op,code:r.status,ms,head:resp.result?.head,reason:resp.message});
    return {...resp,ms};
  };
  const run=(...args)=>{const r=phase(...args);assert.ok(r.ok,r.message);return r;};
  const change=message=>{
    git(root,work,['add','--','CanLab/Program.cs']);git(root,work,['commit','-m',message]);
    return workInfo(root).head;
  };
  const probe=()=>run('status').result;
  const observed=()=>{const s=probe();const ev=s.run;
    if(ev)record({run:ev.id,work:ev.work,candidate:ev.candidate,tree:ev.tree,profile:ev.verifierSha,started:ev.started,ended:ev.ended,passed:ev.passed,error:ev.error,commands:ev.commands.map(c=>[c.mode,c.index,c.exit,c.mode==='vector'?c.stdout.trim():c.stdout.slice(-220)])});
    return ev;};
  const [one,two]=TASKS;
  try {
    const initial=run('init').result.head;
    const start=run('begin','--work',one);
    assert.equal(start.result.aligned,true);const R=start.result.head;
    const cliDll=path.resolve(path.dirname(cli),'../control/bin/Release/net10.0/Pais.Control.dll');
    const observation=spawnSync(executable('dotnet'),[cliDll,'status',work,'--json'],{env:env(root),encoding:'utf8',cwd:root,timeout:15000});
    const seen=JSON.parse(observation.stdout);
    assert.equal(seen.git.head,R);assert.equal(seen.git.state,'available');record({R0Observed:seen.git.head});
    fs.writeFileSync(file,'invalid C#;\n');
    const broken=change('Exercise rejection of an actual build failure');
    const noBuild=phase('submit','--candidate',broken),result=observed();
    assert.equal(noBuild.code,3,noBuild.message);assert.ok(result.commands[0].exit!==0);
    assert.equal(result.commands[0].mode,'build');assert.equal(result.passed,false);assert.equal(remoteHead(root),R);
    const body=`using System.Buffers.Binary;
using System.Text.Json;

if (args.Length != 2 || args[0] != "321" || args[1].Length != 8 || !args[1].All(Uri.IsHexDigit))
    return 1;
byte[] bytes = Convert.FromHexString(args[1]);
var ch1 = BinaryPrimitives.ReadUInt16BigEndian(bytes);
var ch2 = BinaryPrimitives.ReadUInt16BigEndian(bytes.AsSpan(2));
Console.WriteLine(JsonSerializer.Serialize(new { ch1, ch2 }));
return 0;
`;
    fs.writeFileSync(file,body);
    const bad=change('LAB-1 first decode attempt: check byte order');
    const fail=phase('submit','--candidate',bad);const negative=observed();
    assert.equal(fail.code,3,fail.message);assert.equal(remoteHead(root),R);
    assert.equal(negative.commands[0].exit,0);
    assert.deepEqual(JSON.parse(negative.commands[1].stdout),{ch1:31488,ch2:51201});
    fs.writeFileSync(file,body.replaceAll('BigEndian','LittleEndian'));
    const before=sha(fs.readFileSync(file)),info=workInfo(root);
    assert.equal(probe().work.dirty,true);
    assert.equal(run('recover').result.aligned,false);
    assert.deepEqual(workInfo(root),info);assert.equal(sha(fs.readFileSync(file)),before);
    const C=change('LAB-1 read both unsigned counts in little-endian order');
    fs.appendFileSync(file,'// later unsaved draft\n');
    const draft=fs.readFileSync(file),dirty=workInfo(root);
    const sub=phase('submit','--candidate',C);const good=observed();
    assert.ok(sub.ok,sub.message);assert.equal(good.passed,true);assert.equal(good.candidate,C);
    assert.equal(good.commands.length,4);assert.notEqual(C,bad);
    assert.deepEqual(workInfo(root),dirty);assert.deepEqual(fs.readFileSync(file),draft);
    const M=remoteHead(root);assert.equal(M,sub.result.head);
    assert.equal(git(root,remote,['rev-parse',M+'^']),C);
    assert.equal(git(root,remote,['diff','--name-only',C,M]),JOURNAL);
    assert.equal(readJournal(root,remote,M).state.works[0].submission.version,C);
    assert.equal(phase('accept','--work',one,'--candidate',bad).code,3);
    assert.equal(phase('authorize','--work',two).code,3);
    // Remove only the exact draft added by this test in its own fixture.
    fs.writeFileSync(file,draft.subarray(0,draft.length-Buffer.byteLength('// later unsaved draft\n')));
    assert.equal(run('recover').result.aligned,true);
    const accept=run('accept','--work',one,'--candidate',C);
    const after=probe();assert.equal(after.works[0].state,'accepted');assert.equal(after.works[1].state,'planned');
    assert.equal(phase('begin','--work',two).code,3);
    record({initial,R,bad,C,M,accepted:accept.result.head,LAB1:'accepted in lab only'});
    const plain=measureOrdinary(root,fs.readFileSync(file),read(path.join(root,'authority','profile.json')).tasks[0].vectors,base);
    const verificationMs=Date.parse(good.ended)-Date.parse(good.started);
    const overheadMs=start.ms+sub.ms+accept.ms-verificationMs;
    record({plain,managed:{actions:['begin','submit','accept'],verificationMs,overheadMs}});
    assert.ok(overheadMs>=0&&overheadMs<=60000);

    // Only after LAB-1 has independent evidence and explicit simulated owner acceptance.
    const assigned=run('authorize','--work',two).result;
    const R2=run('begin','--work',two).result.head;
    const current=fs.readFileSync(file,'utf8');
    assert.ok(current.includes('    return 1;'));
    fs.writeFileSync(file,current.replace('    return 1;',`{
    Console.WriteLine(JsonSerializer.Serialize(new { error = "invalid-frame" }));
    return 2;
}`));
    const C2=change('LAB-2 return explicit JSON and exit 2 for invalid frames');
    const interrupt=spawnSync(process.execPath,[fileURLToPath(new URL('./interrupt-receipt.mjs',import.meta.url)),root,C2],{encoding:'utf8',timeout:205000});
    assert.equal(interrupt.status,86,interrupt.stderr);
    const pending=probe();assert.equal(pending.intent.operation,'submit');
    const M2=remoteHead(root);assert.equal(pending.intent.M,M2);
    assert.equal(pending.expectedRemote,R2);assert.equal(pending.consistent,false);
    const receipt=run('recover').result;assert.equal(receipt.recovered,true);
    assert.equal(receipt.head,M2);
    const result2=observed();
    assert.equal(result2.candidate,C2);assert.equal(result2.passed,true);assert.equal(result2.commands.length,9);
    assert.equal(run('recover').result.aligned,true);
    assert.equal(git(root,remote,['rev-parse',M2+'^']),C2);
    assert.equal(git(root,remote,['diff','--name-only',C2,M2]),JOURNAL);
    const receiptEvents=readJournal(root,remote,M2).j.entries.filter(e=>e.id===pending.intent.eventId);
    assert.equal(receiptEvents.length,1);
    const evidence=path.join(root,'state','runs',result2.id,'result.json');
    const bytes=fs.readFileSync(evidence);fs.writeFileSync(evidence,JSON.stringify({...result2,candidate:C}));
    assert.equal(phase('accept','--work',two,'--candidate',C2).ok,false);
    assert.equal(remoteHead(root),M2);fs.writeFileSync(evidence,bytes);
    const last=run('accept','--work',two,'--candidate',C2).result.head;
    const completed=probe();
    assert.equal(completed.active,null);assert.equal(completed.consistent,true);
    assert.deepEqual(completed.works.map(w=>[w.state,w.candidate]),[['accepted',C],['accepted',C2]]);
    record({assigned:assigned.head,R2,C2,M2,accepted:last,LAB2:'accepted in lab only',recoveredOnce:true});
    assert.equal(phase('begin','--work',two).code,3);
    assert.equal(remoteHead(root),last);
  }finally{
    if(process.env.RUNNER_TEMP&&process.env.GITHUB_ACTIONS==='true'){
      const out=path.join(process.env.RUNNER_TEMP,'r1-evidence');
      fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'development.json'),JSON.stringify(report,null,2));
      const runs=path.join(root,'state','runs');
      if(fs.existsSync(runs))for(const id of fs.readdirSync(runs)){
        const ev=path.join(runs,id,'result.json');
        if(fs.existsSync(ev))fs.copyFileSync(ev,path.join(out,id+'.json'));
      }
      if(fs.existsSync(remote))git(root,remote,['bundle','create',path.join(out,'can-lab.bundle'),'refs/heads/main']);
    }
    fs.rmSync(base,{recursive:true,force:true});
  }
});

function measureOrdinary(root, source, vectors, base) {
  const plain=path.join(root,'ordinary');
  const started=performance.now();
  git(root,base,['init','--initial-branch=main',plain]);
  git(root,plain,['config','user.name','Ordinary fixture']);git(root,plain,['config','user.email','ordinary@example.invalid']);
  fs.copyFileSync(path.resolve(path.dirname(cli),'lab','CanLab.csproj'),path.join(plain,'CanLab.csproj'));
  fs.copyFileSync(path.resolve(path.dirname(cli),'lab','Program.cs'),path.join(plain,'Program.cs'));
  git(root,plain,['add','.']);git(root,plain,['commit','-m','baseline']);
  const prepared=performance.now();
  fs.writeFileSync(path.join(plain,'Program.cs'),source);git(root,plain,['add','Program.cs']);git(root,plain,['commit','-m','implement decode']);
  const committed=performance.now(),dotnet=executable('dotnet');
  const invoke=(args,exit=0)=>{
    const p=spawnSync(dotnet,args,{cwd:plain,env:env(root),timeout:120000,encoding:'utf8'});
    assert.equal(p.status,exit,String(p.stderr)+String(p.stdout));return p.stdout.trim();
  };
  invoke(['build','CanLab.csproj','-c','Release','--disable-build-servers','-p:NuGetAudit=false','-p:RestoreSources='+path.join(root,'state','packages')]);
  for(const v of vectors)assert.deepEqual(JSON.parse(invoke(['bin/Release/net10.0/CanLab.dll',...v.args],v.exit)),v.output);
  return {setupMs:Math.round(prepared-started),editAndCommitMs:Math.round(committed-prepared),buildAndTestMs:Math.round(performance.now()-committed),managementActions:0};
}
