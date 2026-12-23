import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseProjectView, compareBasis, flattenTopics, outputComparisonUrl } from '../src/shared/project-view.ts';
import { Workspaces } from '../src/main/workspace.ts';
import { newItem } from '../src/shared/workspace.ts';
import type { ProjectView } from '../src/shared/project-view.ts';
const catalog = JSON.parse(await fs.readFile(new URL('../src/main/project-catalog.json', import.meta.url), 'utf8')) as ProjectView[];
const scope = (v: ProjectView) => ({ name:v.project, repo:v.repo, managementRef:v.managementRef });
function fixture() { return structuredClone(catalog[0]); }
async function store(t: {after(f:()=>Promise<void>):void}) { const dir = await fs.mkdtemp(path.join(os.tmpdir(),'pais-view-')); t.after(() => fs.rm(dir,{recursive:true,force:true})); return {dir,w:new Workspaces(dir)}; }

test('same schema accepts the actual firmware project and history research, no forced milestones or engineering', () => {
    for (const v of catalog) {
        const view = parseProjectView(v,scope(v));
        assert.ok(view.topics.length > 2);
        assert.equal(flattenTopics(view.topics).length,view.topics.length);
    }
    assert.equal(catalog[1].actions.every(x=>x.kind==='研究'),true);
});
test('reject mismatched repository and reference; local-only scope is exact by project name', () => {
    const v = fixture();
    assert.throws(()=>parseProjectView(v,{...scope(v),repo:'other/repo'}));
    assert.throws(()=>parseProjectView(v,{...scope(v),managementRef:'main'}));
    v.repo='';v.managementRef='';v.basis=[];
    assert.throws(()=>parseProjectView(v,{name:'other',repo:'',managementRef:''}));
    assert.ok(parseProjectView(v,scope(v)));
});
test('validate provenance, related topics, action references, hierarchy and URLs',()=>{
    let v=fixture();v.topics[0].evidence=['not-a-source'];assert.throws(()=>parseProjectView(v,scope(v)));
    v=fixture();v.sources[0].url='javascript:alert(1)';assert.throws(()=>parseProjectView(v,scope(v)));
    v=fixture();v.sources[0].url='https://user:password@example.com';assert.throws(()=>parseProjectView(v,scope(v)));
    v=fixture();v.topics[0].parent=v.topics[1].id;v.topics[1].parent=v.topics[0].id;assert.throws(()=>parseProjectView(v,scope(v)));
    v=fixture();v.actions[0].topic='not-a-topic';assert.throws(()=>parseProjectView(v,scope(v)));
    v=fixture();v.topics[0].related=['not-a-topic'];assert.throws(()=>parseProjectView(v,scope(v)));
    v=fixture();v.sources.push(v.sources[0]);assert.throws(()=>parseProjectView(v,scope(v)));
});
test('hierarchy and explicit related topics are independent',()=>{
    const v=fixture();v.topics[2].parent=v.topics[1].id;
    const parsed=parseProjectView(v,scope(v));const flat=flattenTopics(parsed.topics);
    assert.equal(flat.find(x=>x.topic.id===v.topics[2].id)?.depth,1);
    assert.ok(parsed.topics[2].related.length);
});
test('different observed versions and unobserved versions never mean verified',()=>{
    const v=fixture();const result=compareBasis(v,{management:v.basis[0].sha,firmware:'b'.repeat(40)});
    assert.deepEqual(result.changed,['firmware']);assert.deepEqual(result.unknown,['app','evidence/bs-fw']);
});
test('archive adds understanding without overwriting existing records and survives restart',async t=>{
    const {dir,w}=await store(t), v=fixture();await w.update('p','我的原有说明',false);
    const original=await w.put('p',{...newItem('knowledge'),title:'本地资料',body:'内容'});
    assert.deepEqual((await new Workspaces(dir).load('p')).items,original.items);
    const result=await w.installView('p',scope(v),v,'archive');
    assert.equal(result.description,original.description);assert.deepEqual(result.items,original.items);
    assert.deepEqual((await new Workspaces(dir).load('p')).projectView,result.projectView);
    assert.equal((await w.load('other')).projectView,undefined);
    assert.deepEqual(result.projectView?.value,JSON.parse(JSON.stringify(result.projectView?.value)));
});
test('older remote view never overwrites more recent view; local import is protected from auto sync',async t=>{
    const {w}=await store(t),v=fixture();await w.installView('p',scope(v),v,'archive');
    const old={...v,asOf:'2026-11-01T00:00:00Z',summary:'older'};assert.equal((await w.installView('p',scope(v),old,'remote')).projectView?.value.summary,v.summary);
    const newer={...v,asOf:'2026-12-08T00:00:00Z',summary:'new remote'};
    assert.equal((await w.installView('p',scope(v),newer,'remote')).projectView?.value.summary,'new remote');
    const local={...newer,asOf:'2026-12-09T00:00:00Z',summary:'my local'};await w.installView('p',scope(v),local,'local');
    const later={...v,asOf:'2026-12-10T00:00:00Z',summary:'later remote'};
    assert.equal((await w.installView('p',scope(v),later,'remote')).projectView?.value.summary,'my local');
    await assert.rejects(w.installView('p',scope(v),old,'local'));
});
test('local non-Git project can use existing local knowledge as evidence, no web link required',async t=>{
    const {w}=await store(t);const data=await w.put('p',{...newItem('knowledge'),title:'实验笔记',body:'实际观察'});
    const v=fixture();v.repo='';v.managementRef='';v.project='独立项目';v.basis=[];v.sources=[{id:'local',title:'实验笔记',itemId:data.items[0].id}];
    v.topics=[{...v.topics[0],related:[],evidence:['local']}];v.actions=[];v.changes=[];
    await assert.rejects(w.installView('p',scope(v),v,'remote'));
    await assert.rejects(w.installView('q',scope(v),v,'local'));
    assert.ok((await w.installView('p',scope(v),v,'local')).projectView);
    await assert.rejects(w.remove('p',data.items[0].id));
});

