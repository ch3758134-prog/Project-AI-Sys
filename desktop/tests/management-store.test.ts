import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {ManagementStore} from '../src/main/management-store.ts';
import type {ManagementTransport} from '../src/main/management-store.ts';
import type {Project} from '../src/shared/types.ts';
import type {Journal,Command} from '../src/shared/management.ts';
import {parseJournal,replay,sameHistory} from '../src/shared/management.ts';
import {recoveryText} from '../src/shared/recovery-text.ts';
import {resultHistory} from '../src/shared/result-history.ts';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const p:Project={id:'p',name:'项目',repo:'a/b',managementRef:'management',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
const define:Command={kind:'define',purpose:'实际研究',scope:'调查',success:'报告',owner:'负责人',constraints:''};
const approve=async()=>true;
class Remote{
 journal?:Journal;
 authorityPath='docs/PROJECT_MANAGEMENT.json';
 mode:'ok'|'lost-before'|'lost-after'|'denied'='ok';
 offline=false;
 login='owner';
 puts:string[]=[];
 token(){if(!this.journal)return undefined;const b=Buffer.from(JSON.stringify(this.journal,null,2)+'\n');return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');}
 transport:ManagementTransport={credential:async()=>this.login?'test-token':undefined,request:async(endpoint,_,body)=>{
  if(this.offline)throw Error('offline');
  if(endpoint==='/user')return Response.json({login:this.login});
  if(endpoint.includes('/commits/')){const ref=endpoint.split('/').at(-1)!;return Response.json({sha:/^[a-f0-9]{40}$/.test(ref)?ref:'d'.repeat(40),commit:{tree:{sha:'a'.repeat(40)}}});}
  if(endpoint.includes('/git/trees/'))return Response.json({tree:this.journal?[{path:this.authorityPath,type:'blob',mode:'100644',sha:this.token()}]:[],truncated:false});
  if(body!==undefined){
   const b=body as {sha?:string;content:string};const proposal=JSON.parse(Buffer.from(b.content,'base64').toString()) as Journal;this.puts.push(proposal.entries.at(-1)!.id);
   if(this.mode==='denied')return new Response('',{status:403});
   if(b.sha!==this.token())return new Response('',{status:409});
   if(this.mode==='lost-before'){this.offline=true;throw Error('request lost');}
   this.journal=proposal;
   this.authorityPath=endpoint.split('/contents/')[1].split('/').map(decodeURIComponent).join('/');
   if(this.mode==='lost-after'){this.offline=true;throw Error('response lost');}
   return Response.json({});
  }
  if(!this.journal)return new Response('',{status:404});
  const b=Buffer.from(JSON.stringify(this.journal,null,2)+'\n');return Response.json({type:'file',encoding:'base64',sha:this.token(),size:b.length,content:b.toString('base64')});
 }};
}
async function fixture(t:import('node:test').TestContext){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-management-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));const remote=new Remote();return {dir,remote,store:new ManagementStore(dir,remote.transport)};}
test('local management persists and stale writes do not mutate it',async t=>{const {dir,store,remote}=await fixture(t),local={...p,repo:'',managementRef:'',index:''};const a=await store.change(local,0,undefined,define,approve);assert.equal(a.journal?.entries.length,1);assert.deepEqual(await new ManagementStore(dir,remote.transport).read(local,false),a);await assert.rejects(store.change(local,0,undefined,define,approve),/已变化/);assert.equal(remote.puts.length,0);});
test('successful shared write has verified remote event and no pending proposal',async t=>{const {store,remote}=await fixture(t);const a=await store.change(p,0,undefined,define,approve);assert.equal(a.state,'available');assert.equal(a.pending,undefined);assert.equal(remote.puts.length,1);assert.equal(a.journal?.entries[0].id,remote.puts[0]);});
test('lost response after remote commit survives restart, refresh never repeats PUT',async t=>{const {dir,store,remote}=await fixture(t);remote.mode='lost-after';const a=await store.change(p,0,undefined,define,approve);assert.equal(a.state,'failed');assert.ok(a.pending);const reopened=new ManagementStore(dir,remote.transport);assert.equal((await reopened.read(p,false)).pending?.proposal.entries[0].id,remote.puts[0]);remote.offline=false;const b=await reopened.read(p,true);assert.equal(b.state,'available');assert.equal(b.pending,undefined);assert.equal(b.journal?.entries.length,1);assert.equal(remote.puts.length,1);});
test('lost request blocks new operation, explicit retry reuses event and account',async t=>{const {dir,store,remote}=await fixture(t);remote.mode='lost-before';const a=await store.change(p,0,undefined,define,approve);assert.ok(a.pending);const reopened=new ManagementStore(dir,remote.transport);remote.offline=false;remote.mode='ok';await assert.rejects(reopened.change(p,0,undefined,define,approve),/待核对/);const checked=await reopened.read(p,true);assert.ok(checked.pending);remote.login='other';await assert.rejects(reopened.retry(p,approve),/原操作不同/);remote.login='owner';assert.ok((await reopened.retry(p,async()=>false)).pending);assert.equal(remote.puts.length,1);const b=await reopened.retry(p,approve);assert.equal(b.state,'available');assert.equal(b.pending,undefined);assert.deepEqual(remote.puts,[remote.puts[0],remote.puts[0]]);assert.equal(b.journal?.entries.length,1);});
test('definite permission rejection leaves original state and allows explicit correction',async t=>{const {store,remote}=await fixture(t);remote.mode='denied';const a=await store.change(p,0,undefined,define,approve);assert.equal(a.state,'missing');assert.match(a.error||'',/403/);assert.equal(a.pending,undefined);remote.mode='ok';assert.equal((await store.change(p,0,undefined,define,approve)).state,'available');});
test('competing creation is preserved rather than replaying old pending command',async t=>{const {store,remote}=await fixture(t);remote.mode='lost-before';const a=await store.change(p,0,undefined,define,approve);remote.offline=false;remote.journal=structuredClone(a.pending!.proposal);remote.journal.projectId='another-project';remote.journal.entries[0].id='different';const b=await store.read(p,true);assert.equal(b.state,'available');assert.equal(b.pending,undefined);assert.equal(b.journal?.projectId,'another-project');assert.match(b.error||'',/冲突/);assert.equal(b.conflict?.entry.id,a.pending?.proposal.entries[0].id);assert.deepEqual((await store.read(p,true)).conflict,b.conflict);assert.equal(remote.puts.length,1);});
test('remote history rewrite and broken cache never overwrite last trusted record',async t=>{const {dir,store,remote}=await fixture(t);const a=await store.change(p,0,undefined,define,approve);remote.journal!.entries[0].id='rewritten';const b=await store.read(p,true);assert.equal(b.state,'failed');assert.equal(b.journal?.entries[0].id,a.journal?.entries[0].id);const file=path.join(dir,'p.management.json');await fs.writeFile(file,'not json');await assert.rejects(store.read(p,true));assert.equal(await fs.readFile(file,'utf8'),'not json');});

