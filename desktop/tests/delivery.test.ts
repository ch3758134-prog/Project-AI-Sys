import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {handover} from '../src/renderer/handover.ts';
import {parseJournal,append} from '../src/shared/management.ts';

const {inspectRemote}=await import('../../core/continuity/'+'desktop.mjs');
const {resolveSource}=await import('../../core/continuity/'+'intake.mjs');
const {attempt}=await import('../../core/evidence/'+'attempt.mjs');
const {review,compare}=await import('../../core/evidence/'+'delivery.mjs');
const journal='project/PROJECT_MANAGEMENT.json',repo='ch3758134-prog/Project-AI-Sys';
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
const branch='main',work='desktop-d52-20261229',oid='a'.repeat(40),tree='b'.repeat(40);
function data(n=243){
 const j=JSON.parse(fs.readFileSync('../'+journal,'utf8'));
 j.entries=j.entries.slice(0,n);return j;
}
async function snap(n:number,change=false){
 const j=data(n);if(change)j.entries.at(-1).command.note+=' changed';
 const buf=Buffer.from(JSON.stringify(j));
 return inspectRemote({repo,branch,login:''},async(u:string)=>{
   if(u.endsWith(repo))return {id:1,full_name:repo};
   if(u.includes('/git/ref/'))return {ref:'refs/heads/main',object:{sha:oid,type:'commit'}};
   if(u.includes('/trees/'))return {truncated:false,tree:[{path:journal,sha:oid,type:'blob',mode:'100644',size:buf.length}]};
   if(u.includes('/blobs/'))return {sha:oid,encoding:'base64',content:buf.toString('base64')};
   throw Error();
 });
}
test('D5.2: submitted code, accepted evidence and idle guidance stay separate',async()=>{
 const first=await snap(237),v=await snap(239);
 assert.equal(first.rows[0].state,'submitted');assert.equal(first.accepted.testRun,52479410769);
 assert.equal(v.accepted.tested,'dc67558171c632a9ee2dd58bf5e6048443b814d7');
 assert.equal(v.accepted.testRun,52507910353);assert.equal(v.accepted.reportAt.slice(0,8),'2ef0e077');
 const m=handover(v,'');assert.equal(m.held.length,16);assert.match(m.guidance,/暂无需要操作/);
 assert.match(handover({...v,attention:true},'').guidance,/重点受阻/);
 assert.match(handover(v,m.held[0].id).guidance,/阻塞/);
 assert.match(handover({...v,next:'reconcile'},'').guidance,/勿重发/);
 assert.equal((await snap(239,true)).accepted.tested,null);
 assert.match(handover(await snap(243),'').headline,/D5.2/);
});
function fixture(j=data(),selected=work){
 const files=new Map<string,Buffer>();
 const source=resolveSource({[journal]:Buffer.from(JSON.stringify(j))},{repo,ref:'refs/heads/main'});
 const w=source.s.works.find((x:{id:string})=>x.id===selected);
 const s=w.requirements.split('PAIS_DESIGN_CONTRACT_V1:')[1];
 const common={repo,repoId:7,branch,candidate:oid,tree,work:selected,contract:sha(s)};
 const checks=JSON.parse(s).acceptanceIds.map((id:string)=>{
   const proof='original '+id;
   const input={id,inputs:sha('input'),verifier:'before',environment:'test',original:sha(proof)};
   const record=JSON.stringify({...common,...input,clean:true,finished:'2025-01-01T00:00:00Z',status:'passed',passed:1,skipped:0,exit:0,failed:0});
   files.set(id+'.proof',Buffer.from(proof));files.set(id+'.json',Buffer.from(record));
   return {...input,kind:'local',count:1,record:sha(record),expires:'2099-01-01T00:00:00Z'};
 });
 const policy={...common,schema:'pais/review-policy/1',enabled:true,head:oid,journal:source.digest,checks,
   expires:'2099-01-01T00:00:00Z',login:'test',userId:3};
 const read=async(u:string)=>u==='/user'?{id:3,login:'test'}:u.endsWith(repo)?{id:7,full_name:repo}:
   {ref:'refs/heads/main',object:{type:'commit',sha:oid}};
 return {view:{repo,branch,oid},source,requested:selected,policy,load:(n:string)=>files.get(n),files,read,tree,scope:true};
}
test('D5.2: independent evidence, no check deletion, no changed or stale input',async()=>{
 const f=fixture(),original=JSON.stringify(f.source.j);
 const p=await review(f);
 assert.equal(p.decision,'review');assert.deepEqual(p.preview.map((x:{state:string})=>x.state),['accepted','assigned']);
 assert.equal(p.writeAuthorized,false);assert.equal(JSON.stringify(f.source.j),original);
 assert(compare(await review(fixture()),JSON.stringify(p)));
 assert(!compare(p,JSON.stringify({...p,work:'other'})));
 assert.throws(()=>compare(p,'{"id":1,"id":2}'));
 for(const alter of [{work:'other'},{branch:'other'},{head:'c'.repeat(40)},{expires:'2000-01-01'},{enabled:false},
   {checks:f.policy.checks.slice(1)},{userId:88},{repoId:2},{contract:sha('changed')}]){
   const v=await review({...f,policy:{...f.policy,...alter}});
   assert.equal(v.decision,'hold');assert.equal(v.preview.length,0);
 }
 for(const issues of [['stop'],['conflict'],['changed']])assert.equal((await review({...f,issues})).decision,'hold');
 assert.equal((await review({...f,read:undefined})).decision,'hold');
 assert.equal((await review({...f,scope:false})).decision,'hold');
 let calls=0;
 const moved=await review({...f,read:async(u:string)=>u.includes('/git/ref/')&&calls++?{ref:'refs/heads/main',object:{type:'commit',sha:tree}}:f.read(u)});
 assert.equal(moved.decision,'hold');
 f.files.set('P02.proof',Buffer.from('changed'));const partial=await review(f);
 assert.equal(partial.checks.length,6);assert.equal(partial.checks[1].result,'unverified');
 assert.equal(partial.decision,'hold');assert(!partial.preview.length);
});
test('D5.2: approved peer work remains independent, historical decisions invalidate dependents',async()=>{
 const peer='parallel',j=data(),at=new Date().toISOString(),actor={name:'reviewer',role:'manager' as const};
 const w=j.entries.at(-2).command;let copy=parseJournal(j);
 const submit={kind:'transition' as const,action:'submit' as const,id:peer,note:'sample',version:oid,reference:'https://github.com/'+repo+'/commit/'+oid};
 const suffix=w.requirements.split('PAIS_DESIGN_CONTRACT_V1:')[1];
 const spec={...JSON.parse(suffix),workId:peer,acceptanceIds:['F1']};
 copy=append(copy,copy.entries.length,{id:peer,actor,at,command:{...w,title:'other',requirements:'PAIS_DESIGN_CONTRACT_V1:'+JSON.stringify(spec)}});
 copy=append(copy,copy.entries.length,{id:peer+'-assign',actor,at,command:{kind:'assign',id:peer,responsible:'reviewer',start:true,boundary:'sample'}});
 copy=append(copy,copy.entries.length,{id:peer+'-submit',actor,at,command:submit});
 const a=fixture(copy),b=fixture(copy,peer);
 const name='F1.json',body=JSON.parse(b.files.get(name)!.toString());
 const broken=JSON.stringify({...body,status:'failed',exit:1,failed:1});
 b.files.set(name,Buffer.from(broken));b.policy.checks[0].record=sha(broken);
 assert.equal((await review(a)).decision,'review');
 const result=await review(b);
 assert.equal(result.decision,'return');assert.deepEqual(result.preview,[{steps:['review','return'],state:'assigned'}]);
 assert.equal((await review({...a,requested:peer})).decision,'hold');
 copy=append(copy,copy.entries.length,{id:'reopen-prior',actor,at,command:{kind:'transition',action:'reopen',id:'desktop-d51-20261229',note:'simulation'}});
 const reverted=await review(fixture(copy));
 assert(reverted.errors.includes('prerequisite'));assert(!reverted.preview.length);
});
test('D5.2: check the exact attempt, every page, job matrix and required step',async()=>{
 const target={repo,branch,repoId:7,candidate:oid};
 const run={id:91,run_attempt:2,workflow_id:5,repository:{id:7,full_name:repo},head_repository:{id:7},head_branch:branch,head_sha:oid,status:'completed',conclusion:'success'};
 const spec={run:91,number:2,workflow:5,jobs:[{id:101,name:'windows',steps:['real build']}]};
 const job={id:101,name:'windows',run_id:91,run_attempt:2,head_sha:oid,status:'completed',conclusion:'success',
   steps:[{name:'real build',status:'completed',conclusion:'success'}]};
 const runTest=(change:object={},move=false)=>attempt(async(u:string)=>{
   if(!u.includes('/jobs?'))return move&&!u.includes('attempts')?{...run,run_attempt:3}:run;
   return {total_count:101,jobs:u.endsWith('=1')?Array.from({length:100},(_,n)=>({...job,id:n+1})):[{...job,...change}]};
 },target,spec);
 assert.equal((await runTest()).result,'passed');
 assert.equal((await runTest({steps:[],conclusion:'failure'})).result,'blocked');
 assert.equal((await runTest({conclusion:'failure'})).result,'failed');
 assert.equal((await runTest({conclusion:'skipped'})).result,'skipped');
 assert.equal((await runTest({name:'other'})).result,'missing');
 assert.equal((await runTest({steps:[{name:'real build',conclusion:'skipped'}]})).result,'missing');
 await assert.rejects(runTest({run_attempt:1}));await assert.rejects(runTest({id:33}));
 await assert.rejects(runTest({},true));await assert.rejects(attempt(async(u:string)=>u.includes('/jobs?')?{total_count:101,jobs:[job]}:run,target,spec));
});
test('D5.2: two real independent copies, offline packet on stdin, no changes or local drafts in export',t=>{
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'d52-check-')));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:4}));
 const a=path.join(dir,'first'),b=path.join(dir,'second');fs.mkdirSync(a);
 const git=(root:string,...args:string[])=>execFileSync('git',['-c','user.name=Example','-c','user.email=test@example.invalid','-c','core.autocrlf=false',...args],{cwd:root,encoding:'utf8',windowsHide:true}).trim();
 git(a,'init','-qb','main');git(a,'remote','add','origin','https://github.com/'+repo+'.git');
 fs.mkdirSync(path.join(a,'project'));fs.writeFileSync(path.join(a,journal),JSON.stringify(data()));
 git(a,'add','.');git(a,'commit','-qm','test');
 git(dir,'clone','--no-local','-q',a,b);git(b,'remote','set-url','origin','https://github.com/'+repo+'.git');
 fs.writeFileSync(path.join(a,'personal'),'private-remark');
 const invoke=(root:string,op:string,input?:string)=>execFileSync(process.execPath,
   ['--experimental-strip-types','../core/evidence/delivery-cli.mjs',op,root],
   {input,encoding:'utf8',windowsHide:true,env:{...process.env,HOME:dir,USERPROFILE:dir},stdio:['pipe','pipe','pipe']});
 const before=fs.readFileSync(path.join(a,'.git','index'));
 const text=invoke(a,'prepare'),p=JSON.parse(text);
 assert.equal(p.work,work);assert.equal(p.checks.length,6);assert.equal(p.decision,'hold');
 assert(!text.includes('personal')&&!text.includes(dir)&&!text.includes('private-remark'));
 assert(JSON.parse(invoke(b,'verify',text)).matched);
 assert.throws(()=>invoke(b,'verify',JSON.stringify({...p,decision:'review'})));
 assert.deepEqual(fs.readFileSync(path.join(a,'.git','index')),before);
 assert.equal(fs.readFileSync(path.join(a,'personal'),'utf8'),'private-remark');
});
test('D5.2: trusted policy outside Git binds the actual revision and never authorizes a send',async t=>{
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'d52-policy-')));
 const initial=[process.env.HOME,process.env.USERPROFILE];
 t.after(()=>{
   ['HOME','USERPROFILE'].forEach((key,i)=>{const value=initial[i];if(value===undefined)delete process.env[key];else process.env[key]=value;});
   fs.rmSync(dir,{recursive:true,force:true,maxRetries:4});
 });
 process.env.HOME=dir;process.env.USERPROFILE=dir;
 const {trustPath,prepare}=await import('../../core/evidence/'+'delivery.mjs');
 const root=path.join(dir,'copy');fs.mkdirSync(root);
 const git=(...args:string[])=>execFileSync('git',['-c','user.name=Example','-c','user.email=t@example.invalid','-c','core.autocrlf=false',...args],{cwd:root,encoding:'utf8',windowsHide:true}).trim();
 git('init','-qb','main');git('remote','add','origin','https://github.com/'+repo+'.git');
 const j=data();j.entries.at(-1).at=new Date().toISOString();
 const spec=JSON.parse(j.entries.at(-2).command.requirements.split('PAIS_DESIGN_CONTRACT_V1:')[1]);
 for(const f of spec.designFiles){
   fs.mkdirSync(path.dirname(path.join(root,f.path)),{recursive:true});
   fs.writeFileSync(path.join(root,f.path),fs.readFileSync('../'+f.path,'utf8').replaceAll('\r\n','\n'));
 }
 fs.mkdirSync(path.join(root,'docs/evidence/check/sample'),{recursive:true});
 fs.writeFileSync(path.join(root,'docs/evidence/check/sample/README.md'),'# Private content never sent');
 fs.writeFileSync(path.join(root,journal),JSON.stringify(j));git('add','.');git('commit','-qm','begin');
 const base=git('rev-parse','HEAD');
 fs.mkdirSync(path.join(root,'desktop/tests'),{recursive:true});fs.writeFileSync(path.join(root,'desktop/tests/delivery.test.ts'),'// ordinary input\n');
 git('add','.');git('commit','-qm','work');
 const candidate=git('rev-parse','HEAD'),actualTree=git('rev-parse','HEAD^{tree}');
 const f=fixture(j),trust=trustPath(repo,branch,work);
 assert(!path.relative(dir,trust).startsWith('..'));
 fs.mkdirSync(trust,{recursive:true});
 const policy={...f.policy,base,head:candidate,candidate,tree:actualTree};
 for(const check of policy.checks){
   const name=check.id+'.json',e=JSON.parse(f.files.get(name)!.toString());
   const b=JSON.stringify({...e,candidate,tree:actualTree});
   check.record=sha(b);fs.writeFileSync(path.join(trust,name),b);
   fs.writeFileSync(path.join(trust,check.id+'.proof'),f.files.get(check.id+'.proof')!);
 }
 fs.writeFileSync(path.join(trust,'policy.json'),JSON.stringify(policy));
 const transport=()=>async(u:string)=>u.includes('/git/ref/')?{ref:'refs/heads/main',object:{sha:candidate,type:'commit'}}:f.read(u);
 const doc='docs/evidence/check/sample/README.md';
 const material=await prepare(root,{work:'@doc',doc});
 assert.equal(material.packet.document.blob,git('rev-parse','HEAD:'+doc));
 assert.equal(material.packet.work,null);assert.equal(material.packet.decision,'hold');
 assert(!JSON.stringify(material.packet).includes('Private content'));
 await assert.rejects(prepare(root,{doc:journal}));
 await assert.rejects(prepare(root,{work:'@doc',doc:spec.designFiles[0].path,prior:JSON.stringify(material.packet)}));
 let attempts=0;
 const stopped=await prepare(root,{login:true,checkpoint:{paused:true},transport:()=>{attempts++;return transport();}});
 assert.equal(stopped.packet.decision,'hold');assert.equal(attempts,0);
 const scoped=await prepare(root,{login:true,transport});
 assert.equal(scoped.packet.decision,'review',scoped.packet.errors.join(','));
 assert(!scoped.packet.writeAuthorized);
 assert.equal((await prepare(root,{login:'other',transport})).packet.decision,'hold');
 fs.writeFileSync(path.join(trust,'P01.proof'),'replacement');
 assert.equal((await prepare(root,{login:true,transport})).packet.decision,'hold');
 assert.equal(git('status','--porcelain'),'');
});
