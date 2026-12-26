import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {recents,remoteChoice,same,type Result} from '../src/main/read-model.ts';
const {inspectLocal,inspectRemote,jobsFor}=await import('../../core/continuity/'+'desktop.mjs');
const repo='ch3758134-prog/Project-AI-Sys',branch='main',oid='1'.repeat(40),other='2'.repeat(40);
const ref='refs/heads/main',login='selected',choice={kind:'remote' as const,repo,branch,login};
const journal=fs.readFileSync('../project/PROJECT_MANAGEMENT.json');
const doc='project/PROJECT_MANAGEMENT.json';
const run={repository:{full_name:repo},head_branch:branch,head_sha:oid,workflow_id:5,id:21,run_attempt:1,status:'completed',conclusion:'success',name:'verify'};
function client(overrides:Record<string,unknown>={}){
 const endpoints:Record<string,unknown>={
  '/user':{login,id:20},'':{id:19,full_name:repo},
  '/git/ref/heads/main':{ref,object:{sha:oid,type:'commit'}},
  ['/git/trees/'+oid+'?recursive=1']:{truncated:false,tree:[{type:'blob',path:doc,size:journal.length,mode:'100644',sha:other}]},
  ['/git/blobs/'+other]:{sha:other,encoding:'base64',content:journal.toString('base64')},
  '/actions/runs?branch=main&per_page=20':{workflow_runs:[run]},...overrides
 };
 return async (url:string)=>{
  const key=url.replace('/repos/'+repo,'');
  assert(Object.hasOwn(endpoints,key));return endpoints[key];
 };
}
test('Read page: current work and earlier acceptance are separate',async()=>{
 const v=await inspectRemote(choice,client());
 assert.equal(v.writeAuthorized,false);assert.equal(v.formalSyncAuthorized,false);
 assert.equal(v.oid,oid);assert.equal(v.jobs[0].state,'success');
 assert(v.rows.some((r:{id:string})=>r.id==='desktop-read-20261226'));
 assert(v.rows.some((r:{id:string,state:string})=>r.id==='r4-intake-20261226'&&r.state==='accepted'));
 assert.notEqual(v.accepted.candidate,v.oid);
});
test('Read page: account, repository, ref, missing blob and incomplete tree fail closed',async()=>{
 for(const alt of [{'/user':{id:9,login:'wrong'}},{'':{id:1,full_name:'other/name'}},
  {'/git/ref/heads/main':{ref:'refs/heads/old'}},{['/git/blobs/'+other]:{}},{['/git/trees/'+oid+'?recursive=1']:{truncated:true,tree:[]}}]){
   await assert.rejects(inspectRemote(choice,client(alt)));
 }
 assert.throws(()=>remoteChoice({...choice,repo:'http://example.invalid'}));
 assert.throws(()=>remoteChoice({kind:'local',path:'.'}));
 const v=await inspectRemote(choice,client({'/actions/runs?branch=main&per_page=20':{}}));
 assert.equal(v.jobs,null);
 let tips=0;
 await assert.rejects(inspectRemote(choice,async(url:string)=>url.includes('/git/ref/')&&++tips===2?{ref,object:{sha:other,type:'commit'}}:client()(url)),/changed/);
});
test('Read page: retries, old runs and independent product lines',async()=>{
 const list=jobsFor([run,{...run,status:'in_progress',run_attempt:2},{...run,id:22,head_sha:other},
   {...run,id:23,head_branch:'elsewhere'},{...run,id:24,repository:{full_name:'wrong/name'}}],repo,branch,oid);
 assert.deepEqual(list.map((r:{state:string,exact:boolean})=>[r.state,r.exact]),[['in_progress',true],['success',false]]);
 const selected='UI-demo';
 const v=await inspectRemote({...choice,branch:selected},client({
   ['/git/ref/heads/'+selected]:{ref:'refs/heads/'+selected,object:{sha:oid,type:'commit'}},
   ['/git/trees/'+oid+'?recursive=1']:{truncated:false,tree:[]}
 }));
 assert.equal(v.branch,selected);assert.deepEqual(v.rows,[]);assert.equal(v.accepted,null);
});
test('Read page: pins are opt-in, validate identity, preserve broken storage',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'read-pin-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const store=recents(dir),view=await inspectRemote(choice,client()) as Result;
 assert.deepEqual(await store.list(),[]);assert.deepEqual(fs.readdirSync(dir),[]);
 await store.add({choice,view});const [p]=await recents(dir).list();
 assert(same(p,view));assert(!same(p,{...view,repoId:555}));assert(!same(p,{...view,branch:'new'}));
 const file=path.join(dir,'desktop-read-v1.json');
 assert(!fs.readFileSync(file,'utf8').includes('candidate'));
 assert.deepEqual(await store.remove(p.id),[]);
 fs.writeFileSync(file,'broken');await assert.rejects(store.add({choice,view}));
 assert.equal(fs.readFileSync(file,'utf8'),'broken');
});
test('Read page: original mixed worktree and index unchanged, repeated event references do not move first registration',t=>{
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'read-tree-')));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const g=(...args:string[])=>execFileSync('git',['-c','user.name=sample','-c','user.email=sample@example.invalid',...args],{cwd:dir,windowsHide:true,encoding:'utf8'}).trim();
 assert(inspectLocal(dir).limited);
 g('init','-b','main');g('remote','add','origin','https://github.com/'+repo+'.git');
 const m=JSON.parse(journal.toString());
 fs.mkdirSync(path.join(dir,'project'));
 function save(count:number){
   fs.writeFileSync(path.join(dir,doc),JSON.stringify({...m,entries:m.entries.slice(0,count)},null,2));
   g('add',doc);g('commit','-qm',String(count));return g('rev-parse','HEAD');
 }
 const contract=save(175),submitted=save(176),accepted=save(177);save(182);
 fs.writeFileSync(path.join(dir,'test'),'1');g('add','test');fs.writeFileSync(path.join(dir,'test'),'2');
 fs.writeFileSync(path.join(dir,'extra'),'3');
 fs.writeFileSync(path.join(dir,'.git/hooks/pre-push'),'unchanged');
 const snapshot=()=>['.git/index','.git/config','.git/hooks/pre-push','.git/HEAD','.git/refs/heads/main','test','extra',doc].map(x=>fs.readFileSync(path.join(dir,x)));
 const before=snapshot(),v=inspectLocal(dir);
 assert.deepEqual(snapshot(),before);assert.equal(v.changes.staged,1);assert.equal(v.changes.modified,1);assert.equal(v.changes.untracked,1);
 assert.equal(v.accepted.contractAt,contract);assert.equal(v.accepted.submittedAt,submitted);assert.equal(v.accepted.acceptedAt,accepted);
 assert.equal(v.accepted.candidate,'034026be02a4e64948a8f4e5880680d2cd7f8e55');assert.equal(v.rows[0].state,'active');
 fs.mkdirSync(path.join(dir,'docs'));fs.copyFileSync(path.join(dir,doc),path.join(dir,'docs/PROJECT_MANAGEMENT.json'));
 g('add','docs');g('commit','-qm','conflict');assert.equal(inspectLocal(dir).management.kind,'ambiguous');
});