test('a root Git project does not require an artificial knowledge index to address management records',async t=>{
 const {dir,remote}=await fixture(t);const root={...p,index:''};const requests:string[]=[];
 const transport:ManagementTransport={...remote.transport,request:async(endpoint,token,body)=>{requests.push(endpoint);return remote.transport.request(endpoint,token,body);}};
 const store=new ManagementStore(dir,transport);
 const missing=await store.read(root,true);assert.equal(missing.state,'missing');
 assert.ok(requests.includes('/repos/a/b/contents/PROJECT_MANAGEMENT.json?ref='+'d'.repeat(40)));
 assert.equal(requests.some(x=>x.includes('/docs/')),false);
 const a=await store.change(root,0,undefined,define,approve);assert.equal(a.state,'available');assert.equal(a.journal?.entries.length,1);
});

test('private management 404 explains that a local GitHub CLI login is unavailable',async t=>{
 const {dir}=await fixture(t),requests:string[]=[];
 const transport:ManagementTransport={credential:async()=>undefined,request:async(endpoint)=>{requests.push(endpoint);return new Response('',{status:404});}};
 const view=await new ManagementStore(dir,transport).read(p,true);
 assert.equal(view.state,'failed');
 assert.match(view.error||'',/GitHub HTTP 404/);
 assert.match(view.error||'',/未检测到可用的 GitHub CLI 登录/);
 assert.match(view.error||'',/私有仓库会以404隐藏无权访问和资源不存在/);
 assert.deepEqual(requests,[
  '/repos/a/b/commits/management'
 ]);
});