test('major outputs are optional and use explicit existing sources for any project type',()=>{
 for(const original of catalog){const v=structuredClone(original);assert.equal(parseProjectView(v,scope(v)).outputs,undefined);
  v.outputs=[{id:'main-output',title:'主要产出',description:'依据现有原件',sources:[v.sources[0].id]}];
  assert.deepEqual(parseProjectView(v,scope(v)).outputs,v.outputs);
  v.outputs[0].sources=['missing'];assert.throws(()=>parseProjectView(v,scope(v)));
  v.outputs[0].sources=[v.sources[0].id];v.outputs.push(v.outputs[0]);assert.throws(()=>parseProjectView(v,scope(v)));
 }
});

test('fixed output comparison resolves only two distinct pinned commits from the output sources',()=>{
 const v=fixture(),baseSha='1'.repeat(40),headSha='2'.repeat(40),baseSource='previous-fixed',headSource='current-fixed';
 v.sources.push({id:baseSource,title:'上一固定版本',url:`https://github.com/${v.repo}/commit/${baseSha}`},{id:headSource,title:'当前固定版本',url:`https://github.com/${v.repo}/commit/${headSha}`});
 v.outputs=[{id:'candidate',title:'候选',description:'固定版本',sources:[baseSource,headSource],comparison:{baseSource,headSource}}];
 const parsed=parseProjectView(v,scope(v));
 assert.deepEqual(parsed.outputs?.[0].comparison,{baseSource,headSource});
 assert.equal(outputComparisonUrl(parsed,parsed.outputs![0]),`https://github.com/${v.repo}/compare/${baseSha}...${headSha}`);
 v.sources.find(s=>s.id===headSource)!.url=`https://github.com/${v.repo}/blob/${headSha}/docs/README.md`;
 const fixedFile=parseProjectView(v,scope(v));
 assert.equal(outputComparisonUrl(fixedFile,fixedFile.outputs![0]),`https://github.com/${v.repo}/compare/${baseSha}...${headSha}`);
});

