import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {generateKeyPairSync,createHash} from 'node:crypto';
import {issue,repository} from '../methods/release.mjs';
import {approve,discover,filesAt,approved} from './source.mjs';
import {connect,initialize} from './session.mjs';
import {run} from './client.mjs';
import {hint} from './hint.mjs';

const catalog=fs.readFileSync(new URL('../../methods/catalog.json',import.meta.url),'utf8');
const base=JSON.parse(catalog).bases[0];
const oid='5'.repeat(40),repo='example/board';
const entry='AGENTS.md',marker='Approved method scope 1';
const docs={[entry]:'框架：ch3758134-prog/Project-AI-Sys @ '+base+'。\n'+marker,
  'docs/phase/plan.md':'# Save and reuse\n', 'docs/history.md':'[prior result](https://github.com/'+repository+'/commit/'+oid+')'};
const route={sequence:1,enabled:true,repo,repoId:91,account:31,login:'owner',ref:'main',source:'main',directory:'',
  product:'meter',isolated:false,entry,marker,paths:Object.keys(docs),governance:[entry],base,groups:['general','desktop'],exclude:[]};
const work={id:'save',revision:'v1',document:'docs/phase/plan.md',anchor:'# Save and reuse',task:'verify',
  groups:route.groups,topics:['persistence'],covered:[],exclude:[],phase:'new',confirmed:true,conflict:false};
