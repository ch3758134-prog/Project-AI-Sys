import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {recents,same,type Result} from '../src/main/read-model.ts';
import {tracking} from '../src/main/tracking.ts';
import {handover,resumeSelection} from '../src/renderer/handover.ts';

const {inspectRemote,inspectLocal,localDocument}=await import('../../core/continuity/'+'desktop.mjs');
const data=JSON.parse(fs.readFileSync('../project/PROJECT_MANAGEMENT.json','utf8'));
const repo=data.source.repo,oid='a'.repeat(40),entry='project/PROJECT_MANAGEMENT.json';
const current='docs/project-management/current/README.md',blueprint='docs/v1/product-design/Guide.md';
async function snapshot(length:number,changed=false,branch='main',files:string[]=[]):Promise<Result>{
  const j=structuredClone(data);
  j.entries=j.entries.slice(0,length);
  if(changed)j.entries.at(-1).command.note+=' changed';
  const contents=[...(length?[entry]:[]),...files].map(name=>Buffer.from(name===entry?JSON.stringify(j):'# '+name));
  const tree=[...(length?[entry]:[]),...files].map((name,i)=>({type:'blob',path:name,mode:name.endsWith('link.md')?'120000':'100644',
    size:contents[i].length,sha:(i+1).toString(16).padStart(40,'0')}));
  return inspectRemote({repo,branch,login:''},async(url:string)=>{
    if(url.endsWith(repo))return {id:3,full_name:repo};
    if(url.includes('/git/ref/'))return {ref:'refs/heads/'+branch,object:{type:'commit',sha:oid}};
    if(url.includes('/trees/'))return {truncated:false,tree};
    const k=tree.findIndex(x=>url.endsWith(x.sha));
    if(k>=0)return {sha:tree[k].sha,encoding:'base64',content:contents[k].toString('base64')};
    throw Error('offline');
  });
}
test('D5.1: a real D4 report and its tested version are distinct in display and handover',async()=>{
  const v=await snapshot(232),a=v.accepted!;
  assert.equal(a.reference,'8bfc97e3919d35d2a49684b3a90b5ccea7fe4003');
  assert.equal(a.tested,'e9ca9fdf28ebc22d032e819e50d429f84a75e9f5');
  assert.equal(a.testRun,52479410769);
  const m=handover(v,'');
  for(const token of [oid,a.reference!,a.tested!,'52479410769/attempts/1']){
    assert(m.summary.includes(token));assert(m.versions.join().includes(token));
  }
  assert.match(m.guidance,/暂无/);
});
test('D5.1: changed acceptance text, alternate source and unrelated head cannot establish tested code',async()=>{
  const v=await snapshot(232,true);
  assert.equal(v.accepted?.tested,null);
  assert.equal(v.accepted?.testRun,undefined);
  assert.match(handover(v,'').summary,/受测源码  未知/);
  assert.equal((await snapshot(232,false,'other')).accepted,null);
});
test('D5.1: historical snapshots keep the run appropriate to the actual review event',async()=>{
  for(const [n,run] of [[192,51964037831],[199,51975668250],[230,52454372087]]){
    const v=await snapshot(n);
    assert.equal(v.accepted?.testRun,run);
    assert.notEqual(v.accepted?.tested,oid);
  }
});
test('D5.1: selected branch resumes at its own guide and filters unsafe or unrelated deep paths',async()=>{
  const v=await snapshot(0,false,'product/ui',['AGENTS.md',current,blueprint,'docs/private/deep/other.md',
    'docs/../product-design/no.md','docs/v1/product-design/link.md','docs/v1/product-design/nested/test.md']);
  assert.equal(v.docs[0].name,current);assert.equal(v.docs[0].text,'# '+current);
  assert.equal(v.docs.length,3);assert(v.docs.some(d=>d.name===blueprint));
  const m=handover(v,'@doc',blueprint);
  assert(m.summary.includes('product/ui')&&m.summary.includes('/'+oid+'/'+blueprint));
  assert.equal(m.known,false);
});
test('D5.1: resolution priority and a retired focus never silently authorize a new task',async()=>{
  const v=await snapshot(232);
  const mark={key:'a'.repeat(64),focus:'work:desktop-d4-single-20261229',first:oid,revision:'',at:v.observedAt,oid,paused:false,note:'private-note',counts:'0/0/0/0'};
  const stuck={...v,mark};
  assert.equal(resumeSelection(stuck),'');assert.match(handover(stuck,'').guidance,/重新选择/);
  const paused={...stuck,mark:{...mark,paused:true}};
  assert.match(handover(paused,'').guidance,/停止/);
  const pending=handover({...paused,next:'reconcile'},'');
  assert.match(pending.guidance,/勿重发/);assert(!pending.summary.includes(mark.note));
  assert.match(handover({...v,comparison:'diverged'},'').guidance,/比较/);
  assert.match(handover({...v,sinceMark:null},'').guidance,/停点/);
});
test('D5.1: reopen a real local checkpoint, private draft, cache lead, branch change and replacement',async t=>{
  const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'read-daily-')));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:4}));
  const root=path.join(dir,'work'),profile=path.join(dir,'profile');
  fs.mkdirSync(root);fs.mkdirSync(profile);
  const git=(...args:string[])=>execFileSync('git',['-c','user.name=sample','-c','user.email=sample@example.invalid','-c','core.autocrlf=false',...args],
    {cwd:root,encoding:'utf8',windowsHide:true}).trim();
  git('init','-q','-b','product/ui');git('remote','add','origin','https://github.com/example/fixture.git');
  for(const name of [current,blueprint]){
    fs.mkdirSync(path.dirname(path.join(root,name)),{recursive:true});
    fs.writeFileSync(path.join(root,name),'# '+name);
  }
  git('add','docs');git('commit','-qm','start');git('update-ref','refs/remotes/origin/product/ui','HEAD');
  const first=inspectLocal(root),key=first.workspaceKey;
  const [pin]=await recents(profile).add({choice:{kind:'local',path:root},view:first});
  const mark=await tracking(profile).change(first,{key,action:'mark',revision:'',focus:'file:'+blueprint,note:'do-not-share'});
  assert(mark);
  fs.writeFileSync(path.join(root,'edit'),'local');git('add','edit');git('commit','-qm','daily');
  fs.writeFileSync(path.join(root,'draft'),'private');
  const saved=await tracking(profile).load(key);
  const again=inspectLocal(root,saved);again.mark=saved;
  assert.equal(again.sinceMark,1);assert.equal(again.ahead,1);assert.equal(again.changes.untracked,1);
  assert.equal(again.docs[0].name,blueprint);assert.equal(again.docs[0].text,'# '+blueprint);
  assert.equal(resumeSelection(again),'@doc');assert(same(pin,again));
  assert(!same(pin,{...again,workspaceKey:'b'.repeat(64)}));
  assert.throws(()=>localDocument(root,again.oid,'docs/v1/product-design/../../other.md'));
  const summary=handover(again,'@doc',blueprint).summary;
  assert(!summary.includes(root)&&!summary.includes(mark.note));assert(summary.includes('停点后新增 1'));
  git('switch','-qc','another');
  const other=inspectLocal(root,saved);
  assert(!same(pin,other));assert.equal(other.sinceMark,undefined);assert.equal(other.docs[0].name,current);
  assert.equal(fs.readFileSync(path.join(root,'draft'),'utf8'),'private');
});
test('D5.1: switching focus isolates prior preflight, including a retired selection',async()=>{
  const v=await snapshot(232);
  const task=(id:string)=>({id,title:'title-'+id,expected:'goal-'+id,state:'active',delivery:'',candidate:null,valid:null});
  v.rows=[task('one'),task('two')];
  v.online=false;v.plan={head:v.oid,base:oid,observedAt:'then',finishedAt:'earlier-observation',work:'one',
    source:'github',relation:'equal',remaining:0,checked:0,paths:[],issues:[],issueCount:0,scopeChecked:false,
    complete:true,writeAuthorized:false,formalSyncAuthorized:false};
  assert(handover(v,'one').summary.includes('earlier-observation'));
  assert(!handover(v,'two').summary.includes('earlier-observation'));
  const stale=handover(v,'retired');
  assert.equal(stale.rows.length,0);assert(!stale.summary.includes('goal-one'));assert.match(stale.guidance,/重新选择/);
});