test('two independently persisted clients recover shared work across stale reads, competing writes and lost responses',async t=>{
 const {dir,remote}=await fixture(t);
 const a=new ManagementStore(path.join(dir,'a'),remote.transport),b=new ManagementStore(path.join(dir,'b'),remote.transport);
 let av=await a.change(p,0,undefined,define,approve);
 let bv=await b.read(p,true);
 assert.equal(bv.token,av.token);assert.equal(bv.journal?.entries.length,1);
 av=await a.change(p,1,av.token,{kind:'goal',title:'实际目标',expected:'可核对研究',conditions:['原件'],dependsOn:[]},approve);
 await assert.rejects(b.change(p,1,bv.token,{kind:'decision',title:'过时决定',note:'不能覆盖'},approve),/已变化/);
 bv=await b.read(p,true);assert.equal(bv.token,av.token);
 // A second client submits while A still has an old cache. Simulate loss after remote commit.
 remote.mode='lost-after';
 bv=await b.change(p,2,bv.token,{kind:'work',title:'真实工作',goalId:av.journal!.entries[1].id,requirements:'查证原件',expected:'报告',completion:'核对',dependsOn:[]},approve);
 assert.ok(bv.pending);const submitted=bv.pending!.proposal.entries.at(-1)!.id;
 remote.offline=false;remote.mode='ok';av=await a.read(p,true);assert.equal(av.journal?.entries.at(-1)?.id,submitted);
 const restarted=new ManagementStore(path.join(dir,'b'),remote.transport);bv=await restarted.read(p,true);
 assert.equal(bv.token,av.token);assert.equal(bv.pending,undefined);assert.equal(remote.puts.filter(id=>id===submitted).length,1);
 const before=JSON.stringify(remote.journal);await assert.rejects(a.change(p,2,undefined,{kind:'decision',title:'旧状态',note:'禁止重放'},approve),/已变化/);assert.equal(JSON.stringify(remote.journal),before);
});

test('a missing registered location cannot establish duplicate formal authority elsewhere',async t=>{
 const {dir}=await fixture(t);let writes=0;
 const transport:ManagementTransport={credential:async()=> 'token',request:async(endpoint,_,body)=>{
  if(body!==undefined){writes++;throw Error('unexpected write');}
  if(endpoint.includes('/commits/'))return Response.json({sha:'d'.repeat(40),commit:{tree:{sha:'a'.repeat(40)}}});
  if(endpoint.includes('/git/trees/'))return Response.json({tree:[{type:'blob',path:'project/PROJECT_MANAGEMENT.json'}],truncated:false});
  return new Response('',{status:404});
 }};
 const store=new ManagementStore(dir,transport);
 const view=await store.read(p,true);assert.equal(view.state,'failed');assert.match(view.error||'',/project\/PROJECT_MANAGEMENT.json/);
 await assert.rejects(store.change(p,0,undefined,define,approve),/禁止重复建立/);assert.equal(writes,0);
});