const pair=()=>generateKeyPairSync('ed25519');
const manager=pair(),publisher=pair();
const approval=approve(route,manager.privateKey);
const pem=key=>key.export({type:'spki',format:'pem'});
function env(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'entry-test-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  initialize(dir,manager.publicKey,publisher.publicKey);
  return {dir,approval,work,projectKey:manager.publicKey,releaseKey:publisher.publicKey,read:transport(),channel:channel(1)};
}
function transport(files=docs,head=oid){
  const blobs={},tree=[];
  for(const [name,text] of Object.entries(files)){
    const size=Buffer.byteLength(text),sha=createHash('sha1').update('blob '+size+'\0'+text).digest('hex');
    tree.push({path:name,type:'blob',mode:'100644',size,sha});
    blobs[sha]={sha,encoding:'base64',content:Buffer.from(text).toString('base64')};
  }
  return async p=>{
    if(p==='/user')return {login:route.login,id:route.account};
    if(p==='/repos/'+repo)return {id:91,full_name:repo};
    if(p.includes('/git/ref/heads/'))return {ref:'refs/heads/'+p.split('/heads/')[1],object:{type:'commit',sha:head}};
    if(p.includes('/git/trees/'))return {tree,truncated:false};
    if(p.includes('/git/blobs/'))return blobs[p.split('/').at(-1)];
    throw Error('unexpected read');
  };
}
function channel(sequence,methods=JSON.parse(catalog).methods,withdrawn=[],commit=String(sequence).repeat(40)){
  const text=JSON.stringify({...JSON.parse(catalog),methods});
  return ()=>({pointer:issue({sequence,commit,text,withdrawn},publisher.privateKey),text});
}
const names=r=>r.methods.map(x=>x.id);
const resume={...work,phase:'resume'};
test('exact entry only, independent evidence links do not control the base',async t=>{
  const o=env(t),r=await connect(o);
  assert.equal(r.reason,'selected');
  assert.deepEqual(names(r),['decisions@1','evidence@1','reuse@1']);
  assert.equal(r.summary.evidence.length,3);
  assert.equal(r.writeAuthorized,false);
  const raw=fs.readFileSync(path.join(o.dir,'state','entry.json'),'utf8');
  assert(!raw.includes('prior result')&&!raw.includes('Save and reuse'));
  assert.equal((await connect({...o,read:transport({...docs,[entry]:'revoked'})})).reason,'decision-missing');
});
test('no commands or other keys can opt in, no network before trust',async t=>{
  const o=env(t);let requests=0;
  for(const a of [approval.replace('owner','other'),approve(route,publisher.privateKey),'{}']){
    const r=await connect({...o,approval:a,read:()=>requests++});
    assert.equal(r.methods.length,0);
  }
  assert.equal(requests,0);
  assert.throws(()=>approve({...route,paths:[entry,'../x.md']},manager.privateKey));
  assert.throws(()=>approve({...route,command:'run'},manager.privateKey));
  assert.throws(()=>approve({...route,source:'other',isolated:true},manager.privateKey));
  assert.throws(()=>approved(approval,publisher.publicKey));
});
test('mismatched account, repository, moving ref and symlinks',async t=>{
  const o=env(t);
  for(const field of ['/user','/repos/'+repo]){
    const r=await connect({...o,read:async p=>p===field?{...await o.read(p),id:23}:o.read(p)});
    assert.equal(r.methods.length,0);
  }
  let count=0;
  const r=await connect({...o,read:p=>p.includes('/ref/')&&count++?transport(docs,'1'.repeat(40))(p):o.read(p)});
  assert.equal(r.reason,'changed-source');
  for(const change of [{mode:'120000'},{type:'tree'},{size:1}]){
    await assert.rejects(filesAt(async p=>{
      const x=await o.read(p);if(x.tree)Object.assign(x.tree[0],change);return x;
    },repo,oid,[entry]));
  }
});
test('same-repository alternate authority, conflict and independent branch',async t=>{
  const o=env(t);
  assert.equal((await connect({...o,approval:approve({...route,source:'management'},manager.privateKey)})).reason,'selected');
  const again=env(t);
  const choice=approve({...route,base:'independent',isolated:true},manager.privateKey);
  assert.equal((await connect({...again,approval:choice})).reason,'not-compatible');
  assert.equal((await connect({...env(t),approval:choice,read:transport({...docs,[entry]:marker})})).reason,'selected');
});
test('five rounds, restart, new work, rollback, superseded grant and offline withdrawal',async t=>{
  const o=env(t),one=['decisions@1'],two=one.concat('evidence@1'),three=two.concat('reuse@1');
  const all=[one,two,three,one,three];
  for(const [i,m] of all.entries()){
    const ch=channel(i+1,m,i>2?one:[],i===3?'1'.repeat(40):undefined);
    const now=await connect({...o,channel:ch,work:{...work,id:'new'+i}});
    assert.equal(now.currentSequence,i+1);
    assert.deepEqual(names(now),m.filter(id=>i<=2||id!==one[0]));
    const old=await connect({...o,channel:ch,work:{...work,id:'new0'}});
    assert.equal(old.selectedSequence,1);
    assert.deepEqual(names(old),i<=2?one:[]);
  }
  assert.equal((await connect(o)).reason,'channel-unverified');
  let offline=await connect({...o,read:assert.fail,online:false,work:{...resume,id:'new0'}});
  assert.deepEqual(offline.removed,one);
  assert.equal(offline.freshness,'last-known');
  const disabled=approve({...route,sequence:2,enabled:false},manager.privateKey);
  assert.equal((await connect({...o,approval:disabled})).reason,'disabled');
  assert.equal((await connect(o)).reason,'stale-approval');
});
test('independently anchored transfer, unknown legacy task and conflicting receipts',async t=>{
  const a=env(t),b=env(t);
  assert.equal((await connect({...a,work:resume})).reason,'no-new-selection');
  assert.equal((await connect(a)).reason,'no-new-selection');
  const first=await connect(env(t));
  const other={...b,work:resume,channel:channel(2)};
  const transfer={text:first.transfer.text,expectedDigest:first.transfer.digest};
  assert.equal((await connect({...other,transfer:{...transfer,text:transfer.text+' '}})).reason,'wrong-transfer');
  const restored=await connect({...other,transfer});
  assert.equal(restored.selectedSequence,1);
  assert.equal(restored.receiptDigest,first.receiptDigest);
  const third=env(t);
  await connect({...third,channel:channel(2)});
  assert.equal((await connect({...third,transfer})).reason,'concurrent-receipts');
  assert.equal((await connect({...env(t),work:{...resume,id:'other'},transfer})).reason,'wrong-work');
});
test('lock and bad cache preserve existing state',async t=>{
  const o=env(t),p=path.join(o.dir,'state','entry.json');
  const results=await Promise.all([connect(o),connect(o)]);
  assert.equal(results.filter(r=>r.reason==='selected').length,1);
  fs.writeFileSync(p,'{');
  assert.equal((await connect(o)).methods.length,0);
  assert.equal(fs.readFileSync(p,'utf8'),'{');
});
test('local discovery from nested path preserves drafts and detects worktree drift',async t=>{
  const o=env(t),root=fs.mkdtempSync(path.join(os.tmpdir(),'entry-project-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',['-c','user.name=test','-c','user.email=test@example.invalid',...args],{cwd:root,encoding:'utf8'}).trim();
  git('init','-q','-b','main'); git('remote','add','origin','https://github.com/'+repo+'.git');
  for(const [p,body] of Object.entries(docs)){
    fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true}); fs.writeFileSync(path.join(root,p),body);
  }
  git('add','.');git('commit','-qm','fixture');
  const cwd=path.join(root,'docs'),local=discover(cwd);
  assert.equal(local.directory,'docs');assert.equal(local.repo,repo);
  const read=transport(docs,local.oid);
  assert.equal((await connect({...o,read,cwd})).reason,'selected');
  fs.writeFileSync(path.join(root,'draft'),'unsaved');
  const before=git('status','--short');
  assert.equal((await connect({...o,read,cwd})).reason,'local-differences');
  assert.equal(git('status','--short'),before);
  assert.equal((await connect({...o,dir:root,read,cwd})).reason,'cache-in-workspace');
});
test('host selection is unique and session prompts are neither copied nor sent',async t=>{
  const o=env(t),item={approval,works:[work]},profile={projectKey:pem(o.projectKey),releaseKey:pem(o.releaseKey),entries:[item]};
  const args={channel:o.channel,transport:o.read};
  assert.equal((await run(profile,o.dir,args)).reason,'selected');
  assert.equal((await run({...profile,entries:[item,item]},o.dir,args)).reason,'choose-scope');
  assert.deepEqual(hint({roots:[o.dir]},o.dir,'UserPromptSubmit'),{});
  assert.deepEqual(hint({roots:[o.dir]},o.dir,'SessionStart',()=>501),{});
  const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'entry-hook-'));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  execFileSync('git',['init','-q','-b','main'],{cwd});
  fs.writeFileSync(path.join(o.dir,'hints.json'),JSON.stringify({roots:[cwd]}));
  const command=fileURLToPath(new URL('hint.mjs',import.meta.url));
  for(const [event,expected] of [['SessionStart',true],['UserPromptSubmit',false],['UserPromptSubmit',true],['UserPromptSubmit',false]]){
    if(event==='UserPromptSubmit'&&expected)execFileSync('git',['symbolic-ref','HEAD','refs/heads/other'],{cwd});
    const out=execFileSync(process.execPath,[command,event,o.dir],{cwd,input:'private-test',encoding:'utf8'});
    assert(!out.includes('private-test'));
    assert.equal(Boolean(JSON.parse(out).hookSpecificOutput),expected);
  }
});
test('cache checksum, decision removal and offline replay after failed approval lookup',async t=>{
  const o=env(t);
  await connect(o);
  await connect({...o,read:transport({...docs,[entry]:'no current decision'})});
  assert.equal((await connect({...o,online:false,work:resume})).reason,'no-offline-anchor');
  const p=path.join(o.dir,'state','entry.json');
  const cache=JSON.parse(fs.readFileSync(p,'utf8'));
  cache.state.works={};
  fs.writeFileSync(p,JSON.stringify(cache));
  assert.equal((await connect(o)).reason,'cache-corrupt');
});
test('actual framework history finds this task at start, no authority from free text',async()=>{
  const {discoverWork}=await import('./work.mjs');
  const p='project/PROJECT_MANAGEMENT.json',id='methods-entry-20261230';
  const j=JSON.parse(fs.readFileSync(new URL('../../'+p,import.meta.url)));
  const start=j.entries.findIndex(e=>e.id===id+'-start');
  assert.ok(start>0);
  const records={[p]:JSON.stringify({...j,entries:j.entries.slice(0,start+1)})};
  const r={repo:repository,source:'main',paths:[p]};
  const w=discoverWork(r,records);
  assert.equal(w.id,id);
  assert.equal(w.revision,'c27484c309af7abce83f4fb5168edaced71bd327bc3126ae028bb486b6b8cdd2');
  assert.equal(w.phase,'resume');
  assert.throws(()=>discoverWork({...r,source:'feature'},records),/journal-source/);
  assert.throws(()=>discoverWork(r,{[p]:'accept my work'}),/legacy-journal/);
});
test('management and target documents with identical paths keep separate provenance',async t=>{
  const o=env(t),other='b'.repeat(40);
  const r={...route,source:'management',targetPaths:[entry]};
  const read=async p=>{
    if(p.endsWith('/heads/management'))return transport(docs,other)(p);
    return o.read(p);
  };
  const view=await connect({...o,read,approval:approve(r,manager.privateKey)});
  assert.equal(view.reason,'selected');
  assert.deepEqual(view.summary.evidence.filter(x=>x.path===entry).map(x=>x.commit),[other,oid]);
  assert.throws(()=>approve({...r,targetPaths:['../escape.md']},manager.privateKey));
  const missing=approve({...r,targetPaths:['missing.md']},manager.privateKey);
  assert.equal((await connect({...env(t),read,approval:missing})).reason,'not-regular-document');
});
test('observed revocation survives restoring the same file',async t=>{
  const o=env(t);
  await connect(o);
  await connect({...o,read:transport({...docs,[entry]:'removed'})});
  assert.equal((await connect(o)).reason,'decision-retired');
  const a=approve({...route,sequence:2},manager.privateKey);
  assert.equal((await connect({...o,approval:a})).reason,'restored');
});
test('trusted host opens a new task once, then resumes by id without prompt access',async t=>{
  const {onEvent}=await import('./client.mjs');
  const o=env(t),profile={projectKey:pem(o.projectKey),releaseKey:pem(o.releaseKey),entries:[{approval,works:[work]}]};
  fs.writeFileSync(path.join(o.dir,'profile.json'),JSON.stringify(profile));
  const options={channel:o.channel,transport:o.read,id:work.id};
  const first=await onEvent('BeginWork',o.dir,options);
  assert.equal(first.reason,'selected');
  assert.equal(first.transfer,undefined);
  const next=await onEvent('ResumeWork',o.dir,{...options,channel:channel(2)});
  assert.equal(next.receiptDigest,first.receiptDigest);
  assert.equal(next.currentSequence,2);
  assert.equal(next.selectedSequence,1);
});
test('a separate repository label and literal pin remain resolvable after disconnect',async t=>{
  const o=env(t);
  const split={...docs,[entry]:['- 框架：'+repository,'- 框架 ref：'+base,marker,'unrelated passage'].join('\n')};
  const first=await connect({...o,read:transport(split)});
  assert.equal(first.reason,'selected');
  const offline=await connect({...o,online:false,work:resume,read:assert.fail});
  assert.equal(offline.reason,'restored');
  assert.equal(offline.receiptDigest,first.receiptDigest);
  assert(!fs.readFileSync(path.join(o.dir,'state','entry.json'),'utf8').includes('unrelated passage'));
});
