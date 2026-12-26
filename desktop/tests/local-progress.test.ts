import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {tracking,type LocalRequest} from '../src/main/tracking.ts';
import type {Result} from '../src/main/read-model.ts';
const {preflight}=await import('../../core/continuity/'+'preflight.mjs');

function fixture(t:TestContext){
 const root=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'daily-local-')));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const cwd=path.join(root,'work');fs.mkdirSync(cwd);
 const write=(name:string,s:string|Buffer)=>fs.writeFileSync(path.join(cwd,name),s);
 const git=(...args:string[])=>execFileSync('git',['-c','user.name=example','-c','user.email=test@example.invalid','-c','core.autocrlf=false',...args],{encoding:'utf8',cwd,windowsHide:true}).trim();
 const commit=(msg='fix')=>{git('add','.');git('commit','-qm',msg);return git('rev-parse','HEAD');};
 git('init','-qb','main');git('remote','add','origin','https://github.com/example/demo.git');
 write('a.md','base\n');const base=commit();git('update-ref','refs/remotes/origin/main',base);
 const snapshot=()=>[git('show-ref'),...['.git/index','.git/config','.git/HEAD','a.md'].map(n=>fs.readFileSync(path.join(cwd,n)))];
 return {root,cwd,write,git,base,commit,snapshot};
}
test('D3 direct edits, partially staged path and new file remain local; clean ahead is not delivery',async t=>{
 const {cwd,write,git,base,commit,snapshot}=fixture(t);
 fs.appendFileSync(path.join(cwd,'.git','info','exclude'),'\nignored.tmp\n');write('ignored.tmp','local');
 write('a.md','staged\n');git('add','a.md');write('a.md','later\n');write('b.md','new\n');
 const before=snapshot(),v=await preflight(cwd);
 assert.deepEqual(snapshot(),before);assert.equal(v.plan.remaining,2);
 assert.deepEqual([v.changes.staged,v.changes.modified,v.changes.untracked],[1,1,1]);
 assert.equal(v.plan.relation,'equal');
 const oid=commit(),after=snapshot(),next=await preflight(cwd);
 assert.deepEqual(snapshot(),after);assert.equal(next.plan.relation,'ahead');
 assert.equal(next.plan.base,base);assert.equal(next.plan.head,oid);assert.equal(next.plan.remaining,0);
 assert.equal(next.plan.checked,1);assert.equal(next.plan.complete,true);assert.equal(next.plan.issueCount,1);
 assert.equal(next.plan.issues[0].code,'no-authority');assert(!next.plan.writeAuthorized&&!next.formalSyncAuthorized);
});
test('D3 scans intermediate revisions and does not echo file or message contents',async t=>{
 const {cwd,write,commit,snapshot}=fixture(t);
 const fake=['ghp','x'.repeat(28)].join('_');
 write('a.md',fake);write('binary.txt',Buffer.from([0,1,2]));write('AGENTS.md','change');const intermediate=commit(fake);
 for(const file of ['AGENTS.md','binary.txt'])fs.unlinkSync(path.join(cwd,file));
 write('a.md','good\n');commit();const before=snapshot(),{plan}=await preflight(cwd);
 assert.deepEqual(snapshot(),before);assert.equal(plan.checked,2);
 for(const code of ['protected','message','binary-or-size','sensitive-or-unsupported-content'])
   assert(plan.issues.some((x:{code:string,oid:string})=>x.code===code&&x.oid===intermediate),code);
 assert(!JSON.stringify(plan).includes(fake));
});
test('D3 pins the optional GET result; wrong identity, moving endpoint or moving HEAD fails closed',async t=>{
 const {cwd,base,git,commit,write,snapshot}=fixture(t);
 write('a.md','change\n');const head=commit(),before=snapshot();
 let tip=head,login='user',id=5;
 async function read(url:string){
   if(url==='/user')return {login,id};
   if(url==='/repos/example/demo')return {full_name:'example/demo',id:7};
   assert.equal(url,'/repos/example/demo/git/ref/heads/main');
   return {ref:'refs/heads/main',object:{type:'commit',sha:tip}};
 }
 const p=await preflight(cwd,{login,read});
 assert.equal(p.plan.base,head);assert.equal(p.plan.source,'github');assert.equal(p.plan.relation,'equal');
 assert.equal(p.cachedOrigin,base);assert.deepEqual(before,snapshot());
 login='other';await assert.rejects(preflight(cwd,{login:'user',read}),/wrong-account/);login='user';
 await assert.rejects(preflight(cwd,{login,read:(s:string)=>{if(s==='/user')id++;return read(s);}}),/changed/);
 tip='f'.repeat(40);assert.equal((await preflight(cwd,{read})).plan.issues[0].code,'missing-object');
 tip=base;let first=true;
 await assert.rejects(preflight(cwd,{read:(s:string)=>{if(first){first=false;git('switch','-qc','next');}return read(s);}}),/changed/);
});
test('D3 local checkpoints isolate clones, revision conflicts and damaged records',async t=>{
 const {root,cwd,write,git,commit}=fixture(t);
 const marks=tracking(root),v:Result=await preflight(cwd);
 const input:LocalRequest={key:v.workspaceKey!,revision:'',action:'mark',focus:'',note:'follow up'};
 const a=await marks.change(v,input);assert(a);assert.equal((await tracking(root).load(input.key))?.note,input.note);
 await assert.rejects(marks.change(v,input),/变化/);
 const b=await marks.change(v,{...input,action:'pause',revision:a.revision});assert(b?.paused);
 write('a.md','after\n');commit();
 const updated=await preflight(cwd,{checkpoint:b});assert.equal(updated.sinceMark,1);
 assert(updated.plan.issues.some((x:{code:string})=>x.code==='paused'));
 git('switch','-qc','new');await assert.rejects(preflight(cwd,{expected:input.key}),/changed/);
 git('switch','-q','main');
 const c=await marks.change(updated,{...input,action:'resume',revision:b.revision});assert(c&&!c.paused);
 await marks.change(updated,{...input,action:'remove',revision:c.revision});assert.equal(await marks.load(input.key),undefined);
 const file=path.join(root,'local-d3-'+input.key+'.json');fs.writeFileSync(file,'broken');
 await assert.rejects(marks.change(v,input));assert.equal(fs.readFileSync(file,'utf8'),'broken');
});
test('D3 bound reads verify stable identities and both local stop signals',async t=>{
 const {cwd,base,git}=fixture(t);
 const {context,bind}=await import('../../core/continuity/'+'repository.mjs');
 const c=context(cwd);
 const login='selected',repo='example/demo',work='demo';
 bind(c,{schema:'pais/continuity/1',product:work,work,ref:'refs/heads/main',mode:'develop',repo,
   url:git('remote','get-url','origin'),transport:'github',temporary:false,entry:null,paths:['a.md'],
   until:new Date(Date.now()+600000).toISOString(),account:{id:'11',login,ownerId:'12',repoId:'13'}});
 let owner=12,user=11;
 const read=async (url:string)=>url==='/user'?{id:user,login}:url==='/repos/'+repo?
   {id:13,full_name:repo,owner:{id:owner},permissions:{pull:true}}:{ref:'refs/heads/main',object:{type:'commit',sha:base}};
 await assert.rejects(preflight(cwd,{read,work}),/wrong-account/);
 user=88;await assert.rejects(preflight(cwd,{read,work,login}),/wrong-account/);
 user=11;owner=88;await assert.rejects(preflight(cwd,{read,work,login}),/wrong-repository/);
 owner=12;
 const halt=path.join(c.dir,'halt.json'),intent=path.join(c.dir,'intent.json');
 fs.writeFileSync(intent,'{"closed":false}');
 fs.writeFileSync(halt,'{"reason":"paused"}');
 const v=await preflight(cwd,{read,work,login});
 assert.deepEqual(v.plan.issues.map((x:{code:string})=>x.code),['reconcile','stopped']);
 assert.equal(fs.readFileSync(intent,'utf8'),'{"closed":false}');
 assert.equal(fs.readFileSync(halt,'utf8'),'{"reason":"paused"}');
 await assert.rejects(preflight(cwd,{read:(s:string)=>{fs.rmSync(halt,{force:true});return read(s);},work,login}),/changed/);
});
test('D3 detection rules do not flag their own syntax and still reject literal prefixes and key headers',async()=>{
 const {inspectContent}=await import('../../core/continuity/'+'save.mjs');
 const inspect=(text:string)=>inspectContent({paths:['a.md']},'a.md',Buffer.from(text));
 inspect(String(inspectContent));
 for(const parts of [['github','pat',''],['-----BEGIN','RSA','PRIVATE','KEY-----']])
   assert.throws(()=>inspect(parts.join(parts.length===3?'_':' ')),/sensitive/);
});