test('Read page: global CRLF checkout is clean but subsequent real edit is counted',t=>{
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'read-lines-')));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const home=path.join(dir,'home'),cwd=path.join(dir,'copy');
 fs.mkdirSync(home);fs.mkdirSync(cwd);
 const global=path.join(home,'.gitconfig');
 fs.writeFileSync(global,'[core]\n autocrlf = true\n');
 const env={...process.env,HOME:home,USERPROFILE:home};
 const g=(...args:string[])=>execFileSync('git',['-c','user.name=sample','-c','user.email=sample@example.invalid',...args],{cwd,env,windowsHide:true,encoding:'utf8'}).trim();
 g('init','-b','main');g('remote','add','origin','https://github.com/sample/copy.git');
 const text=path.join(cwd,'notes.txt');
 fs.writeFileSync(text,'one\r\ntwo\r\n');g('add','notes.txt');g('commit','-qm','initial');
 const code="import {inspectLocal} from '../core/continuity/desktop.mjs';console.log(JSON.stringify(inspectLocal(process.argv[1])))";
 const read=()=>JSON.parse(execFileSync(process.execPath,['--experimental-strip-types','--input-type=module','-e',code,cwd],{env,encoding:'utf8',windowsHide:true}));
 fs.writeFileSync(text,'one\r\ntwo\r\n');
 const first=read();assert.equal(first.lineEndings,'true');assert.equal(first.changes.modified,0);
 assert.equal(g('status','--porcelain'),'');
 fs.writeFileSync(text,'changed\r\ntwo\r\n');
 assert.equal(read().changes.modified,1);
 assert.equal(fs.readFileSync(global,'utf8'),'[core]\n autocrlf = true\n');
});

