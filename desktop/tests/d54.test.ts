import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {append} from '../src/shared/management.ts';
import {ChatStore} from '../src/main/chat-store.ts';
const {sha,json}=await import('../../core/workflow/'+'state.mjs');
const {journal}=await import('../../core/evidence/'+'collect.mjs');
const {parallel,assess}=await import('../../core/evidence/'+'parallel.mjs');
const {inspectLocal}=await import('../../core/continuity/'+'desktop.mjs');

function pair(t:TestContext){
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'pair-')));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:5}));
 const root=path.join(dir,'work');fs.mkdirSync(root);
 const git=(...args:string[])=>execFileSync('git',['-c','user.name=Fixture','-c','user.email=test@example.invalid','-c','core.autocrlf=false',...args],{cwd:root,encoding:'utf8',windowsHide:true}).trimEnd();
 const account={login:'fixture',repoId:7,userId:8,ownerId:9,repo:'ch3758134-prog/Project-AI-Sys',branch:'main'};
 git('init','-qb','main');git('remote','add','origin','https://github.com/'+account.repo+'.git');
 const j=JSON.parse(fs.readFileSync('../'+journal,'utf8'));
 j.entries=j.entries.slice(0,265);
 for(const i of [262,264])j.entries[i].at=new Date().toISOString();
 const rules=[261,263].map(i=>j.entries[i].command.requirements.split('PAIS_DESIGN_CONTRACT_V1:')[1]);
 const files=['core/continuity/read-history.mjs','core/continuity/resume.mjs'];
 const tree:Record<string,string>={[journal]:json(j)};
 for(const f of JSON.parse(rules[0]).designFiles)tree[f.path]=fs.readFileSync('../'+f.path,'utf8').replaceAll('\r\n','\n');
 const states=new Map<string,any>();
 let tip='',lost=false,sends=0,wrong=false,verified='',count=0,move=0;
 const commit=(data:Record<string,string>)=>{
  for(const [name,value] of Object.entries(data)){
   fs.mkdirSync(path.dirname(path.join(root,name)),{recursive:true});fs.writeFileSync(path.join(root,name),value);
  }
  git('add','.');git('commit','-qm','fixture');
  const [oid,hash]=git('log','-1','--format=%H %T').split(' ');
  states.set(oid,{oid,tree:hash,parent:tip,paths:Object.keys(data),data:{...states.get(tip)?.data,...data}});
  tip=oid;return oid;
 };
 commit(tree);
 let p:any;
 const host={materialsVerified:(oid:string)=>oid===verified,
  identity:()=>({...account,userId:wrong?10:8,head:++count===move?'a'.repeat(40):tip}),permit:()=>p,
  snapshot:(oid:string)=>states.get(oid),file:(oid:string,n:string)=>Buffer.from(states.get(oid).data[n]),
  absent:(oid:string,n:string)=>!Object.hasOwn(states.get(oid).data,n),managementVerified:()=>true,
  verifyCandidate:(oid:string)=>({oid,passed:true,run:10,number:1,original:sha('fixed'),checks:JSON.parse(rules[files.indexOf(states.get(oid).paths[0])]).acceptanceIds}),
  commit:(q:any)=>{assert.equal(q.parent,tip);sends++;commit(q.files);if(lost)throw Error('lost');}};
 const api=parallel(dir,host);
 function candidate(i:number){
  const base=tip,work=JSON.parse(rules[i]).workId;
  const candidate=commit({[files[i]]:'version '+i});
  return {...account,base,work,submission:'submit-'+i,candidate,contract:sha(rules[i]),baseline:sha(host.file(base,journal)),
   files:[files[i]],inputs:[],independent:[files[1-i]],enabled:true,mode:'internal',target:'repository',epoch:1,expires:new Date(Date.now()+180000).toISOString()};
 }
 const perform=(job:any,action:string,prior?:any,override?:any)=>{
  p={...job,head:tip,action,operation:action+'-'+job.work};
  if(prior)p.decision={work:p.work,repo:p.repo,branch:p.branch,candidate:p.candidate,submission:p.submission,prior:prior.commit,stamp:prior.stamp,action,target:p.target,...override};
  return api.perform(action);
 };
 return {api,race:()=>{move=count+3;},pin:(oid:string)=>{verified=oid;},restart:()=>parallel(dir,host),candidate,perform,root,dir,git,commit,read:()=>JSON.parse(states.get(tip).data[journal]),assess:(job:any)=>assess(host,{...job,head:tip}),
  lost:()=>{lost=true;},wrong:(value:boolean)=>{wrong=value;},sends:()=>sends};
}
for(const first of [0,1])test('fixed candidates across a peer submission and independent decisions, first '+first,async t=>{
 const x=pair(t),a=x.candidate(0),sa=await x.perform(a,'submit'),b=x.candidate(1),sb=await x.perform(b,'submit');
 const submissions=[sa,sb],jobs=[a,b];
 assert.equal((await x.assess(a)).stamp,sa.stamp);
 await assert.rejects(x.perform(a,'accept',sa,{candidate:b.candidate}),/decision/);
 x.wrong(true);await assert.rejects(x.perform(a,'accept',sa),/identity/);x.wrong(false);
 for(const i of [first,1-first]){
  const job=jobs[i],ac=await x.perform(job,'accept',submissions[i]);
  assert.equal(ac.stamp,submissions[i].stamp);
  await x.perform(job,'deliver',ac);
  await assert.rejects(x.perform(job,'deliver',ac),/duplicate/);
 }
 const view=inspectLocal(x.root);
 for(const job of jobs){
  assert.ok((await x.assess(job)).delivered);
  const item=view.resume.items.find((w:any)=>w.id===job.work);
  assert.equal(item.version,job.candidate);assert.ok(item.delivered);
 }
 assert.equal(x.sends(),6);
});
test('lost response reconciles once after another commit',async t=>{
 const x=pair(t),a=x.candidate(0);x.lost();
 await assert.rejects(x.perform(a,'submit'),/lost/);x.candidate(1);
 await assert.rejects(x.perform(a,'submit'),/pending/);
 assert.equal((await x.restart().reconcile()).stamp,(await x.assess(a)).stamp);
 assert.equal(x.sends(),1);
});
test('change then revert, stale head, stopped writer and reopened prerequisite are held',async t=>{
 const x=pair(t),a=x.candidate(0),sa=await x.perform(a,'submit');
 const stop=path.join(x.dir,'STOP');fs.writeFileSync(stop,'');
 await assert.rejects(x.perform(a,'accept',sa),/permit/);fs.unlinkSync(stop);
 x.candidate(1);await assert.rejects(x.api.perform('accept'),/moved/);
 const j=x.read(),n='project/design/DESKTOP_D5_4.md';
 x.commit({[journal]:json(append(j,j.entries.length,{id:'again',at:new Date().toISOString(),actor:{name:'test',role:'manager'},
  command:{kind:'transition',id:'desktop-d53-guide-20261229',action:'reopen',note:'review'}}))});
 await assert.rejects(x.assess(a),/source|prerequisite/);
 const y=pair(t),b=y.candidate(1);await y.perform(b,'submit');
 const old=fs.readFileSync(path.join(y.root,n),'utf8');y.commit({[n]:'update'});y.commit({[n]:old});
 await assert.rejects(y.assess(b),/related-change/);
});
test('resume from a new process reuses documents without touching chats, drafts or the index',async t=>{
 const x=pair(t),a=x.candidate(0);await x.perform(a,'submit');
 x.commit({'docs/evidence/test.tap':'# pass 9\n# fail 1\nprivate payload','docs/evidence/secrets.json':'{}'});
 const chats=new ChatStore(path.join(x.dir,'chats'));
 const before=await chats.change('sample',0,{kind:'bind',id:'manager',title:'existing',manager:true,note:'private note',target:{kind:'local',provider:'local',sessionId:'prior-session'}});
 fs.writeFileSync(path.join(x.root,'draft'),'local only');
 const status=x.git('status','--porcelain');
 const raw=execFileSync(process.execPath,['../core/continuity/resume-cli.mjs',x.root,a.work],{encoding:'utf8'});
 const v=JSON.parse(raw);
 assert.equal(v.work.length,1);assert.equal(v.evidence.items[0].version,a.candidate);
 assert.equal(v.changes.untracked,1);assert.equal(v.writeAuthorized,false);
 assert.match(raw,/fail 1/);assert.doesNotMatch(raw,/private payload|secrets.json|prior-session|private note|local only/);
 assert.equal(x.git('status','--porcelain'),status);assert.deepEqual(await chats.read('sample'),before);
});
test('a registered linked worktree remains readable without acquiring managed authority',async t=>{
 const x=pair(t),other=path.join(x.dir,'other');
 x.commit({'docs/STATUS.md':'open','docs/UI-ITERATION.md':'https://github.com/ch3758134-prog/Project-AI-Sys/issues/42 https://github.com/else/other/issues/71'});
 x.git('worktree','add','-qb','other',other);
 fs.writeFileSync(path.join(other,'draft'),'only here');
 const view=inspectLocal(other);
 assert.equal(view.branch,'other');assert.equal(view.changes.untracked,1);
 assert.equal(view.workspaceKey,undefined);assert.equal(view.writeAuthorized,false);
 assert.equal(view.management.kind,'source-mismatch');assert.deepEqual(view.resume.issues,[{id:42}]);
 assert.equal(inspectLocal(x.root).changes.untracked,0);
});
test('an independent return leaves the other candidate deliverable',async t=>{
 const x=pair(t),a=x.candidate(0),sa=await x.perform(a,'submit'),b=x.candidate(1),sb=await x.perform(b,'submit');
 await x.perform(b,'return',sb);
 const ac=await x.perform(a,'accept',sa);await x.perform(a,'deliver',ac);
 assert.ok((await x.assess(a)).delivered);
 await assert.rejects(x.perform(b,'accept',sb));
});
test('remote coordination is repo-scoped, with plans and historical runs distinct',async()=>{
 const {remoteResume}=await import('../../core/continuity/'+'resume.mjs');
 const repo='fixture/repo',v:any={repo,branch:'main',online:true,rows:[]};
 const docs:Record<string,string>={
  'AGENTS.md':'https://github.com/fixture/repo/issues/7 https://github.com/unrelated/repo/issues/20',
  'docs/verification/plan.json':JSON.stringify({windows_build:'NOT_RUN',real_hardware:'NOT_AUTHORIZED',tests:[{}]}),
  'docs/evidence/check.json':JSON.stringify({source:{commit:'a'.repeat(40)},notVerified:['pending']})
 };
 const base='/repos/'+repo+'/issues/7',calls:string[]=[];
 await remoteResume(v,{},Object.keys(docs),null,(n:string)=>Buffer.from(docs[n]),(url:string)=>{
  calls.push(url);return url===base?{number:7,state:'open',comments:2,updated_at:'2026-01-01T00:00:00Z'}:
   [{issue_url:'https://api.github.com'+base,id:99,body:'do not expose this'}];
 });
 assert.deepEqual(calls,[base,base+'/comments?per_page=1&page=2']);
 assert.equal(v.resume.issues[0].comment,99);
 assert.match(JSON.stringify(v.resume),/未运行 Windows/);assert.match(JSON.stringify(v.resume),/报告所指版本/);
 assert.doesNotMatch(JSON.stringify(v.resume),/do not expose/);
 assert.equal(v.resume.writeAuthorized,false);
});
test('only independently pinned projection commits may follow a submission, a pre-send race leaves no intent',async t=>{
 const x=pair(t),a=x.candidate(0);
 x.race();await assert.rejects(x.perform(a,'submit'),/moved/);
 assert.equal(x.sends(),0);assert.equal(x.api.inspect().pending,null);
 const sa=await x.perform(a,'submit');
 const report=x.commit({'project/STATUS.md':'Projection'});
 await assert.rejects(x.assess(a),/related-change/);x.pin(report);
 assert.equal((await x.assess(a)).stamp,sa.stamp);
 await x.perform(a,'accept',sa);
 x.pin(x.commit({'project/STATUS.md':'Mixed', 'core/continuity/read-history.mjs':'new'}));
 await assert.rejects(x.assess(a),/related-change/);
});
test('the verification manifest remains visible among older documents',async()=>{
 const {sources}=await import('../../core/continuity/'+'resume.mjs');
 const manifest='docs/verification/TEST_MANIFEST.json';
 const result=sources({},[...Array.from({length:50},(_,i)=>'docs/evidence/old'+i+'/README.md'),manifest]);
 assert.equal(result.names[0],manifest);assert.equal(result.more,19);
});