test('D5.1: a local managed receipt takes priority without exposing account details or invoking authentication',async t=>{
  const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'checkpoint-receipt-')));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:4}));
  const root=path.join(dir,'work'),control=path.join(dir,'.project-ai-sys','d4');
  fs.mkdirSync(root);fs.mkdirSync(control,{recursive:true});
  const git=(...args:string[])=>execFileSync('git',args,{cwd:root,windowsHide:true,encoding:'utf8'});
  git('init','-qb','main');git('remote','add','origin','https://github.com/example/demo.git');
  git('-c','user.name=sample','-c','user.email=s@example.invalid','commit','--allow-empty','-qm','base');
  const key=inspectLocal(root).workspaceKey;
  const target={root,repo:'example/demo',ref:'refs/heads/main',account:{repoId:'12',login:'private-example'}};
  fs.writeFileSync(path.join(control,'approved.json'),JSON.stringify({schema:'pais/managed-targets/1',targets:[target]}));
  fs.writeFileSync(path.join(root,'.git/pais-d4.json'),JSON.stringify({key}));
  const {createHash}=await import('node:crypto');
  const ledger=path.join(control,createHash('sha256').update(JSON.stringify(['12',target.ref])).digest('hex')+'.json');
  const check=()=>JSON.parse(execFileSync(process.execPath,['--experimental-strip-types','--input-type=module','-e',
    "import {inspectLocal} from '../core/continuity/desktop.mjs';console.log(JSON.stringify(inspectLocal(process.argv[1])))",root],
    {env:{...process.env,HOME:dir,USERPROFILE:dir},windowsHide:true,encoding:'utf8'}));
  fs.writeFileSync(ledger,'{"pending":{"id":"private-receipt"}}');
  const v=check();assert.equal(v.next,'reconcile');assert.match(handover(v,'').guidance,/勿重发/);
  assert.doesNotMatch(JSON.stringify(v),/private-receipt|private-example/);
  assert.equal(fs.readFileSync(ledger,'utf8'),'{"pending":{"id":"private-receipt"}}');
  fs.writeFileSync(ledger,'broken');assert.equal(check().next,'check-transfer');
  assert.equal(fs.readFileSync(ledger,'utf8'),'broken');
});