test('entry correction checks actual candidate history at a fixed revision and never mutates remote',async t=>{
 const {dir}=await fixture(t),current:Journal={schema:'project-ai-sys/management/1',projectId:'project-x',name:'项目',source:{repo:p.repo,ref:p.managementRef},entries:[{id:'definition',at:'2026-12-16T00:00:00Z',actor:{name:'owner',role:'owner'},command:define}]};
 let oldExists=true,altered=false,writes=0;const revision='d'.repeat(40);
 const response=(j:Journal)=>{const b=Buffer.from(JSON.stringify(j));return Response.json({type:'file',encoding:'base64',sha:createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),size:b.length,content:b.toString('base64')});};
 const transport:ManagementTransport={credential:async()=> 'token',request:async(endpoint,_,body)=>{
  if(body!==undefined){writes++;throw Error('unexpected write');}
  if(endpoint.includes('/commits/'))return Response.json({sha:revision,commit:{tree:{sha:'a'.repeat(40)}}});
  if(endpoint.includes('/git/trees/')){const j=altered?{...current,projectId:'another-project'}:current;const b=Buffer.from(JSON.stringify(j));return Response.json({tree:[{type:'blob',mode:'100644',path:oldExists?'docs/PROJECT_MANAGEMENT.json':'project/PROJECT_MANAGEMENT.json',sha:createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')}],truncated:false});}
  if(endpoint.includes('/docs/'))return oldExists?response(current):new Response('',{status:404});
  if(endpoint.includes('/project/PROJECT_MANAGEMENT.json')){assert.ok(endpoint.endsWith('ref='+revision));return response(altered?{...current,projectId:'another-project'}:current);}
  return new Response('',{status:404});
 }};
 const store=new ManagementStore(dir,transport);assert.equal((await store.read(p,true)).state,'available');
 await assert.rejects(store.verifyEntryChange(p,'project/INDEX.md',revision),/原位置仍有/);
 oldExists=false;altered=true;await assert.rejects(store.verifyEntryChange(p,'project/INDEX.md',revision),/历史不一致/);
 altered=false;const v=await store.verifyEntryChange(p,'project/INDEX.md',revision);assert.equal(v.journal?.projectId,current.projectId);
 assert.equal((await store.read(p,false)).journal?.projectId,current.projectId);assert.equal(writes,0);
});

test('ordinary project can repair its observed knowledge index without creating formal management',async t=>{
 const {dir,remote}=await fixture(t),store=new ManagementStore(dir,remote.transport);
 const v=await store.verifyEntryChange(p,'research/INDEX.md','f'.repeat(40));
 assert.equal(v.state,'missing');assert.equal(v.journal,undefined);assert.equal(remote.puts.length,0);
});


test('remote journal content must match its declared Git blob identity, size and UTF-8 before observation or mutation',async t=>{
 const {dir,remote}=await fixture(t);
 let mode:'ok'|'sha'|'size'|'encoding'|'utf8'='ok';
 const transport:ManagementTransport={credential:remote.transport.credential,request:async(endpoint,token,body)=>{
  const response=await remote.transport.request(endpoint,token,body);
  if(mode==='ok'||!response.ok||body!==undefined||!endpoint.includes('/contents/'))return response;
  const value=await response.json() as {sha:string;size:number;content:string};
  if(mode==='sha')value.sha='0'.repeat(40);
  if(mode==='size')value.size++;
  if(mode==='encoding')value.content='!'+value.content.slice(1);
  if(mode==='utf8'){
   const bytes=Buffer.from(value.content,'base64');
   const i=bytes.indexOf(Buffer.from('实际研究'));assert.ok(i>=0);
   bytes[i]=0xff;
   value.content=bytes.toString('base64');
   value.sha=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  }
  return Response.json(value);
 }};
 const store=new ManagementStore(dir,transport),trusted=await store.change(p,0,undefined,define,approve);
 assert.equal(trusted.state,'available');
 for(const kind of ['sha','size','encoding','utf8'] as const){
  mode=kind;const result=await store.read(p,true);
  assert.equal(result.state,'failed',kind);assert.deepEqual(result.journal,trusted.journal);assert.equal(result.token,trusted.token);
  await assert.rejects(store.change(p,1,trusted.token,{kind:'lifecycle',target:'active',note:'不可写入未核对来源'},approve));
  assert.equal(remote.puts.length,1);
 }
 mode='ok';assert.equal((await store.read(p,true)).state,'available');assert.equal(remote.puts.length,1);
});


test('actual self W05/W08 contracts and fixed originals survive isolated two-client review, rework and lost response recovery',async t=>{
 const {dir,remote}=await fixture(t),root=new URL('../../',import.meta.url),file=new URL('project/PROJECT_MANAGEMENT.json',root);
 const original=await fs.readFile(file,'utf8'),live=parseJournal(JSON.parse(original));
 // W08 was active at 727386e5. Event 117 deliberately blocked it. Run the original
 // rework test at its real historical prefix, without reactivating a live assignment.
 const journal=parseJournal({...live,entries:live.entries.slice(0,106)}),state=replay(journal);
 assert.equal(journal.entries.at(-1)?.id,'self-research-first-20261223-accepted');
 assert.ok(sameHistory(journal,live));
 assert.equal(live.entries[116].id,'control-core-defer-v1-w08-20261224');
 const deferred=replay(parseJournal({...live,entries:live.entries.slice(0,117)}));
 assert.equal(deferred.works.find(w=>w.id==='v1-w08')?.state,'blocked');
 const project:Project={...p,name:journal.name,repo:journal.source!.repo,managementRef:journal.source!.ref,index:'project/INDEX.md'};
 const work=state.works.find(w=>w.id==='v1-w08');assert.ok(work&&work.state==='active');assert.ok(state.works.some(w=>w.id==='v1-w05'));
 const git=(...args:string[])=>execFileSync('git',args,{cwd:fileURLToPath(root),encoding:'utf8'}).trim();
 const head=git('rev-parse','HEAD'),ref1='https://github.com/'+project.repo+'/blob/'+head+'/project/design/V1_IMPLEMENTATION_PLAN.md',ref2='https://github.com/'+project.repo+'/blob/'+head+'/project/research/system-reassessment.md';
 // Use real checked-out originals and actual contracts; all added events are isolated test fixtures, never the shared project.
 assert.ok(git('rev-parse',head+':project/design/V1_IMPLEMENTATION_PLAN.md'));assert.ok(git('rev-parse',head+':project/research/system-reassessment.md'));
 remote.journal=structuredClone(journal);remote.authorityPath='project/PROJECT_MANAGEMENT.json';
 const a=new ManagementStore(path.join(dir,'author'),remote.transport),b=new ManagementStore(path.join(dir,'reviewer'),remote.transport);
 let av=await a.read(project,true),bv=await b.read(project,true);
 const mutate=(client:ManagementStore,v:typeof av,command:Command)=>client.change(project,v.journal!.entries.length,v.token,command,approve);
 av=await mutate(a,av,{kind:'transition',id:work.id,action:'submit',reference:ref1,version:'isolated-first',note:'隔离活动：实际合同原件'});
 assert.equal(av.state,'available');
 await assert.rejects(mutate(b,bv,{kind:'transition',id:work.id,action:'return',note:'过时记录不得覆盖'}),/已变化/);
 bv=await b.read(project,true);const first=bv.journal!.entries.at(-1)!.id;
 bv=await mutate(b,bv,{kind:'transition',id:work.id,action:'return',note:'隔离活动：须补真实系统研究依据'});
 const correction=bv.journal!.entries.at(-1)!.id;
 av=await a.read(project,true);av=await mutate(a,av,{kind:'transition',id:work.id,action:'start',note:'隔离活动：按原退回继续'});
 const c={project:project.name,entry:project.index,observation:'available' as const,role:work.responsible,manager:false,workId:work.id};
 const packet=recoveryText(replay(av.journal!),c);
 assert.ok(packet.includes(work.requirements));assert.ok(packet.includes(work.completion));assert.ok(packet.includes(correction));assert.ok(packet.includes(ref1));assert.match(packet,/须补真实系统研究依据/);
 remote.mode='lost-after';av=await mutate(a,av,{kind:'transition',id:work.id,action:'submit',reference:ref2,version:'isolated-revised',note:'隔离活动：新原件'});
 assert.ok(av.pending);const revised=av.pending!.proposal.entries.at(-1)!.id;
 remote.offline=false;remote.mode='ok';
 const recovered=new ManagementStore(path.join(dir,'author'),remote.transport);
 av=await recovered.read(project,true);bv=await b.read(project,true);assert.equal(av.token,bv.token);assert.equal(av.pending,undefined);
 const history=resultHistory(bv.journal!,replay(bv.journal!));
 const rows=history.filter(r=>r.workId===work.id);
 assert.deepEqual(rows.slice(0,2).map(r=>[r.id,r.reference,r.status,r.reviews.map(e=>e.id)]),[[revised,ref2,'review',[]],[first,ref1,'historical',[correction]]]);
 assert.equal(remote.puts.filter(id=>id===revised).length,1);assert.equal(remote.puts.length,4);assert.ok(sameHistory(journal,bv.journal!));
 assert.equal(bv.journal!.entries.length,journal.entries.length+4);
 assert.equal(await fs.readFile(file,'utf8'),original);
 console.log('PAIS_SELF_REWORK_EVIDENCE '+JSON.stringify({head,actualContract:work.id,originalEvents:journal.entries.length,isolatedEvents:4,fixedOriginals:2,confirmedWrites:remote.puts.length,staleWriteRejected:true,lostResponseRecovered:true,originalUnchanged:true}));
});

test('404 cannot establish absence when the actual tree contradicts it or is not proven complete',async t=>{
 const {dir,remote}=await fixture(t),seed=new ManagementStore(dir,remote.transport);
 const trusted=await seed.change(p,0,undefined,define,approve);
 const fixed='d'.repeat(40),treeSha='a'.repeat(40);
 const cases:{name:string;tree:unknown;error:RegExp}[]=[
  {name:'registered blob',tree:{tree:[{path:'docs/PROJECT_MANAGEMENT.json',type:'blob',mode:'100644'}],truncated:false},error:/登记管理入口/},
  {name:'registered symlink',tree:{tree:[{path:'docs/PROJECT_MANAGEMENT.json',type:'blob',mode:'120000'}],truncated:false},error:/登记管理入口/},
  {name:'parent symlink',tree:{tree:[{path:'docs',type:'blob',mode:'120000'}],truncated:false},error:/父路径/},
  {name:'other symlink',tree:{tree:[{path:'project/PROJECT_MANAGEMENT.json',type:'blob',mode:'120000'}],truncated:false},error:/禁止重复建立/},
  {name:'other directory',tree:{tree:[{path:'project/PROJECT_MANAGEMENT.json',type:'tree',mode:'040000'}],truncated:false},error:/禁止重复建立/},
  {name:'truncated',tree:{tree:[],truncated:true},error:/未完整核对/},
  {name:'unknown completeness',tree:{tree:[]},error:/未完整核对/}
 ];
 for(const c of cases){
  let puts=0;
  const transport:ManagementTransport={credential:async()=> 'token',request:async(endpoint,_,body)=>{
   if(body!==undefined){puts++;throw Error('unexpected write');}
   if(endpoint.includes('/commits/'))return Response.json({sha:fixed,commit:{tree:{sha:treeSha}}});
   if(endpoint.includes('/git/trees/'))return Response.json(c.tree);
   return new Response('',{status:404});
  }};
  const store=new ManagementStore(dir,transport);
  const view=await store.read(p,true);
  assert.equal(view.state,'failed',c.name);assert.match(view.error||'',c.error);
  assert.deepEqual(view.journal,trusted.journal);assert.equal(view.token,trusted.token);
  await assert.rejects(store.change(p,1,trusted.token,{kind:'lifecycle',target:'active',note:'不能覆盖未核对权威'},approve),c.error);
  const fresh=new ManagementStore(path.join(dir,c.name),transport);
  await assert.rejects(fresh.change(p,0,undefined,define,approve),c.error);
  assert.equal(puts,0,c.name);
 }
});

test('entry correction pins both locations and cannot skip proof of absence at the old location',async t=>{
 const {dir,remote}=await fixture(t),fixed='d'.repeat(40),treeSha='a'.repeat(40);
 const seed=new ManagementStore(dir,remote.transport),trusted=await seed.change(p,0,undefined,define,approve);
 let oldExists=true,unknown=false;const reads:string[]=[];let puts=0;
 const transport:ManagementTransport={credential:async()=> 'token',request:async(endpoint,token,body)=>{
  if(body!==undefined){puts++;throw Error('unexpected write');}
  reads.push(endpoint);
  if(endpoint.endsWith('/commits/management'))return Response.json({sha:fixed,commit:{tree:{sha:treeSha}}});
  if(endpoint.endsWith('/commits/'+fixed))return Response.json({sha:fixed,commit:{tree:{sha:treeSha}}});
  if(endpoint.includes('/git/trees/'))return Response.json({tree:[{path:'project/PROJECT_MANAGEMENT.json',type:'blob',mode:'100644',sha:remote.token()},...(oldExists?[{path:'docs/PROJECT_MANAGEMENT.json',type:'blob',mode:'100644'}]:[])],...(unknown?{}:{truncated:false})});
  assert.ok(endpoint.endsWith('ref='+fixed));
  if(endpoint.includes('/docs/'))return new Response('',{status:404});
  return remote.transport.request(endpoint,token);
 }};
 const store=new ManagementStore(dir,transport);
 await assert.rejects(store.verifyEntryChange(p,'project/INDEX.md'),/登记管理入口/);
 assert.equal(reads.some(x=>x.includes('/contents/project/')),false);
 oldExists=false;unknown=true;
 await assert.rejects(store.verifyEntryChange(p,'project/INDEX.md'),/未完整核对/);
 unknown=false;reads.length=0;
 const observed=await store.verifyEntryChange(p,'project/INDEX.md');
 assert.equal(observed.token,trusted.token);assert.deepEqual(observed.journal,trusted.journal);
 assert.equal(reads.filter(x=>x.endsWith('/commits/management')).length,1);
 assert.equal(reads.filter(x=>x.includes('/contents/')).length,2);
 assert.equal(puts,0);
 assert.deepEqual((await store.read(p,false)).journal,trusted.journal);
});

test('first creation rechecks authority after operator confirmation and never writes a duplicate path',async t=>{
 const {dir,remote}=await fixture(t);let alternative=false;
 const transport:ManagementTransport={...remote.transport,request:async(endpoint,token,body)=>{
  if(alternative&&endpoint.includes('/git/trees/'))return Response.json({tree:[{type:'blob',mode:'100644',path:'project/PROJECT_MANAGEMENT.json'}],truncated:false});
  return remote.transport.request(endpoint,token,body);
 }};
 const store=new ManagementStore(dir,transport);
 await assert.rejects(store.change(p,0,undefined,define,async()=>{alternative=true;return true;}),/禁止重复建立/);
 assert.equal(remote.puts.length,0);assert.equal((await store.read(p,false)).pending,undefined);
 alternative=false;
 assert.equal((await store.change(p,0,undefined,define,approve)).state,'available');
 assert.equal(remote.puts.length,1);
});

test('retry of uncertain creation rechecks alternate authority after confirmation and retains the original pending event',async t=>{
 const {dir,remote}=await fixture(t);let alternative=false;
 const transport:ManagementTransport={...remote.transport,request:async(endpoint,token,body)=>{
  if(alternative&&endpoint.includes('/git/trees/'))return Response.json({tree:[{type:'blob',mode:'100644',path:'project/PROJECT_MANAGEMENT.json'}],truncated:false});
  return remote.transport.request(endpoint,token,body);
 }};
 const store=new ManagementStore(dir,transport);
 remote.mode='lost-before';
 const a=await store.change(p,0,undefined,define,approve);
 assert.ok(a.pending);const id=a.pending.proposal.entries[0].id;
 remote.offline=false;remote.mode='ok';
 await assert.rejects(store.retry(p,async()=>{alternative=true;return true;}),/禁止重复建立/);
 assert.deepEqual(remote.puts,[id]);
 const reopened=new ManagementStore(dir,transport);
 assert.equal((await reopened.read(p,false)).pending?.proposal.entries[0].id,id);
 alternative=false;
 assert.equal((await reopened.retry(p,approve)).state,'available');
 assert.deepEqual(remote.puts,[id,id]);
});

test('successful Contents must belong to the unique regular authority in the same fixed tree',async t=>{
 const {dir,remote}=await fixture(t),seed=new ManagementStore(dir,remote.transport);
 const trusted=await seed.change(p,0,undefined,define,approve);
 const fixed='d'.repeat(40),treeSha='a'.repeat(40);
 const entry={path:'docs/PROJECT_MANAGEMENT.json',type:'blob',mode:'100644',sha:trusted.token};
 const cases:{name:string;tree:unknown;error:RegExp}[]=[
  {name:'duplicate authority same bytes',tree:{tree:[entry,{...entry,path:'project/PROJECT_MANAGEMENT.json'}],truncated:false},error:/歧义权威/},
  {name:'symlink target bytes',tree:{tree:[{...entry,mode:'120000'}],truncated:false},error:/固定文件树身份/},
  {name:'wrong blob',tree:{tree:[{...entry,sha:'f'.repeat(40)}],truncated:false},error:/固定文件树身份/},
  {name:'missing mode',tree:{tree:[{...entry,mode:undefined}],truncated:false},error:/固定文件树身份/},
  {name:'missing entry',tree:{tree:[],truncated:false},error:/固定文件树身份/},
  {name:'parent conflict',tree:{tree:[entry,{path:'docs',type:'blob',mode:'120000'}],truncated:false},error:/固定文件树身份/},
  {name:'truncated',tree:{tree:[entry],truncated:true},error:/未完整核对/}
 ];
 let active:unknown={tree:[entry],truncated:false},puts=0;
 const reads:string[]=[];
 const transport:ManagementTransport={...remote.transport,request:async(endpoint,token,body)=>{
  if(body!==undefined){puts++;throw Error('unexpected write');}
  reads.push(endpoint);
  if(endpoint.endsWith('/commits/management'))return Response.json({sha:fixed,commit:{tree:{sha:treeSha}}});
  if(endpoint==='/repos/a/b/git/trees/'+treeSha+'?recursive=1')return Response.json(active);
  assert.equal(endpoint,'/repos/a/b/contents/docs/PROJECT_MANAGEMENT.json?ref='+fixed);
  return remote.transport.request(endpoint,token);
 }};
 const store=new ManagementStore(dir,transport);
 assert.equal((await store.read(p,true)).state,'available');
 assert.deepEqual(reads,['/repos/a/b/commits/management','/repos/a/b/contents/docs/PROJECT_MANAGEMENT.json?ref='+fixed,'/repos/a/b/git/trees/'+treeSha+'?recursive=1']);
 for(const c of cases){
  active=c.tree;
  const rejected=await store.read(p,true);
  assert.equal(rejected.state,'failed',c.name);assert.match(rejected.error||'',c.error);
  assert.equal(rejected.token,trusted.token);assert.deepEqual(rejected.journal,trusted.journal);
  await assert.rejects(store.change(p,1,trusted.token,{kind:'lifecycle',target:'active',note:'不能使用歧义权威'},approve),c.error);
  const fresh=new ManagementStore(path.join(dir,c.name),transport);
  const freshView=await fresh.read(p,true);assert.equal(freshView.state,'failed');assert.equal(freshView.journal,undefined);
 }
 active={tree:[entry],truncated:false};assert.equal((await store.read(p,true)).state,'available');assert.equal(puts,0);
});

test('existing authority is rechecked after append confirmation even if its own blob is unchanged',async t=>{
 const {dir,remote}=await fixture(t);let alternative=false;
 const transport:ManagementTransport={...remote.transport,request:async(endpoint,token,body)=>{
  if(alternative&&endpoint.includes('/git/trees/'))return Response.json({tree:[{path:remote.authorityPath,type:'blob',mode:'100644',sha:remote.token()},{path:'project/PROJECT_MANAGEMENT.json',type:'blob',mode:'100644',sha:remote.token()}],truncated:false});
  return remote.transport.request(endpoint,token,body);
 }};
 const store=new ManagementStore(dir,transport);
 const first=await store.change(p,0,undefined,define,approve);
 const command:Command={kind:'goal',title:'实际目标',expected:'可复核研究',conditions:['固定原件'],dependsOn:[]};
 await assert.rejects(store.change(p,1,first.token,command,async()=>{alternative=true;return true;}),/歧义权威/);
 assert.equal(remote.puts.length,1);assert.equal(remote.token(),first.token);
 const retained=await new ManagementStore(dir,transport).read(p,false);
 assert.equal(retained.pending,undefined);assert.deepEqual(retained.journal,first.journal);
 alternative=false;
 const next=await store.change(p,1,first.token,command,approve);
 assert.equal(next.state,'available');assert.equal(next.journal?.entries.length,2);assert.equal(remote.puts.length,2);
});

test('uncertain append retry rechecks unique authority after confirmation and retains the same pending event',async t=>{
 const {dir,remote}=await fixture(t);let alternative=false;
 const transport:ManagementTransport={...remote.transport,request:async(endpoint,token,body)=>{
  if(alternative&&endpoint.includes('/git/trees/'))return Response.json({tree:[{path:remote.authorityPath,type:'blob',mode:'100644',sha:remote.token()},{path:'project/PROJECT_MANAGEMENT.json',type:'blob',mode:'100644',sha:remote.token()}],truncated:false});
  return remote.transport.request(endpoint,token,body);
 }};
 const store=new ManagementStore(dir,transport);
 const first=await store.change(p,0,undefined,define,approve);
 remote.mode='lost-before';
 const pending=await store.change(p,1,first.token,{kind:'goal',title:'实际目标',expected:'可复核研究',conditions:['固定原件'],dependsOn:[]},approve);
 assert.ok(pending.pending);const id=pending.pending.proposal.entries.at(-1)!.id;
 remote.offline=false;remote.mode='ok';
 await assert.rejects(store.retry(p,async()=>{alternative=true;return true;}),/歧义权威/);
 assert.equal(remote.puts.length,2);assert.equal(remote.token(),first.token);
 const reopened=new ManagementStore(dir,transport);
 const retained=await reopened.read(p,false);
 assert.deepEqual(retained.pending,pending.pending);assert.equal(retained.pending?.proposal.entries.at(-1)?.id,id);
 alternative=false;
 const next=await reopened.retry(p,approve);
 assert.equal(next.state,'available');assert.equal(next.pending,undefined);assert.equal(next.journal?.entries.length,2);
 assert.equal(next.journal?.entries.at(-1)?.id,id);assert.deepEqual(remote.puts.slice(1),[id,id]);
});
test('D4 legacy management rejects registered targets before requesting the default login',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-managed-test-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const folder=path.join(dir,'.project-ai-sys','d4');await fs.mkdir(folder,{recursive:true});
 const target={repo:'example/managed',root:dir,ref:'refs/heads/main'};
 await fs.writeFile(path.join(folder,'approved.json'),JSON.stringify({schema:'pais/managed-targets/1',targets:[target]}));
 const script=[
   "import {ManagementStore} from './src/main/management-store.ts';",
   "const s=new ManagementStore('test-cache',{credential:()=>{throw Error('unexpected default identity');}});",
   "const v=await s.read({id:'test',repo:'Example/Managed',managementRef:'main'},true);",
   "if(!v.error?.includes('受管同步保护'))throw Error('registration ignored');"
 ].join('\n');
 const source=fileURLToPath(new URL('../src/main/management-store.ts',import.meta.url));
 const {pathToFileURL}=await import('node:url');
 execFileSync(process.execPath,['--experimental-strip-types','--input-type=module','-e',
   script.replace('./src/main/management-store.ts',pathToFileURL(source).href)],{
   cwd:dir,env:{...process.env,HOME:dir,USERPROFILE:dir},stdio:'pipe',timeout:15000});
});
