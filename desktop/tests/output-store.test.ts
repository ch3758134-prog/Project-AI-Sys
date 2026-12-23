import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {saveRemoteOutputs} from '../src/main/output-store.ts';
import {outputComparisonUrl,parseProjectView} from '../src/shared/project-view.ts';
import type {Project} from '../src/shared/types.ts';
import type {OutputCommand} from '../src/shared/output-edit.ts';
const sha='a'.repeat(40),blob='b'.repeat(40),tree='c'.repeat(40);
const p:Project={id:'p',name:'Research',repo:'owner/project',managementRef:'main',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
const original={schema:'project-ai-sys/project-view/1',project:p.name,repo:p.repo,managementRef:p.managementRef,asOf:'2026-12-10T00:00:00Z',goal:'Goal',summary:'Summary',basis:[{ref:'main',sha}],sources:[{id:'paper',title:'Paper',url:'https://github.com/owner/project/blob/'+sha+'/paper.md'}],topics:[],actions:[],changes:[],extension:{keep:true}};
const cmd:OutputCommand={kind:'put',title:'Report',description:'',sources:['paper'],newSources:[]};
const blobSha=(bytes:Buffer)=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
const contents=(bytes:Buffer)=>({type:'file',sha:blobSha(bytes),encoding:'base64',size:bytes.length,content:bytes.toString('base64')});
function transport(mode:'ok'|'conflict'|'lost'|'unreadable'|'corrupt-before'|'corrupt-after'='ok',seed:Record<string,unknown>=original){
 let raw:Record<string,unknown>=structuredClone(seed),bytes=Buffer.from(JSON.stringify(raw)),writes=0,reads=0;
 const request:typeof fetch=async(input,init)=>{
  if(String(input).endsWith('/git/commits/'+sha))return Response.json({sha,tree:{sha:tree}});
  if(String(input).endsWith('/git/trees/'+tree))return Response.json({sha:tree,tree:[{path:'paper.md',type:'blob',mode:'100644',sha:blob}]});
  assert.match(String(input),/\/contents\/docs\/PROJECT_VIEW\.json/);
  if(init?.method==='PUT'){
   writes++;const b=JSON.parse(String(init.body));assert.equal(b.sha,blobSha(bytes));assert.equal(b.branch,'main');
   if(mode==='conflict'){raw={...raw,summary:'new external update'};bytes=Buffer.from(JSON.stringify(raw));return new Response('',{status:409});}
   bytes=Buffer.from(b.content,'base64');raw=JSON.parse(bytes.toString());
   if(mode==='lost'||mode==='unreadable')throw Error('network lost after writing');
   return Response.json({commit:{sha}});
  }
  reads++;if(mode==='unreadable'&&reads>1)throw Error('readback unavailable');
  const value=contents(bytes);if(mode==='corrupt-before'||mode==='corrupt-after'&&reads>1)value.sha='0'.repeat(40);return Response.json(value);
 };
 return {request,writes:()=>writes,raw:()=>raw};
}
const expected=parseProjectView(original,p);
const save=(t:ReturnType<typeof transport>,confirm=async()=>true)=>saveRemoteOutputs(p,expected,cmd,'fake',()=> 'new-output',confirm,t.request);
test('remote output edit uses exact file SHA, preserves unrelated fields, and confirms by reading back',async()=>{
 const t=transport();assert.equal(await save(t),true);assert.equal(t.writes(),1);assert.deepEqual(t.raw().extension,original.extension);
 assert.equal((t.raw().outputs as {id:string}[])[0].id,'new-output');
});
test('shared fixed comparison survives a confirmed write and exact remote readback',async()=>{
 const baseSha='d'.repeat(40),headSha='e'.repeat(40),baseSource='base-version',headSource='head-version';
 const seed={...original,sources:[...original.sources,{id:baseSource,title:'Earlier fixed source',url:`https://github.com/owner/project/commit/${baseSha}`},{id:headSource,title:'Current fixed source',url:`https://github.com/owner/project/blob/${headSha}/README.md`}],outputs:[{id:'candidate',title:'Candidate',description:'Fixed versions',sources:[baseSource,headSource],comparison:{baseSource,headSource}}]};
 const expectedView=parseProjectView(seed,p),command:OutputCommand={kind:'put',id:'candidate',title:'Candidate reviewed',description:'Retain exact comparison',sources:[baseSource,headSource],newSources:[]};
 const t=transport('ok',seed);assert.equal(await saveRemoteOutputs(p,expectedView,command,'fake',()=> 'unused',async()=>true,t.request),true);assert.equal(t.writes(),1);
 const readback=parseProjectView(t.raw(),p);assert.deepEqual(readback.outputs?.[0].comparison,{baseSource,headSource});
 assert.equal(outputComparisonUrl(readback,readback.outputs![0]),`https://github.com/owner/project/compare/${baseSha}...${headSha}`);
});
test('cancel and stale expected view never write',async()=>{
 const t=transport();assert.equal(await save(t,async()=>false),false);assert.equal(t.writes(),0);
 await assert.rejects(saveRemoteOutputs(p,{...expected,summary:'stale'},cmd,'fake',()=> 'id',async()=>true,t.request),/远端项目认识已变化/);assert.equal(t.writes(),0);
});
test('conflict and uncertain network outcomes never blindly retry',async()=>{
 const t=transport('conflict');await assert.rejects(save(t),/未确认/);assert.equal(t.writes(),1);assert.equal(t.raw().summary,'new external update');
 const lost=transport('lost');assert.equal(await save(lost),true);assert.equal(lost.writes(),1);
 const unreadable=transport('unreadable');await assert.rejects(save(unreadable),/无法确认/);assert.equal(unreadable.writes(),1);
});

test('a normal Git repository without a project view can create its first output without overwriting concurrent creation',async()=>{
 const first:OutputCommand={kind:'put',title:'Report',description:'',sources:[],newSources:[{title:'Paper',url:'https://github.com/owner/project/blob/'+sha+'/paper.md'}]};
 let raw:Record<string,unknown>|undefined,writes=0;
 const request:typeof fetch=async(input,init)=>{
  if(String(input).endsWith('/commits/main'))return Response.json({sha,commit:{tree:{sha:tree}}});
  if(String(input).endsWith('/git/trees/'+tree+'?recursive=1'))return Response.json({sha:tree,truncated:false,tree:[{path:'docs/INDEX.md',type:'blob',mode:'100644',sha:blob},{path:'paper.md',type:'blob',mode:'100644',sha:blob}]});
  if(String(input).endsWith('/git/commits/'+sha))return Response.json({sha,tree:{sha:tree}});
  if(String(input).endsWith('/git/trees/'+tree))return Response.json({sha:tree,tree:[{path:'paper.md',type:'blob',mode:'100644',sha:blob}]});
  if(init?.method==='PUT'){
   writes++;const b=JSON.parse(String(init.body));assert.equal(b.sha,undefined);
   raw=JSON.parse(Buffer.from(b.content,'base64').toString());return Response.json({commit:{sha}});
  }
  if(!raw)return new Response('',{status:404});
  return Response.json(contents(Buffer.from(JSON.stringify(raw))));
 };
 let n=0;
 assert.equal(await saveRemoteOutputs(p,null,first,'fake',()=> 'new-'+(++n),async()=>true,request),true);
 const v=parseProjectView(raw,p);assert.equal(v.outputs?.length,1);assert.equal(v.basis[0].sha,sha);assert.equal(v.topics.length,0);assert.match(v.summary,/尚未整理/);
 await assert.rejects(saveRemoteOutputs(p,null,first,'fake',()=> 'new-'+(++n),async()=>true,request),/已有项目认识/);assert.equal(writes,1);
});
test('first registration refuses missing branch and never writes',async()=>{
 let writes=0;
 const request:typeof fetch=async(_input,init)=>{if(init?.method==='PUT')writes++;return new Response('',{status:404});};
 await assert.rejects(saveRemoteOutputs(p,null,cmd,'fake',()=> 'new',async()=>true,request),/无法确认项目分支/);
 assert.equal(writes,0);
});

test('a shared output cannot be saved if its fixed file is not present on the remote',async()=>{
 const t=transport();
 const request:typeof fetch=async(input,init)=>String(input).endsWith('/git/trees/'+tree)?Response.json({sha:tree,tree:[]}):t.request(input,init);
 await assert.rejects(saveRemoteOutputs(p,expected,cmd,'fake',()=> 'new-output',async()=>true,request),/远端不存在所选原件/);
 assert.equal(t.writes(),0);
});


test('output edits reject unverified original bytes and never confirm corrupted write readback',async()=>{
 const initial=transport('corrupt-before');await assert.rejects(save(initial),/Git blob SHA/);assert.equal(initial.writes(),0);
 const after=transport('corrupt-after');await assert.rejects(save(after),/无法确认/);assert.equal(after.writes(),1);
 const invalid=transport();const request:typeof fetch=async(input,init)=>{
  const r=await invalid.request(input,init);if(!String(input).includes('/contents/')||init?.method==='PUT'||!r.ok)return r;
  const body=await r.json() as {content:string};body.content='!'+body.content.slice(1);return Response.json(body);
 };
 await assert.rejects(saveRemoteOutputs(p,expected,cmd,'fake',()=> 'new-output',async()=>true,request),/编码/);assert.equal(invalid.writes(),0);
});


test('first output registration rejects misplaced authority, incomplete discovery and branch changes during confirmation',async()=>{
 const first:OutputCommand={kind:'put',title:'Report',description:'',sources:[],newSources:[{title:'Paper',url:'https://github.com/owner/project/blob/'+sha+'/paper.md'}]};
 for(const mode of ['other-view','other-management','truncated','missing-index','branch-moved'] as const){
  let writes=0,branches=0,confirmations=0;
  const request:typeof fetch=async(input,init)=>{
   const url=String(input);if(init?.method==='PUT'){writes++;throw Error('unexpected write');}
   if(url.endsWith('/commits/main'))return Response.json({sha:mode==='branch-moved'&&branches++>0?'d'.repeat(40):sha,commit:{tree:{sha:tree}}});
   if(url.endsWith('/git/trees/'+tree+'?recursive=1'))return Response.json({sha:tree,truncated:mode==='truncated',tree:[...(mode==='missing-index'?[]:[{path:'docs/INDEX.md',type:'blob',mode:'100644',sha:blob}]),...(mode==='other-view'||mode==='other-management'?[{path:'project/PROJECT_'+(mode==='other-view'?'VIEW':'MANAGEMENT')+'.json',type:'blob',mode:'100644',sha:blob}]:[])]});
   if(url.endsWith('/git/commits/'+sha))return Response.json({sha,tree:{sha:tree}});
   if(url.endsWith('/git/trees/'+tree))return Response.json({sha:tree,tree:[{path:'paper.md',type:'blob',mode:'100644',sha:blob}]});
   return new Response('',{status:404});
  };
  await assert.rejects(saveRemoteOutputs(p,null,first,'fake',()=> 'new-output',async()=>{confirmations++;return true;},request),/实际认识或其他正式管理入口|目录未完整|知识入口未找到|确认期间项目分支已变化/);
  assert.equal(writes,0,mode);assert.equal(confirmations,mode==='branch-moved'?1:0,mode);
 }
});
