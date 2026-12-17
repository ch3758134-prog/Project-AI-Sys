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

const p:Project={id:'p',name:'项目',repo:'a/b',managementRef:'management',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
const define:Command={kind:'define',purpose:'实际研究',scope:'调查',success:'报告',owner:'负责人',constraints:''};
const approve=async()=>true;
class Remote{
 journal?:Journal;
 mode:'ok'|'lost-before'|'lost-after'|'denied'='ok';
 offline=false;
 login='owner';
 puts:string[]=[];
 token(){if(!this.journal)return undefined;const b=Buffer.from(JSON.stringify(this.journal,null,2)+'\n');return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');}
 transport:ManagementTransport={credential:async()=>this.login?'test-token':undefined,request:async(endpoint,_,body)=>{
  if(this.offline)throw Error('offline');
  if(endpoint==='/user')return Response.json({login:this.login});
  if(endpoint.includes('/commits/'))return Response.json({commit:{tree:{sha:'a'.repeat(40)}}});
  if(endpoint.includes('/git/trees/'))return Response.json({tree:[],truncated:false});
  if(body!==undefined){
   const b=body as {sha?:string;content:string};const proposal=JSON.parse(Buffer.from(b.content,'base64').toString()) as Journal;this.puts.push(proposal.entries.at(-1)!.id);
   if(this.mode==='denied')return new Response('',{status:403});
   if(b.sha!==this.token())return new Response('',{status:409});
   if(this.mode==='lost-before'){this.offline=true;throw Error('request lost');}
   this.journal=proposal;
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
 assert.ok(requests.includes('/repos/a/b/contents/PROJECT_MANAGEMENT.json?ref=management'));
 assert.equal(requests.some(x=>x.includes('/docs/')),false);
 const a=await store.change(root,0,undefined,define,approve);assert.equal(a.state,'available');assert.equal(a.journal?.entries.length,1);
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
  if(endpoint.includes('/commits/'))return Response.json({commit:{tree:{sha:'a'.repeat(40)}}});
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
  if(endpoint.includes('/commits/'))return Response.json({commit:{tree:{sha:'a'.repeat(40)}}});
  if(endpoint.includes('/git/trees/'))return Response.json({tree:[{type:'blob',path:'project/PROJECT_MANAGEMENT.json'}],truncated:false});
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
