import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {append,parseJournal,replay,workValid} from '../src/shared/management.ts';
const {sha,json}=await import('../../core/workflow/'+'state.mjs');
const {collect,digest,verify,verifySuite,journal}=await import('../../core/evidence/'+'collect.mjs');
const {control}=await import('../../core/evidence/'+'release.mjs');
const repo='ch3758134-prog/Project-AI-Sys',work='desktop-d53-guide-20261229';
const document='project/verification/DAILY_HANDOVER.md';
const data=()=>JSON.parse(fs.readFileSync('../'+journal,'utf8'));
const git=(cwd:string,...args:string[])=>execFileSync('git',['-c','user.name=Test','-c','user.email=test@example.invalid','-c','core.autocrlf=false',...args],{cwd,encoding:'utf8',windowsHide:true});
function lab(t:TestContext){
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'d53-'))),root=path.join(dir,'project'),store=path.join(dir,'private');
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:5}));
 fs.mkdirSync(root);fs.mkdirSync(store);
 const run=(...args:string[])=>git(root,...args).trimEnd(),head=()=>run('rev-parse','HEAD');
 run('init','-qb','main');
 const put=(n:string,v:string|Buffer)=>{fs.mkdirSync(path.dirname(path.join(root,n)),{recursive:true});fs.writeFileSync(path.join(root,n),v);};
 const j=data();j.entries=j.entries.slice(0,252);
 const start=j.entries.at(-1);assert.equal(start.command.id,work);
 start.command.start=true;start.at=new Date().toISOString();
 const raw=j.entries.at(-2).command.requirements.split('PAIS_DESIGN_CONTRACT_V1:')[1];
 const rules=JSON.parse(raw);
 for(const f of rules.designFiles)put(f.path,fs.readFileSync('../'+f.path,'utf8').replaceAll('\r\n','\n'));
 put('.github/workflows/pinned.yml','name: approved');put(journal,json(j));run('add','.');run('commit','-qm','assignment');
 const base=head();put(document,'candidate and report\n');run('add','.');run('commit','-qm','handover');
 const candidate=head(),tree=run('rev-parse','HEAD^{tree}');
 const identity={repo,branch:'main',repoId:1,userId:2,ownerId:3,login:'user'};
 const record={path:'.github/workflows/pinned.yml',id:10,workflow_id:17,head_sha:candidate,run_attempt:1,repository:{id:1,full_name:repo},
 head_repository:{id:1},head_branch:'main',event:'push',status:'completed',conclusion:'success'};
 const job={run_id:10,run_attempt:1,id:9,head_sha:candidate,name:'test',status:'completed',conclusion:'success',
 steps:[{name:'verify',status:'completed',conclusion:'success'}]};
 const p:any={...identity,work,candidate,tree,base,document,journal:sha(json(j)),contract:sha(raw),action:'submit',head:candidate,
   epoch:1,target:'repository',enabled:true,mode:'internal',operation:'test-submit',expires:new Date(Date.now()+180000).toISOString(),
   checks:[{id:'T01',kind:'document',path:document,required:['candidate','report']},
   {id:'T02',kind:'actions',path:record.path,definition:sha('name: approved'),workflow:17,jobs:[{name:'test',steps:['verify']}]},
   {id:'T03',kind:'document',path:document,required:['report']}]};
 const file=(oid:string,n:string)=>Buffer.from(git(root,'show',oid+':'+n));
 let sends=0;
 const host:any={
  identity:()=>({...identity,head:head()}),permit:()=>p,file,
  absent:(oid:string,n:string)=>!run('ls-tree',oid,'--',n),
  snapshot:(oid:string)=>({oid,tree:run('rev-parse',oid+'^{tree}'),parent:run('rev-parse',oid+'^'),paths:run('diff','--name-only',oid+'^',oid).split('\n')}),
  read:(url:string)=>url.includes('?head_sha=')?{total_count:1,workflow_runs:[record]}:url.includes('jobs?')?{total_count:1,jobs:[job]}:record,
  managementVerified:()=>true,
  commit:({parent,files,message}:{parent:string,files:Record<string,string>,message:string})=>{
   assert.equal(head(),parent);sends++;for(const [name,b] of Object.entries(files))put(name,b);
   run('add','.');run('commit','-qm',message);
  }
 };
 const ctl=control(store,host);
 const decide=async(action:string)=>{
   const evidence=await collect(p,host);
   p.action=action;p.head=head();p.operation='test-'+action;
   p.decision={work,repo,branch:'main',candidate,stamp:evidence.stamp,action,head:p.head,operation:p.operation};
 };
 return {host,p,job,record,dir,root,store,head,run,ctl,decide,sends:()=>sends};
}

