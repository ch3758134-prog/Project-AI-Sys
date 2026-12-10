import {test} from 'node:test';
import assert from 'node:assert/strict';
import {saveRemoteOutputs} from '../src/main/output-store.ts';
import {parseProjectView} from '../src/shared/project-view.ts';
import type {Project} from '../src/shared/types.ts';
import type {OutputCommand} from '../src/shared/output-edit.ts';
const sha='a'.repeat(40),blob='b'.repeat(40),tree='c'.repeat(40);
const p:Project={id:'p',name:'Research',repo:'owner/project',managementRef:'main',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
const original={schema:'project-ai-sys/project-view/1',project:p.name,repo:p.repo,managementRef:p.managementRef,asOf:'2026-12-10T00:00:00Z',goal:'Goal',summary:'Summary',basis:[{ref:'main',sha}],sources:[{id:'paper',title:'Paper',url:'https://github.com/owner/project/blob/'+sha+'/paper.md'}],topics:[],actions:[],changes:[],extension:{keep:true}};
const cmd:OutputCommand={kind:'put',title:'Report',description:'',sources:['paper'],newSources:[]};
function transport(mode:'ok'|'conflict'|'lost'|'unreadable'='ok'){
 let raw:Record<string,unknown>=structuredClone(original),writes=0,reads=0;
 const request:typeof fetch=async(input,init)=>{
  if(String(input).endsWith('/git/commits/'+sha))return Response.json({sha,tree:{sha:tree}});
  if(String(input).endsWith('/git/trees/'+tree))return Response.json({sha:tree,tree:[{path:'paper.md',type:'blob',mode:'100644',sha:blob}]});
  assert.match(String(input),/\/contents\/docs\/PROJECT_VIEW\.json/);
  if(init?.method==='PUT'){
   writes++;const b=JSON.parse(String(init.body));assert.equal(b.sha,blob);assert.equal(b.branch,'main');
   if(mode==='conflict'){raw={...raw,summary:'new external update'};return new Response('',{status:409});}
   raw=JSON.parse(Buffer.from(b.content,'base64').toString());
   if(mode==='lost'||mode==='unreadable')throw Error('network lost after writing');
   return Response.json({commit:{sha}});
  }
  reads++;if(mode==='unreadable'&&reads>1)throw Error('readback unavailable');
  const bytes=Buffer.from(JSON.stringify(raw));return Response.json({type:'file',sha:blob,encoding:'base64',size:bytes.length,content:bytes.toString('base64')});
 };
 return {request,writes:()=>writes,raw:()=>raw};
}
const expected=parseProjectView(original,p);
const save=(t:ReturnType<typeof transport>,confirm=async()=>true)=>saveRemoteOutputs(p,expected,cmd,'fake',()=> 'new-output',confirm,t.request);
test('remote output edit uses exact file SHA, preserves unrelated fields, and confirms by reading back',async()=>{
 const t=transport();assert.equal(await save(t),true);assert.equal(t.writes(),1);assert.deepEqual(t.raw().extension,original.extension);
 assert.equal((t.raw().outputs as {id:string}[])[0].id,'new-output');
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
  if(String(input).endsWith('/commits/main'))return Response.json({sha});
  if(String(input).endsWith('/git/commits/'+sha))return Response.json({sha,tree:{sha:tree}});
  if(String(input).endsWith('/git/trees/'+tree))return Response.json({sha:tree,tree:[{path:'paper.md',type:'blob',mode:'100644',sha:blob}]});
  if(init?.method==='PUT'){
   writes++;const b=JSON.parse(String(init.body));assert.equal(b.sha,undefined);
   raw=JSON.parse(Buffer.from(b.content,'base64').toString());return Response.json({commit:{sha}});
  }
  if(!raw)return new Response('',{status:404});
  const bytes=Buffer.from(JSON.stringify(raw));return Response.json({type:'file',sha:blob,encoding:'base64',size:bytes.length,content:bytes.toString('base64')});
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