import {handover} from '../src/renderer/handover.ts';
test('Daily: a submitted build keeps its own attempt even when a later unrelated run wins',async()=>{
 const data=JSON.parse(journal.toString());
 const end=data.entries.findIndex((e:{id:string})=>e.id==='desktop-read-20261226-submit-eol');
 assert(end>0);
 const bytes=Buffer.from(JSON.stringify({...data,entries:data.entries.slice(0,end+1)}));
 const candidate=data.entries[end].command.version;
 const v=await inspectRemote(choice,client({
   ['/git/trees/'+oid+'?recursive=1']:{truncated:false,tree:[{type:'blob',path:doc,size:bytes.length,mode:'100644',sha:other}]},
   ['/git/blobs/'+other]:{sha:other,encoding:'base64',content:bytes.toString('base64')},
   '/actions/runs?branch=main&per_page=20':{workflow_runs:[run,{...run,id:19,head_sha:candidate},
     {...run,id:19,head_sha:candidate,run_attempt:2,conclusion:'failure'},{...run,id:20,head_sha:other}]}
 })) as Result;
 const m=handover(v,'');
 assert.deepEqual(m.candidates,[candidate]);
 assert(m.versions.join().includes(candidate)&&m.summary.includes(candidate)&&m.summary.includes(oid));
 assert(m.summary.includes('/19/attempts/2')&&m.summary.includes('失败')&&!m.summary.includes('/20/'));
 assert.equal(m.other[0].oid,other);
 assert(m.summary.includes('具体步骤及制品未核实'));
 assert(handover({...v,jobs:null},'').summary.includes('不可读取'));
 assert(handover({...v,jobs:[]},'').summary.includes('未见本分支'));
});
test('Daily: no journal is unknown, no silent truncation or cross-task details',async()=>{
 const v=await inspectRemote(choice,client({['/git/trees/'+oid+'?recursive=1']:{truncated:false,tree:[]}})) as Result;
 const unknown=handover(v,'','docs/contract.md').summary;
 assert(unknown.includes('工作数量未知')&&!unknown.includes('0 项')&&unknown.includes('/'+oid+'/docs/contract.md'));
 v.management.kind='alternate';
 v.rows=Array.from({length:5},(_,i)=>({id:'item'+i,title:'title'+i,state:'assigned',expected:'goal'+i,delivery:'',candidate:null,valid:null}));
 const all=handover(v,'').summary, one=handover(v,'item4').summary;
 assert(v.rows.every(w=>all.includes(w.expected)));
 assert(one.includes('goal4')&&!one.includes('goal0')&&one.includes('仅交接选中 1 项'));
 const clean={modified:0,untracked:0,staged:0,conflict:0};
 for(const comparison of ['ahead','behind','diverged','unknown']){
  const m=handover({...v,online:false,changes:clean,comparison,cachedOrigin:other},'');
  assert(m.risk&&m.summary.includes(m.risk)&&m.summary.includes(other)&&m.summary.includes('实时远端未核实'));
 }
});
test('Daily: fixed document object, identity, size, encoding and mode',async()=>{
 const {remoteDocument}=await import('../../core/continuity/'+'desktop.mjs');
 const data=Buffer.from('# test\n<img>\n## end\ncomplete');
 const item={mode:'100644',type:'blob',sha:other,size:data.length};
 const read=client({['/git/blobs/'+other]:{sha:other,encoding:'base64',content:data.toString('base64')}});
 assert.equal(await remoteDocument(choice,read,{repoId:19,item}),data.toString());
 for(const d of [{repoId:999,item},{repoId:19,item:{...item,size:524289}},{repoId:19,item:{...item,mode:'120000'}}])
   await assert.rejects(remoteDocument(choice,read,d));
 const binary=Buffer.alloc(data.length);
 await assert.rejects(remoteDocument(choice,client({['/git/blobs/'+other]:{sha:other,encoding:'base64',content:binary.toString('base64')}}),{repoId:19,item}));
});
test('Daily: historical blockers remain selectable without crowding the current handover',async()=>{
 const v=await inspectRemote(choice,client()) as Result;
 v.rows=[
  {id:'now',title:'Current work',state:'submitted',candidate:other,expected:'Check build',valid:null,delivery:'Stop here'},
  ...Array.from({length:13},(_,i)=>({id:'past'+i,title:'Old work '+i,state:'blocked',candidate:null,expected:'Review blocker',valid:null,delivery:''}))
 ];
 const current=handover(v,'');
 assert.equal(current.focus.length,1);assert.equal(current.held.length,13);
 assert(current.summary.includes('待验收')&&current.summary.includes('13 项受阻')&&!current.summary.includes('Old work'));
 const blocked=handover(v,'past12');
 assert(blocked.summary.includes('Old work 12')&&!blocked.summary.includes('Current work'));
 const byDoc=handover(v,'@doc','docs/STATUS.md');
 assert(!byDoc.summary.includes('Check build')&&byDoc.summary.includes('docs/STATUS.md'));
 const failed=handover(v,'@doc',undefined,'资料读取失败');
 assert(failed.summary.includes('读取失败')&&!failed.summary.includes('/blob/'));
});