test('fixed output comparison rejects floating, cross-repository, identical or unlinked commit refs',()=>{
 const make=()=>{const v=fixture(),baseSha='1'.repeat(40),headSha='2'.repeat(40),baseSource='previous-fixed',headSource='current-fixed';
  v.sources.push({id:baseSource,title:'上一固定版本',url:`https://github.com/${v.repo}/commit/${baseSha}`},{id:headSource,title:'当前固定版本',url:`https://github.com/${v.repo}/commit/${headSha}`});
  v.outputs=[{id:'candidate',title:'候选',description:'固定版本',sources:[baseSource,headSource],comparison:{baseSource,headSource}}];return {v,baseSha,headSha,baseSource,headSource};};
 let x=make();x.v.sources.find(s=>s.id===x.headSource)!.url=`https://github.com/${x.v.repo}/tree/main`;assert.throws(()=>parseProjectView(x.v,scope(x.v)));
 x=make();x.v.sources.find(s=>s.id===x.headSource)!.url=`https://github.com/other/project/commit/${x.headSha}`;assert.throws(()=>parseProjectView(x.v,scope(x.v)));
 x=make();x.v.sources.find(s=>s.id===x.headSource)!.url=`https://github.com/${x.v.repo}/commit/${x.baseSha}`;assert.throws(()=>parseProjectView(x.v,scope(x.v)));
 x=make();x.v.outputs![0].sources=[x.headSource];assert.throws(()=>parseProjectView(x.v,scope(x.v)));
});

test('basis identities distinguish repositories with identical branch names',()=>{
 const v=fixture();v.basis.push({repo:'owner/other',ref:v.managementRef,sha:'a'.repeat(40)});
 const result=parseProjectView(v,scope(v));assert.equal(result.basis.at(-1)?.repo,'owner/other');
 const observations={[v.managementRef]:v.basis[0].sha};
 assert.ok(compareBasis(result,observations).unknown.includes('owner/other@'+v.managementRef));
 assert.ok(compareBasis(result,{...observations,['owner/other@'+v.managementRef]:'b'.repeat(40)}).changed.includes('owner/other@'+v.managementRef));
 v.basis.push({repo:'OWNER/OTHER',ref:v.managementRef,sha:'b'.repeat(40)});assert.throws(()=>parseProjectView(v,scope(v)));
});

test('standalone preflight uses the actual self projection schema and names an overlong topic state',async t=>{
 const script=fileURLToPath(new URL('../scripts/verify-candidate.mjs',import.meta.url));
 const projection=new URL('../../project/PROJECT_VIEW.json',import.meta.url);
 const run=(...args:string[])=>spawnSync(process.execPath,['--experimental-strip-types',script,'--project-view',...args],{encoding:'utf8',windowsHide:true});
 const current=run();assert.equal(current.status,0,current.stderr);assert.match(current.stdout,/Git evidence, authorization and actual runtime remain unverified/);
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-view-preflight-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const file=path.join(dir,'proposed.json'),v=JSON.parse(await fs.readFile(projection,'utf8')) as ProjectView;
 const topic=v.topics.find(x=>x.id==='knowledge');assert.ok(topic);
 topic.state='知'.repeat(100);await fs.writeFile(file,JSON.stringify(v));assert.equal(run(file).status,0);
 const duplicate=JSON.stringify(v).replace('"repo":','"\\u0072epo":"wrong/repo","repo":');
 assert.equal(JSON.parse(duplicate).repo,v.repo);await fs.writeFile(file,duplicate);
 const ambiguous=run(file);assert.equal(ambiguous.status,1);assert.match(ambiguous.stderr,/名称重复/);
 topic.state+='识';await fs.writeFile(file,JSON.stringify(v));const rejected=run(file);
 assert.equal(rejected.status,1);assert.match(rejected.stderr,/topics\.knowledge\.state/);
 assert.equal(JSON.parse(await fs.readFile(file,'utf8')).topics.find((x:{id:string})=>x.id==='knowledge').state.length,101);
});