test('D5.3 independent Git: submit, decide, internal delivery, restart from a fresh copy',async t=>{
 const l=lab(t),a=await collect(l.p,l.host);
 assert(a.ready);assert.equal((await verify(l.p,l.host,a)).stamp,a.stamp);
 const submitted=await l.ctl.perform('submit');assert.equal(submitted.commit,l.head());
 await l.decide('accept');
 l.p.decision.stamp='wrong';await assert.rejects(l.ctl.perform('accept'),/decision/);
 await l.decide('accept');l.host.managementVerified=()=>false;
 await assert.rejects(l.ctl.perform('accept'),/management-check/);
 l.host.managementVerified=()=>true;await l.ctl.perform('accept');
 await l.decide('deliver');await l.ctl.perform('deliver');
 const copy=path.join(l.dir,'copy');git(l.dir,'clone','--no-local','-q',l.root,copy);
 const state=replay(parseJournal(JSON.parse(fs.readFileSync(path.join(copy,journal),'utf8'))));
 const w=state.works.find(x=>x.id===work)!;
 assert(workValid(state,w));assert.equal(w.submission?.version,l.p.candidate);
 const receipt=JSON.parse(fs.readFileSync(path.join(copy,'project/verification/DAILY_RECEIPT.json'),'utf8'));
 assert.equal(receipt.acceptance,w.acceptance);assert.equal(receipt.delivery.acceptedAt,l.p.head);
 assert.equal(receipt.packet.stamp,a.stamp);assert.equal(l.sends(),3);assert(!l.ctl.inspect().pending);
 await assert.rejects(l.ctl.perform('deliver'));assert.equal(l.sends(),3);
});
test('D5.3 isolated Git: response lost, peer advances, recover by contents without another send',async t=>{
 const l=lab(t),send=l.host.commit;
 l.host.commit=(v:any)=>{send(v);throw Error('lost');};
 await assert.rejects(l.ctl.perform('submit'),/lost/);
 const first=l.head();l.run('commit','--allow-empty','-qm','later');
 await assert.rejects(l.ctl.perform('submit'),/pending/);
 assert.equal((await control(l.store,l.host).reconcile()).commit,first);
 assert.equal(l.sends(),1);
});
test('D5.3 wrong actor, revoked policy, busy, stop, expired and ambiguous writes stay closed',async t=>{
 const l=lab(t);
 for(const change of [{login:'wrong'},{ownerId:22},{userId:35},{enabled:false},{head:l.p.base},{expires:'invalid'}]){
   const original={...l.p};Object.assign(l.p,change);await assert.rejects(l.ctl.perform('submit'));Object.assign(l.p,original);
 }
 const read=l.host.file;
 l.host.file=(oid:string,n:string)=>n===document?Buffer.from('candidate report\n<<<<<<< conflict'):read(oid,n);
 await assert.rejects(l.ctl.perform('submit'),/sensitive-or-unsupported-content/);l.host.file=read;
 fs.writeFileSync(path.join(l.store,'STOP'),'stop');await assert.rejects(l.ctl.perform('submit'));fs.unlinkSync(path.join(l.store,'STOP'));
 fs.writeFileSync(path.join(l.store,'writer.lock'),'occupied');await assert.rejects(l.ctl.perform('submit'));fs.unlinkSync(path.join(l.store,'writer.lock'));
 l.host.commit=()=>{throw Error('timeout');};await assert.rejects(l.ctl.perform('submit'),/timeout/);
 await assert.rejects(l.ctl.reconcile(),/pending/);assert(l.ctl.inspect().pending);assert.equal(l.sends(),0);
});
test('D5.3 exact attempt, evidence mismatch, missing test and return are independent',async t=>{
 const l=lab(t),m=await collect(l.p,l.host);
 await assert.rejects(verify(l.p,l.host,{...m,ready:false}),/changed/);
 for(const v of ['skipped','failure']){
   l.job.conclusion=v;assert(!(await collect(l.p,l.host)).ready);
 }
 l.job.conclusion='success';l.job.steps[0].name='renamed';assert(!(await collect(l.p,l.host)).ready);
 l.job.steps[0].name='verify';l.record.run_attempt=2;assert(!(await collect(l.p,l.host)).ready);
 l.record.run_attempt=1;
 await assert.rejects(collect({...l.p,checks:l.p.checks.slice(1)},l.host),/requirements/);
 await l.ctl.perform('submit');await l.decide('return');await l.ctl.perform('return');
 const s=replay(parseJournal(JSON.parse(l.host.file(l.head(),journal))));
 assert.equal(s.works.find(x=>x.id===work)?.state,'assigned');
 await l.decide('deliver');await assert.rejects(l.ctl.perform('deliver'));
});
test('D5.3 structured suite requires exact cases, fixed inputs and independent original',()=>{
 const p={repo,work,branch:'main',candidate:'c'.repeat(40),contract:sha('contract')};
 const x={...p,check:'A',schema:'pais/test-result/1',verifier:sha('runner'),inputs:sha('inputs'),clean:true,environment:'offline',exit:0,cases:[{name:'one',result:'pass'}]};
 const spec={id:'A',cases:['one'],verifier:x.verifier,inputs:x.inputs,environment:'offline',original:sha(json(x))};
 const buf=Buffer.from(json(x));assert.equal(verifySuite(buf,spec,p).result,'passed');
 assert.throws(()=>verifySuite(buf,{...spec,cases:['two']},p));
 assert.throws(()=>verifySuite(buf,spec,{...p,work:'other'}));
 x.exit=1;assert.throws(()=>verifySuite(Buffer.from(json(x)),spec,p));
 assert.equal(verifySuite(Buffer.from(json(x)),{...spec,original:sha(json(x))},p).result,'failed');
});
test('D5.3 approved legacy prefix and new receipt identity never follow mutable labels',async t=>{
 const {historicalRun,archived}=await import('../../core/continuity/'+'read-history.mjs');
 const {resolveSource}=await import('../../core/continuity/'+'intake.mjs');
 const j=parseJournal(data()),a=replay(j).works.find(x=>x.id==='desktop-d52-20261229')!;
 assert.equal(historicalRun(j,a).run,52665211149);
 assert.equal(historicalRun(j,a).tested,a.submission!.version);
 j.entries[245].actor.name+='!';
 assert.equal(historicalRun(j,a),undefined);
 const l=lab(t);await l.ctl.perform('submit');await l.decide('accept');await l.ctl.perform('accept');
 const s=resolveSource({[journal]:l.host.file(l.head(),journal)},{repo,ref:'refs/heads/main',work});
 const bytes=l.host.file(l.head(),'project/verification/DAILY_RECEIPT.json');
 assert.equal(archived(bytes,s,s.w)?.tested,l.p.candidate);
 const r=JSON.parse(bytes);r.packet.checks[0].result='missing';
 assert.equal(archived(Buffer.from(json(r)),s,s.w),undefined);
});

test('D5.3 desktop derives fixed evidence and rechecks the originals without writing',async t=>{
 const l=lab(t);
 const {trustPath,prepare}=await import('../../core/evidence/'+'delivery.mjs');
 l.run('remote','add','origin','https://github.com/'+repo+'.git');
 l.run('update-ref','refs/remotes/origin/main',l.p.candidate);
 const initial=[process.env.HOME,process.env.USERPROFILE];
 t.after(()=>{['HOME','USERPROFILE'].forEach((key,i)=>{const v=initial[i];if(v===undefined)delete process.env[key];else process.env[key]=v;});});
 process.env.HOME=l.dir;process.env.USERPROFILE=l.dir;
 const dir=trustPath(repo,'main',work);
 fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'policy.json'),json({...l.p,head:undefined,candidate:undefined,tree:undefined,schema:'pais/recipe/1',baseline:l.p.journal}));
 const transport=()=>async (url:string)=>url==='/user'?{login:'user',id:2}:url.endsWith(repo)?{id:1,full_name:repo}:url.includes('/git/ref/')?{ref:'refs/heads/main',object:{type:'commit',sha:l.p.candidate}}:l.host.read(url);
 const opt={work,login:true,transport};
 const offline=(await prepare(l.root,{work})).packet;
 assert.equal(offline.decision,'hold');
 assert.equal(offline.checks[1]?.result,'offline',offline.errors.join(','));
 const {packet}=await prepare(l.root,opt);
 assert.equal(packet.decision,'review',packet.errors.join(','));
 assert.ok(packet.evidence&&!packet.writeAuthorized);
 const prior=JSON.stringify(packet);
 assert.equal((await prepare(l.root,{...opt,prior})).matched,true);
 l.job.steps[0]!.conclusion='skipped';
 assert.equal((await prepare(l.root,opt)).packet.decision,'hold');
 await assert.rejects(prepare(l.root,{...opt,prior}));
 assert.equal(l.sends(),0);
});
