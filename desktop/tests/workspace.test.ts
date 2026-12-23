import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Workspaces } from '../src/main/workspace.ts';
import { Projects } from '../src/main/projects.ts';
import { newItem } from '../src/shared/workspace.ts';
import {parseJournal,replay,workValid} from '../src/shared/management.ts';
import {outputComparisonUrl,parseProjectView} from '../src/shared/project-view.ts';
import {parseStructure} from '../src/shared/project-structure.ts';
import {projectPicture,pictureContext,portablePictureContext} from '../src/shared/project-picture.ts';
import {recoveryText} from '../src/shared/recovery-text.ts';
import {dependencyFrontier,unresolvedDependencyRoots} from '../src/shared/continuity.ts';
import {observeText,emptyObserved,searchObserved} from '../src/shared/observed-text.ts';
import {researchContext,researchReferences,researchDraft,researchFeedbackText,findEntries} from '../src/shared/knowledge-search.ts';
import {recordEntries} from '../src/shared/search-records.ts';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import type {Project} from '../src/shared/types.ts';
import type { RemoteSnapshot } from '../src/shared/types.ts';
import {projectGitObject} from '../src/shared/asset-format.ts';
import {checkSharedKnowledgeAt} from '../src/main/local-git-asset.ts';
async function fixture(t: { after(f: () => Promise<void>): void }) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pais-workspace-'));
    t.after(() => fs.rm(dir, { recursive: true, force: true }));
    return { dir, store: new Workspaces(dir) };
}
test('local project without a repository persists and can associate a plain directory', async t => {
    const { dir } = await fixture(t);
    const p = new Projects(dir); await p.load();
    const list = await p.add('本地项目', '', '', ''); const id = list.at(-1)!.id;
    const root = path.join(dir, 'plain'); await fs.mkdir(root);
    await p.associate(id, '原理图资料', root, '', '');
    const reload = new Projects(dir); await reload.load();
    assert.equal(reload.project(id).repo, ''); assert.equal(reload.project(id).engines.length, 1);
});
test('real project plan, work and decision persist and remain isolated', async t => {
    const { dir, store } = await fixture(t);
    await store.update('a', '项目目标', false);
    let w = await store.put('a', { ...newItem('milestone'), title: 'V1', body: '目标与验收', status: '进行中' });
    const milestoneId = w.items[0].id;
    w = await store.put('a', { ...newItem('area'), title: '固件' }); const areaId = w.items[1].id;
    w = await store.put('a', { ...newItem('work'), title: 'CAN 驱动', milestoneId, areaId, next: '构建' });
    await store.put('a', { ...newItem('decision'), title: '驱动接口', links: [w.items[2].id] });
    const persisted = await new Workspaces(dir).load('a'); assert.equal(persisted.items.length, 4); assert.equal(persisted.description, '项目目标');
    assert.equal((await store.load('b')).items.length, 0);
    await assert.rejects(store.put('b', { ...newItem('work'), title: '不允许跨项目关联', areaId }));
});
test('delivery cannot inherit a PASS from a different tested version', async t => {
    const { store } = await fixture(t);
    await assert.rejects(store.put('a', { ...newItem('validation'), title: '构建', status: '通过' }));
    const w = await store.put('a', { ...newItem('validation'), title: '构建', body: '实际日志', status: '通过', version: 'test-sha' });
    await assert.rejects(store.put('a', { ...newItem('delivery'), title: '交付', version: 'different-sha', status: '已确认', links: [w.items[0].id] }));
    assert.equal((await store.put('a', { ...newItem('delivery'), title: '交付', version: 'test-sha', status: '已确认', links: [w.items[0].id] })).items.length, 2);
});
test('remote import is idempotent, read-only and preserves local notes', async t => {
    const { store } = await fixture(t);
    const snapshot: RemoteSnapshot = { at: '2026-12-06T00:00:00Z', managementSha: 'a'.repeat(40), index: '# 索引', status: '状态原文', issues: [{ number: 3, title: '真实任务', body: '原文', state: 'open' }], engines: [], receipts: [], errors: [] };
    const first = await store.importSnapshot('a', 'owner/repo', snapshot);
    const work = first.items.find(x => x.kind === 'work')!;
    await store.put('a', { ...newItem('knowledge'), title: '我的意见', links: [work.id] });
    const second = await store.importSnapshot('a', 'owner/repo', { ...snapshot, issues: [{ ...snapshot.issues[0], body: '更新原文' }] });
    assert.equal(second.items.length, 4); assert.equal(second.items.find(x => x.id === work.id)?.body, '更新原文');
    await assert.rejects(store.put('a', { ...work, body: '不能覆盖原文' }));
    assert.equal(second.items.find(x => x.title === '我的意见')?.links[0], work.id);
});
test('corrupt persistence is not silently reset', async t => {
    const { dir, store } = await fixture(t);
    await fs.writeFile(path.join(dir, 'a.workspace.json'), '{broken');
    await assert.rejects(store.update('a', 'new', false));
    assert.equal(await fs.readFile(path.join(dir, 'a.workspace.json'), 'utf8'), '{broken');
    await assert.rejects(store.load('../outside'));
});
test('generic import does not derive milestones from project-specific document conventions', async t => {
    const { store } = await fixture(t);
    const snapshot: RemoteSnapshot = { at: '2026-12-06T00:00:00Z', managementSha: 'a'.repeat(40), index: '[系统](SYSTEM.md)', status: '当前目标 V1', issues: [], engines: [], receipts: [], errors: [], documents: [{ path: 'docs/SYSTEM.md', title: 'SYSTEM.md', text: '# 系统认知\n## 产品与目标\n实际项目目标\n\n## 已确定的版本目标\n| 版本 | 目标 |\n|---|---|\n| V1 基础功能 | 真实验证 |\n| V2 产品交付 | LCD |\n\n## 其他\n其他内容' }] };
    const w = await store.importSnapshot('a', 'owner/repo', snapshot);
    assert.equal(w.description, '');
    assert.equal(w.items.filter(x => x.kind === 'milestone').length, 0);
    assert.ok(w.items.find(x => x.title === 'SYSTEM.md')?.source?.endsWith('/docs/SYSTEM.md'));
});
test('changing verified evidence cannot silently preserve delivery acceptance', async t => {
    const { store } = await fixture(t);
    const w = await store.put('a', { ...newItem('validation'), title: '构建', body: '实际日志', status: '通过', version: 'v1' });
    const testRecord = w.items[0];
    await store.put('a', { ...newItem('delivery'), title: '交付', version: 'v1', status: '已确认', links: [testRecord.id] });
    await assert.rejects(store.put('a', { ...testRecord, status: '失败' }));
    await assert.rejects(store.remove('a', testRecord.id));
    assert.equal((await store.load('a')).items[0].status, '通过');
});
test('attachment points to the original selected file and is retained after note edits', async t => {
    const { store, dir } = await fixture(t);
    const file = path.join(dir, 'manual.txt'); await fs.writeFile(file, '原始资料');
    let w = await store.importAttachment('a', '手册', '原始资料', file);
    const item = w.items[0]; w = await store.put('a', { ...item, body: '补充阅读说明' });
    assert.equal(w.items[0].attachment, file);
    await store.remove('a', item.id);
    assert.equal(await fs.readFile(file, 'utf8'), '原始资料');
});

test('local content tree and task management persist through a fresh store', async t => {
    const {store,dir}=await fixture(t);
    let w=await store.put('a',{...newItem('area'),title:'研究主题'});
    const root=w.items[0];
    w=await store.put('a',{...newItem('area'),title:'专题',areaId:root.id});
    const child=w.items[1];
    await assert.rejects(store.put('a',{...root,areaId:child.id}));
    w=await store.put('a',{...newItem('work'),title:'调查证据',areaId:child.id,assignee:'本人',priority:'重点',criteria:'原文核对'});
    const task=w.items[2];
    await assert.rejects(store.put('a',{...task,status:'等待'}));
    await assert.rejects(store.put('a',{...task,status:'已完成'}));
    await store.put('a',{...task,status:'等待',next:'等原文'});
    w=await store.put('a',{...task,status:'已完成',review:'核对完成'});
    const after=(await new Workspaces(dir).load('a')).items.find(i=>i.id===task.id)!;
    assert.equal(after.status,'已完成');assert.equal(after.areaId,child.id);assert.equal(after.assignee,'本人');
    assert.deepEqual(after.history?.map(h=>h.status),['待开展','等待','已完成']);
});
test('remote closing is an observed fact and does not change record identity',async t=>{
    const {store}=await fixture(t);
    const snapshot:RemoteSnapshot={at:'2026-12-06T00:00:00Z',managementSha:'a'.repeat(40),index:'',status:'',issues:[{number:3,title:'远端工作',body:'原文',state:'open'}],engines:[],receipts:[],errors:[]};
    const first=await store.importSnapshot('a','owner/repo',snapshot);
    const next=await store.importSnapshot('a','owner/repo',{...snapshot,issues:[{...snapshot.issues[0],state:'closed'}]});
    assert.equal(next.items[0].id,first.items[0].id);assert.equal(next.items[0].remoteState,'closed');assert.equal(next.items[0].status,'远端记录');
});

test('explicitly published work keeps its identity and local edits on issue reconciliation',async t=>{
    const {store}=await fixture(t);
    let w=await store.put('a',{...newItem('work'),title:'本地要求',body:'本地内容',publicationRequested:true});
    const id=w.items[0].id;
    const snapshot:RemoteSnapshot={at:'2026-12-07T00:00:00Z',managementSha:'a'.repeat(40),index:'',status:'',issues:[{number:5,title:'远端要求',body:'更新\n<!-- pais-work:'+id+' -->',state:'open'}],engines:[],receipts:[],errors:[]};
    w=await store.importSnapshot('a','owner/repo',snapshot);
    assert.equal(w.items.length,1);assert.equal(w.items[0].id,id);assert.equal(w.items[0].body,'本地内容');assert.equal(w.items[0].sharedIssue?.number,5);
    await store.put('a',{...w.items[0],body:'本地继续编辑'});
    w=await store.importSnapshot('a','owner/repo',{...snapshot,issues:[{...snapshot.issues[0],body:'远端变化',state:'closed'}]});
    assert.equal(w.items.length,1);assert.equal(w.items[0].body,'本地继续编辑');assert.equal(w.items[0].sharedIssue?.state,'closed');
});

test('batch original selection persists the chosen scope once and rejects invalid batches atomically',async t=>{
 const {store,dir}=await fixture(t);
 const initial=await store.put('a',{...newItem('area'),title:'资料目录'});
 const area=initial.items[0].id;
 const a=path.join(dir,'a.txt'),b=path.join(dir,'b.txt');
 await fs.writeFile(a,'a');await fs.writeFile(b,'b');
 const files=[{title:'a.txt',body:'a',attachment:a},{title:'b.txt',body:'b',attachment:b}];
 const first=await store.importAttachments('a',files,area);
 assert.equal(first.items.length,3);assert.ok(first.items.slice(1).every(i=>i.areaId===area));
 const again=await store.importAttachments('a',files,area);
 assert.deepEqual(again.items,first.items);
 await assert.rejects(store.importAttachments('a',[{title:'valid',body:'',attachment:path.join(dir,'new.txt')},{title:'',body:'',attachment:path.join(dir,'bad.txt')}],area));
 assert.deepEqual((await store.load('a')).items,first.items);
 assert.equal(await fs.readFile(a,'utf8'),'a');
});
test('editing engineering settings preserves registered identity and directory',async t=>{
 const {dir}=await fixture(t);const p=new Projects(dir);await p.load();
 const id=(await p.add('本地项目','','','')).at(-1)!.id;
 const root=path.join(dir,'project');await fs.mkdir(root);
 const registered=(await p.associate(id,'原名称',root,'','')).find(x=>x.id===id)!.engines[0];
 await fs.writeFile(path.join(root,'Host.sln'),'solution');
 const updated=(await p.updateEngineering(id,registered.id,'新名称','','Host.sln')).find(x=>x.id===id)!.engines[0];
 assert.equal(updated.id,registered.id);assert.equal(updated.root,registered.root);assert.equal(updated.entry,'Host.sln');
});

test('research note accumulates distinct excerpts without creating a work, and preserves source revision',async t=>{
 const {store,dir}=await fixture(t);
 const first=await store.put('a',{...newItem('knowledge'),title:'原始研究资料',body:'第一条事实\n第二条事实'});
 const original=first.items[0];
 const a={route:'item:'+original.id,revision:original.updated,location:'document.md : 1',quote:'第一条事实',title:original.title};
 const b={...a,location:'document.md : 2',quote:'第二条事实'};
 const initial=await store.put('a',{...newItem('knowledge'),title:'研究笔记',body:'个人判断',references:[a]});
 const note=initial.items[1];
 await store.put('a',{...note,references:[a,b]});
 await store.put('a',{...original,body:'更新后的原文'});
 const reopened=await new Workspaces(dir).load('a');
 assert.equal(reopened.items.length,2);
 assert.ok(reopened.items.every(i=>i.kind==='knowledge'));
 assert.deepEqual(reopened.items.find(i=>i.id===note.id)?.references,[a,b]);
 assert.equal((await store.readRecordRevision('a',original.id,original.updated)).body,original.body);
 assert.deepEqual((await store.readRecordRevision('a',note.id,note.updated)).references,[a]);
 await assert.rejects(store.remove('a',original.id));
 await assert.rejects(store.put('a',{...note,references:[{...a,route:'item:'+note.id}]}));
 await assert.rejects(store.put('b',{...newItem('knowledge'),title:'跨项目引用',references:[a]}));
});

test('a real structured remote snapshot imports view, original index and structure together; local notes survive',async t=>{
 const {store}=await fixture(t),repo='owner/repo',ref='main',sha='a'.repeat(40),at='2026-12-16T05:00:00Z';
 const view={schema:'project-ai-sys/project-view/1' as const,project:'自身项目',repo,managementRef:ref,asOf:at,goal:'真实研发',summary:'实际认识',basis:[{ref,sha}],sources:[{id:'doc',title:'实际原件',url:'https://github.com/'+repo+'/blob/'+sha+'/project/INDEX.md'}],topics:[{id:'research',title:'研究',related:[],goal:'研究',understanding:'已获得认识',state:'进行中',gap:'尚需验证',evidence:['doc']}],actions:[],changes:[],outputs:[{id:'draft',title:'真实成果',description:'原件',sources:['doc']}]};
 const snapshot:RemoteSnapshot={at,managementSha:sha,index:'# 原索引',status:'当前状态',issues:[],engines:[],receipts:[],errors:[],projectView:view,structure:{schema:'project-ai-sys/structure/1',repo,managementRef:ref,nodes:[{id:'research',title:'研究',issues:[],documents:['project/INDEX.md']}]}};
 await store.put('a',{...newItem('knowledge'),title:'本机笔记'});
 const imported=await store.importSnapshot('a',repo,snapshot,'project/INDEX.md',ref);
 assert.equal(imported.projectView?.value.summary,'实际认识');assert.equal(imported.structure?.value.nodes[0].id,'research');assert.ok(imported.items.some(i=>i.title==='本机笔记'));assert.ok(imported.items.some(i=>i.sourceKey===repo+':index'));
 const reopened=await store.load('a');assert.equal(reopened.projectView?.value.outputs?.[0].title,'真实成果');
 const old=JSON.stringify(reopened);await assert.rejects(store.importSnapshot('a',repo,{...snapshot,projectView:{...view,repo:'other/repo'}},'project/INDEX.md',ref));assert.equal(JSON.stringify(await store.load('a')),old);
 await store.installView('a',{name:'自身项目',repo,managementRef:ref},{...view,summary:'保留本地认识'},'local');
 assert.equal((await store.importSnapshot('a',repo,snapshot,'project/INDEX.md',ref)).projectView?.value.summary,'保留本地认识');
});


// The system's actual tracked knowledge is a regression input, not a fabricated example.
test('checked-out self project refreshes stale understanding while preserving notes and focused work',async t=>{
 const {store}=await fixture(t);
 const root=new URL('../../',import.meta.url),read=(name:string)=>fs.readFile(new URL(name,root),'utf8');
 const [journalText,viewText,structureText,index,status]=await Promise.all(['project/PROJECT_MANAGEMENT.json','project/PROJECT_VIEW.json','project/PROJECT_STRUCTURE.json','project/INDEX.md','project/STATUS.md'].map(read));
 // Current human-facing understanding must carry the same latest verified Windows result as the status index.
 const latestMatch=status.match(/最新完整成功：[^\n]*?\[CI (\d+)\]\(https:\/\/github\.com\/ch3758134-prog\/Project-AI-Sys\/actions\/runs\/(\d+)\)/);
 assert.ok(latestMatch,'Missing a distinct, verified latest full Windows CI identity');
 assert.equal(latestMatch[1],latestMatch[2],'Latest full CI label and actual run differ');
 const latestCI='https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/'+latestMatch[1];
 const viewForStatus=JSON.parse(viewText) as {basis:{sha:string}[];sources:{id:string;url?:string}[];topics:{id:string;evidence:string[]}[];outputs?:{id:string;sources:string[];comparison?:{baseSource:string;headSource:string}}[]};
 const latestSource=(id:string|undefined)=>viewForStatus.sources.find(x=>x.id===id)?.url;
 // Both current consumers lead with full runtime evidence, followed by the exact source commit it validated.
 assert.equal(latestSource(viewForStatus.topics.find(x=>x.id==='validation')?.evidence[0]),latestCI,'Validation first-read evidence differs from latest verified full Windows CI');
 const desktopCandidate=(viewForStatus.outputs||[]).find(x=>x.id==='desktop-candidate');
 assert.equal(latestSource(desktopCandidate?.sources[0]),latestCI,'Desktop candidate first-read evidence differs from latest verified full Windows CI');
 assert.equal(latestSource(desktopCandidate?.sources[1]),'https://github.com/ch3758134-prog/Project-AI-Sys/commit/'+viewForStatus.basis[0]?.sha,'Desktop candidate source does not point at the exact commit beside its runtime evidence');
  assert.ok(desktopCandidate?.comparison,'Desktop candidate does not identify the previous fixed candidate it compares against');
  assert.equal(latestSource(desktopCandidate.comparison.baseSource),'https://github.com/ch3758134-prog/Project-AI-Sys/commit/21bf89d62aa204289c3ed2415696f9c90a4c901a');
  assert.equal(latestSource(desktopCandidate.comparison.headSource),'https://github.com/ch3758134-prog/Project-AI-Sys/commit/'+viewForStatus.basis[0]?.sha);
 const journal=parseJournal(JSON.parse(journalText)),source=journal.source!;
 assert.ok(source&&source.ref==='main');
 const project:Project={id:'self',name:journal.name,repo:source.repo,managementRef:source.ref,index:'project/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
 const scope={name:project.name,repo:project.repo,managementRef:project.managementRef};
 const view=parseProjectView(JSON.parse(viewText),scope),structure=parseStructure(JSON.parse(structureText),source.repo,source.ref);
 assert.equal(outputComparisonUrl(view,view.outputs!.find(x=>x.id==='desktop-candidate')!),`https://github.com/ch3758134-prog/Project-AI-Sys/compare/21bf89d62aa204289c3ed2415696f9c90a4c901a...${view.basis.find(x=>x.ref===source.ref)!.sha}`);
  await store.installView('self',scope,{...view,asOf:'2026-12-21T23:57:26Z',summary:'旧profile缓存的认识'},'remote');
 const head=execFileSync('git',['rev-parse','HEAD'],{cwd:fileURLToPath(root),encoding:'utf8'}).trim();
 assert.match(head,/^[a-f0-9]{40}$/);
 const at=new Date().toISOString(),snapshot:RemoteSnapshot={at,managementSha:head,index,status,issues:[],engines:[],receipts:[],errors:[],projectView:view,structure};
 const state=replay(journal),before=JSON.stringify(state);
 await store.put('self',{...newItem('knowledge'),title:'隔离研究记录',body:'本机独立资料'});
 const imported=await store.importSnapshot('self',source.repo,snapshot,project.index,source.ref);
  assert.equal(imported.projectView?.origin,'remote');
  assert.equal(imported.projectView?.value.summary,view.summary);
  assert.equal(imported.projectView?.value.basis[0].sha,view.basis[0].sha);
 // A real professional output selected through research search must deliver the exact registered source URL to the next AI, without claiming the original was read.
 const professional=view.outputs?.find(o=>o.id==='embedded-engineering-evidence');
 assert.ok(professional);
 const firstProfessional=view.sources.find(s=>s.id===professional.sources[0]);
 assert.ok(firstProfessional?.url);
 const professionalHit=findEntries(recordEntries(imported,state,source.repo,project.index),firstProfessional.title).hits.find(h=>h.route==='output:'+professional.id&&h.registeredUrl===firstProfessional.url);
 assert.ok(professionalHit,'Registered professional original title loses its actual URL');
 const professionalPacket=researchContext(project.name,'复用现有专业研究',[professionalHit]);
 assert.ok(professionalPacket.includes(firstProfessional.url));
 assert.match(professionalPacket,/仅调查线索，未验证正文或访问权限/);
 assert.deepEqual(researchReferences([professionalHit]),[]);
 // Domain evidence is often the only registration of a real source. It must be
 // discoverable via the actual research consumer, without inventing a quotation.
 const entries=recordEntries(imported,state,source.repo,project.index);
 const otherSourceIds=new Set([...(view.outputs||[]).flatMap(o=>o.sources),...view.actions.flatMap(a=>a.evidence)]);
 const domain=view.topics.find(t=>t.evidence.some(id=>!otherSourceIds.has(id)&&view.sources.some(s=>s.id===id&&s.url)));
 assert.ok(domain,'Expected real domain-only evidence');
 const domainSource=view.sources.find(s=>domain.evidence.includes(s.id)&&!otherSourceIds.has(s.id)&&s.url);
 assert.ok(domainSource?.url);
 for(const query of [domainSource.title,domainSource.url]){
  const hit:ReturnType<typeof findEntries>['hits'][number]|undefined=findEntries(entries,query).hits.find(h=>h.route==='topic:'+domain.id&&h.registeredUrl===domainSource.url);
  assert.ok(hit,'Domain-only registered evidence is lost: '+query);
  assert.ok(researchContext(project.name,'复核领域判断',[hit]).includes(domainSource.url));
  assert.deepEqual(researchReferences([hit]),[]);
 }
 const domainKnowledge=view.topics.find(t=>t.id==='knowledge');assert.ok(domainKnowledge);
 assert.ok(domainKnowledge.evidence.includes(firstProfessional.id));
 const domainProfessional=findEntries(entries,firstProfessional.title).hits.find(h=>h.route==='topic:'+domainKnowledge.id&&h.registeredUrl===firstProfessional.url);
 assert.ok(domainProfessional,'Domain loses its own professional source');
 assert.deepEqual(researchReferences([domainProfessional]),[]);
 const picture=projectPicture(project,imported,state,snapshot),general=pictureContext(picture,'',true,undefined,true);
 assert.equal(picture.view?.value.goal,view.goal);
 assert.ok(view.topics.length>0&&state.works.length>0&&(view.outputs||[]).length>0);
 assert.ok(picture.domains.some(d=>d.works.length>0));
 assert.match(general,/认识中的项目目标/);assert.match(general,/主要产出/);assert.match(general,/隔离研究记录/);
 const work=picture.domains.flatMap(d=>d.works).find(w=>w.requirements.trim())!;
 const recoveryOptions={project:project.name,entry:'https://github.com/'+source.repo+'/blob/'+source.ref+'/project/PROJECT_MANAGEMENT.json',knowledgeEntry:'https://github.com/'+source.repo+'/blob/'+source.ref+'/'+project.index,observedSha:head,role:'项目接续',manager:true,observation:'available' as const,compact:true};
 const context=recoveryText(state,{...recoveryOptions,workId:work.id});
 // Real project acceptance chains, not a hand-authored synthetic dependency graph.
 // Independently walk the actual predecessor records, then compare the production index and handoff.
 const actualRoots=(id:string):string[]=>{
  const w=state.works.find(row=>row.id===id);assert.ok(w,'Missing actual work '+id);
  if(workValid(state,w))return [];
  const unresolved=w.dependsOn.filter(key=>{const dep=state.works.find(row=>row.id===key);assert.ok(dep,'Missing actual predecessor '+key);return !workValid(state,dep);});
  return w.state==='cancelled'||!unresolved.length?[id]:[...new Set(unresolved.flatMap(actualRoots))];
 };
 const frontier=dependencyFrontier(state,workValid);
 let inspected=0,indirectRoots=0;
 for(const target of state.works.filter(w=>w.dependsOn.length&&w.state!=='cancelled'&&!workValid(state,w))){
  const expected=[...new Set(target.dependsOn.flatMap(actualRoots))].sort();
  const found=unresolvedDependencyRoots(state,target,workValid).map(w=>w.id).sort();
  assert.deepEqual(found,expected,target.id);
  assert.deepEqual(frontier.filter(row=>row.downstream.some(w=>w.id===target.id)).map(row=>row.work.id).sort(),expected,target.id);
  const packet=recoveryText(state,{...recoveryOptions,workId:target.id});
  assert.ok(packet.includes(target.requirements));assert.ok(packet.includes(target.completion));
  const indirect=expected.filter(id=>!target.dependsOn.includes(id));indirectRoots+=indirect.length;
  for(const id of indirect.slice(0,20))assert.ok(packet.includes(id+' · '),'Missing actual root '+id+' in '+target.id);
  inspected++;
 }
 console.log('PAIS_SELF_DEPENDENCY_EVIDENCE '+JSON.stringify({head,inspected,indirectRoots,frontier:frontier.map(row=>({id:row.work.id,affected:row.downstream.length}))}));

 const allFull=recoveryText(state,{...recoveryOptions,compact:false})+'\n'+pictureContext(picture,'',true);
 const allBrief=recoveryText(state,recoveryOptions)+'\n'+general;
 const specific=context+'\n'+pictureContext(picture,'',true,work.id,true);
 assert.ok(allBrief.length<allFull.length);assert.ok(context.includes(work.requirements));assert.ok(context.includes(work.completion));
 // Real self-project decisions contain scope and counterevidence in the proposal, not only in the resolution.
 for(const d of state.decisions.filter(d=>d.state!=='pending').sort((a,b)=>(b.resolutionEvent?.order??0)-(a.resolutionEvent?.order??0)).slice(0,10)){
  const excerpt=d.note.slice(0,1500);
  assert.ok(allBrief.includes(excerpt),'Missing original decision basis '+d.id);
  assert.ok(context.includes(excerpt),'Missing original decision basis in focused work '+d.id);
 }
 // Verify the actual current first-read evidence, not only a sample source label.
 const selected=new Set([...view.topics.flatMap(d=>d.evidence.slice(0,2)),...(view.outputs||[]).flatMap(o=>o.sources.slice(0,2))]);
 const git=(...args:string[])=>execFileSync('git',args,{cwd:fileURLToPath(root),encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 const shallow=git('rev-parse','--is-shallow-repository')==='true';
 // First-read ordering is not an exemption for the rest of the CURRENT evidence set.
 // Historical unused source IDs remain available without being misrepresented as active.
 const activeIds=new Set([...view.topics.flatMap(t=>t.evidence),...(view.outputs||[]).flatMap(o=>o.sources),...view.actions.flatMap(a=>a.evidence),...view.changes.flatMap(c=>c.evidence)]);
 // Report all invalid active references and their actual consumers before the
 // independent object checks can stop at the first missing Git object.
 const preflight=shallow?undefined:await checkSharedKnowledgeAt(fileURLToPath(root),view,head);
 if(preflight)assert.deepEqual(preflight.failures,[],'Current own originals must belong to the checked-out shared history');
 let ownFixedChecked=0,activeExternal=0,activeHistoryUnavailable=0;
 for(const id of activeIds){
  const row=view.sources.find(s=>s.id===id);
  assert.ok(row,'Current recognition references missing original '+id);
  const fixed=row.url?projectGitObject(row.url,project):null;
  if(!fixed||fixed.repo!==source.repo.toLowerCase()){activeExternal++;continue;}
  try{
   git('cat-file','-e',fixed.sha+'^{commit}');
   if(fixed.kind!=='commit')git('cat-file','-e',fixed.sha+':'+fixed.path);
   ownFixedChecked++;
  }catch(e){if(!shallow)throw e;activeHistoryUnavailable++;}
 }
 console.log('PAIS_SELF_ACTIVE_EVIDENCE_COVERAGE '+JSON.stringify({head,active:activeIds.size,ownFixedChecked,activeExternal,activeHistoryUnavailable,shallow}));
 assert.equal(ownFixedChecked+activeExternal+activeHistoryUnavailable,activeIds.size);
 if(preflight){
  assert.equal(preflight.checked,ownFixedChecked);
  assert.equal(preflight.notChecked,activeExternal);
 }

 // Independent Git comparison against the real recognition basis and actual first-read evidence.
 const basis=view.basis.find(b=>!b.repo&&b.ref===source.ref);
 if(basis&&!shallow&&basis.sha!==head){
  git('merge-base','--is-ancestor',basis.sha,head);
  const diff=git('diff','--name-status','--no-renames','-z',basis.sha,head).split('\0').filter(Boolean);
  const files:NonNullable<RemoteSnapshot['viewBasisChanges']>['files']=[];
  for(let i=0;i<diff.length;i+=2){const status=({A:'added',M:'modified',D:'removed',T:'changed'} as Record<string,string>)[diff[i]];assert.ok(status&&diff[i+1]);files.push({path:diff[i+1],status});}
  const proof={...snapshot,indexPath:project.index,viewObservation:'available' as const,viewBasisChanges:{base:basis.sha,head,files:files.slice(0,80),limited:files.length>80}};
  const projection=files.length===1&&files[0].path==='project/PROJECT_VIEW.json'&&['added','modified'].includes(files[0].status);
  if(projection)Object.assign(proof,{viewProjectionOnly:{base:basis.sha,head,path:files[0].path}});
  const reviewed=projectPicture(project,imported,state,proof);
  if(projection){assert.equal(reviewed.projectionOnly,source.ref);assert.equal(reviewed.basisChanges,undefined);}
  else{
   const paths=new Set(files.slice(0,80).map(f=>f.path));
   const expected=view.sources.filter(s=>selected.has(s.id)&&s.url).flatMap(s=>{const o=projectGitObject(s.url!,project);return o?.kind==='file'&&o.repo===source.repo.toLowerCase()&&paths.has(o.path)?[s.url!]:[];});
   assert.deepEqual(reviewed.basisChanges?.affected.map(s=>s.url),expected);
   const allLinked=new Set([...view.topics.flatMap(t=>t.evidence),...(view.outputs||[]).flatMap(o=>o.sources)]);
   const independentOther=view.sources.filter(s=>allLinked.has(s.id)&&!selected.has(s.id)&&s.url).flatMap(s=>{const o=projectGitObject(s.url!,project);return o?.kind==='file'&&o.repo===source.repo.toLowerCase()&&paths.has(o.path)?[s.url!]:[];});
   assert.deepEqual(reviewed.basisChanges?.otherAffected.map(s=>s.url),independentOther);
   const comparisonUrl='https://github.com/'+source.repo+'/compare/'+basis.sha+'...'+head;
   const packet=pictureContext(reviewed,'',true,undefined,true);assert.ok(packet.includes(comparisonUrl));
   // The real portable clipboard consumer must carry the same fixed comparison, not just a stale-version warning.
   const portable=portablePictureContext(reviewed,'',true);
   assert.ok(portable.includes(comparisonUrl));assert.match(portable,/仅路径级观察，不推定语义或验收/);
   for(const url of expected.slice(0,5))assert.ok(portable.includes(url),'Missing actual first-read intersection '+url);
   for(const url of independentOther.slice(0,7))assert.ok(portable.includes(url),'Missing actual secondary intersection '+url);
   // New pointers must resolve at the observed endpoint; the historical evidence remains separately present.
   const targetPrefix='比较终点原件入口（待回读，不替代旧依据）：';
   const targets=portable.split('\n').filter(line=>line.startsWith(targetPrefix)).map(line=>line.slice(targetPrefix.length));
   const expectedTargets=[...new Set([...expected,...independentOther].flatMap(url=>{
    const o=projectGitObject(url,project);const matches=files.slice(0,80).filter(f=>f.path===o?.path);
    return matches.length===1&&['added','modified','renamed','copied'].includes(matches[0].status)?[matches[0].path]:[];
   }))].slice(0,3);
   assert.deepEqual(targets,expectedTargets.map(path=>'https://github.com/'+source.repo.toLowerCase()+'/blob/'+head+'/'+path.split('/').map(encodeURIComponent).join('/')));
   for(const path of expectedTargets)git('cat-file','-e',head+':'+path);
   assert.doesNotMatch(portable,/隔离研究记录|本机独立资料/);
  }
  console.log('PAIS_SELF_BASIS_EVIDENCE '+JSON.stringify({head,basis:basis.sha,actualChangedPaths:files.length,projectionOnly:projection,firstReadIntersections:reviewed.basisChanges?.affected.length||0,secondaryIntersections:reviewed.basisChanges?.otherAffected.length||0}));
 }
 let fixedChecked=0,historyUnavailable=0,externalObservation=0;
 // Real self-project professional output must expose both the actionable method and experiment, not just a generic baseline commit.
 assert.ok(professional);
 const priority=professional.sources.slice(0,2).map(id=>view.sources.find(s=>s.id===id)?.url||'');
 assert.ok(priority.some(url=>url.endsWith('/skills/embedded-engineering/FIRMWARE.md')));assert.ok(priority.some(url=>url.endsWith('/project/research/embedded-capability-review.md')));
 // A correct path alone can still point to obsolete methods or experiments.
 // Compare against the declared recognition basis, not a future moving main.
 if(basis&&!shallow){
  for(const url of priority){
   const fixed=projectGitObject(url,project);
   assert.ok(fixed?.kind==='file'&&fixed.repo===source.repo.toLowerCase(),'Professional first-read evidence must be a fixed own original');
   assert.equal(git('rev-parse',fixed.sha+':'+fixed.path),git('rev-parse',basis.sha+':'+fixed.path),'Professional first-read original differs from recognition basis: '+fixed.path);
   // Byte equality to an outdated declared basis is insufficient: the actual
   // current conclusion includes the cross-environment counterexample.
   const original=git('show',fixed.sha+':'+fixed.path);
   if(fixed.path.endsWith('/FIRMWARE.md')){
    assert.match(original,/批内[\s\S]*两个独立尾部探针/,'First-read method omits the current missing-metadata boundary');
   }else if(fixed.path.endsWith('/embedded-capability-review.md')){
    assert.match(original,/## 24\. Cross-environment receive snapshots/,'First-read research omits the cross-environment counterexample');
    assert.match(original,/批内缺元数据与完成证据/,'First-read research omits the independently reconstructed evidence');
   }
  }
 }
 const knowledge=view.topics.find(t=>t.id==='knowledge');assert.ok(knowledge);
 for(const id of professional.sources.slice(0,2))assert.ok(knowledge.evidence.slice(0,2).includes(id));
 assert.ok(priority.every(url=>general.includes(url)));
 const portable=portablePictureContext(picture,'',true);
 assert.ok(portable.includes('批内cmsg可递增或缺失'),'Portable context loses current professional judgment');
 // The actual portable consumer must expose the latest verified full runtime in both blocks, not only register it in the view.
 assert.ok(portable.split('\n\n').find(block=>block.startsWith('共享领域：产品验证与交付\n'))?.includes(latestCI),'Portable validation domain loses the verified full Windows evidence');
 assert.ok(portable.split('\n\n').find(block=>block.startsWith('共享主要产出：Desktop V0.15 实际软件候选；'))?.includes(latestCI),'Portable Desktop output loses the verified full Windows evidence');
 assert.ok(priority.every(url=>portable.includes(url)),'Portable context loses actual first-read originals');
 assert.ok(!portable.includes('隔离研究记录'),'Portable shared context exports local private records');

 const outputLine=general.split('\n').find(line=>line.startsWith('主要产出：'+professional.title));assert.ok(outputLine);
 assert.ok(priority.every(url=>outputLine.includes(url)));
 if(professional.sources.length>2)assert.ok(outputLine.includes('另有 '+(professional.sources.length-2)+' 项依据未展开'));
 for(const id of selected){
  const original=view.sources.find(s=>s.id===id);assert.ok(original?.url,'Missing selected original: '+id);assert.ok(general.includes(original.url),'Selected original lost in actual context: '+id);
  const u=new URL(original.url),parts=u.pathname.slice(1).split('/');
  if(u.origin==='https://github.com'&&parts.slice(0,2).join('/')===source.repo&&['blob','tree','commit'].includes(parts[2])){
   const sha=parts[3];assert.match(sha,/^[a-f0-9]{40}$/,'First-read own Git evidence must be fixed');
   try{git('cat-file','-e',sha+'^{commit}');}catch(e){if(!shallow)throw e;historyUnavailable++;continue;}
   if(parts[2]!=='commit')git('cat-file','-e',sha+':'+parts.slice(4).map(decodeURIComponent).join('/'));
   fixedChecked++;
  }else externalObservation++;
 }
 console.log('PAIS_SELF_ORIGINAL_EVIDENCE '+JSON.stringify({head,selected:selected.size,fixedChecked,historyUnavailable,externalObservation,shallow}));
 console.log('PAIS_SELF_RECOVERY_METRICS '+JSON.stringify({head,works:state.works.length,domains:picture.domains.length,fullCharacters:allFull.length,briefCharacters:allBrief.length,focusedCharacters:specific.length,focusedWork:work.id}));
 assert.ok(context.includes(work.id));assert.match(context,/本次指定工作/);assert.match(context,/不是新的授权或验收/);
 assert.equal(JSON.stringify(state),before);assert.equal((await store.load('self')).items.find(i=>i.title==='隔离研究记录')?.body,'本机独立资料');
 const failed=projectPicture(project,imported,state,snapshot,true);assert.ok(failed.unknown.length>0);assert.equal(failed.view?.value.goal,view.goal);
 assert.equal(await read('project/PROJECT_MANAGEMENT.json'),journalText);assert.equal(await read('project/PROJECT_VIEW.json'),viewText);
});
test('local non-code research reuses an actual original through indexed excerpt, saved draft, reload and explicit feedback',async t=>{
 const {store,dir}=await fixture(t),file=fileURLToPath(new URL('../../skills/system-research/SKILL.md',import.meta.url)),text=await fs.readFile(file,'utf8');
 const original=(await store.importAttachment('study','研究方法原件','原件已登记',file)).items[0];
 const version=createHash('sha256').update(text).digest('hex');
 const observed=observeText(emptyObserved,{route:'item:'+original.id,revision:version,title:original.title,path:'SKILL.md',text,kind:'markdown'});
 const hits=searchObserved(observed,'研究产出').hits;assert.ok(hits.length>0);
 const refs=researchReferences(hits),context=researchContext('隔离的开放研究','如何核对研究成果',hits);
 assert.equal(refs[0].revision,version);assert.ok(text.includes(refs[0].quote));
 const draft=researchDraft('如何核对研究成果',context,'试验中实际选取原件的认识：研究依据和判断应分开。');
 const saved=await store.put('study',{...newItem('knowledge'),...draft,references:refs});
 const note=saved.items.find(i=>i.id!==original.id)!;
 const reopened=await new Workspaces(dir).load('study'),persisted=reopened.items.find(i=>i.id===note.id)!;
 assert.equal(persisted.status,'草稿');assert.deepEqual(persisted.references,refs);assert.equal(reopened.items.filter(i=>i.kind==='work').length,0);
 const reused=findEntries(recordEntries(reopened),'研究产出').hits.find(h=>h.route==='item:'+persisted.id);assert.ok(reused?.reference);assert.equal(reused.reference.route,'item:'+original.id);assert.equal(reused.reference.revision,version);assert.ok(text.includes(reused.reference.quote));
 const feedback=researchFeedbackText('隔离的开放研究',persisted,[]);
 assert.match(feedback,/研究依据和判断应分开/);assert.ok(feedback.includes(version));assert.match(feedback,/独立研究/);assert.ok(!feedback.includes(file));
 assert.equal(await fs.readFile(file,'utf8'),text);
});

 test('remote text revisions survive new observations and an older snapshot cannot replace a newer original',async t=>{
 const {store,dir}=await fixture(t),repo='owner/repo',base:RemoteSnapshot={at:'2026-12-16T00:00:00.000Z',managementSha:'a'.repeat(40),index:'旧原文',status:'',issues:[],engines:[],receipts:[],errors:[]};
 const first=(await store.importSnapshot('a',repo,base)).items[0];
 const repeated=(await store.importSnapshot('a',repo,{...base,at:'2026-12-16T00:01:00.000Z'})).items[0];
 assert.equal(repeated.updated,first.updated);assert.equal(repeated.observedAt,'2026-12-16T00:01:00.000Z');
 const stale=(await store.importSnapshot('a',repo,{...base,at:'2026-12-16T00:00:30.000Z',index:'过时内容'})).items[0];assert.equal(stale.body,'旧原文');
 const latest=(await store.importSnapshot('a',repo,{...base,at:'2026-12-16T00:02:00.000Z',managementSha:'b'.repeat(40),index:'新原文'})).items[0];
 assert.equal(latest.id,first.id);assert.notEqual(latest.updated,first.updated);assert.equal(latest.body,'新原文');
 const reopened=new Workspaces(dir),old=await reopened.readRecordRevision('a',first.id,first.updated);assert.equal(old.body,'旧原文');assert.equal(old.source,first.source);
 const sameTime=(await reopened.importSnapshot('a',repo,{...base,at:'2026-12-16T00:02:00.000Z',index:'另一观测'})).items[0];assert.notEqual(sameTime.updated,latest.updated);assert.equal((await reopened.readRecordRevision('a',latest.id,latest.updated)).body,'新原文');
 });

 test('snapshot reads are ordered per project; a failed read or changed registration cannot replace the last valid cache',async t=>{
 const {dir}=await fixture(t);const base:RemoteSnapshot={at:'2026-12-16T00:00:00.000Z',managementSha:'a'.repeat(40),index:'原件',status:'',issues:[],engines:[],receipts:[],errors:[]};
 const gates:{resolve:(s:RemoteSnapshot)=>void;reject:(e:Error)=>void}[]=[];
 const store=new Projects(dir,()=>new Promise<RemoteSnapshot>((resolve,reject)=>gates.push({resolve,reject})));await store.load();const id=(await store.add('实际项目','owner/repo','main','docs/INDEX.md'))[0].id;
 const first=store.sync(id),second=store.sync(id);assert.equal(gates.length,1);gates[0].resolve(base);await first;await new Promise(resolve=>setImmediate(resolve));assert.equal(gates.length,2);gates[1].resolve({...base,managementSha:'b'.repeat(40)});await second;assert.equal((await store.cached(id))?.managementSha,'b'.repeat(40));
 const third=store.sync(id);gates[2].reject(Error('读取失败'));await assert.rejects(third,/读取失败/);assert.equal((await store.cached(id))?.managementSha,'b'.repeat(40));
 const fourth=store.sync(id);await store.setRemoteSources(id,[{name:'工程',branch:'main',entry:''}],[]);gates[3].resolve(base);await assert.rejects(fourth,/登记已变化/);assert.equal((await store.cached(id))?.managementSha,'b'.repeat(40));
 });

test('existing self registration is corrected without recreating the project or relabelling an old snapshot',async t=>{
 const {dir,store:workspaces}=await fixture(t),root=new URL('../../',import.meta.url),read=(file:string)=>fs.readFile(new URL(file,root),'utf8');
 const [journalText,viewText,structureText,index,status]=await Promise.all(['project/PROJECT_MANAGEMENT.json','project/PROJECT_VIEW.json','project/PROJECT_STRUCTURE.json','project/INDEX.md','project/STATUS.md'].map(read));
 const journal=parseJournal(JSON.parse(journalText)),source=journal.source!;
 const head=execFileSync('git',['rev-parse','HEAD'],{cwd:fileURLToPath(root),encoding:'utf8'}).trim(),at=new Date().toISOString();
 const actual:RemoteSnapshot={at,managementSha:head,index,status,statusPath:'project/STATUS.md',issues:[],engines:[],receipts:[],errors:[],projectView:parseProjectView(JSON.parse(viewText),{name:journal.name,repo:source.repo,managementRef:source.ref}),structure:parseStructure(JSON.parse(structureText),source.repo,source.ref)};
 const historical:RemoteSnapshot={...actual,index:'旧登记索引',status:'旧状态',statusPath:'docs/STATUS.md',structure:undefined,projectView:undefined};
 let fail=false;
 const projects=new Projects(dir,async p=>{if(fail)throw Error('network');return p.index==='project/INDEX.md'?actual:historical;});
 await projects.load();const p=(await projects.add(journal.name,source.repo,source.ref,'docs/INDEX.md'))[0];
 await workspaces.put(p.id,{...newItem('knowledge'),title:'原用户资料',body:'不覆盖'});
 await workspaces.importSnapshot(p.id,p.repo,await projects.sync(p.id),p.index,p.managementRef);
 const before=(await workspaces.load(p.id)).items.find(i=>i.sourceKey===p.repo+':index')!;
 await projects.setIndex(p.id,'project/INDEX.md',p.index);
 assert.equal(projects.project(p.id).id,p.id);assert.equal(await projects.cached(p.id),null);
 assert.equal(JSON.parse(await fs.readFile(path.join(dir,p.id+'.snapshot.json'),'utf8')).indexPath,p.index);
 fail=true;await assert.rejects(projects.sync(p.id),/network/);assert.equal(await projects.cached(p.id),null);
 fail=false;const snapshot=await projects.sync(p.id);
 const next=await workspaces.importSnapshot(p.id,p.repo,snapshot,projects.project(p.id).index,p.managementRef);
 assert.equal(next.items.find(i=>i.title==='原用户资料')?.body,'不覆盖');
 assert.equal(next.items.find(i=>i.sourceKey===p.repo+':index')?.id,before.id);
 assert.equal((await workspaces.readRecordRevision(p.id,before.id,before.updated)).source,before.source);
 const picture=projectPicture(projects.project(p.id),next,replay(journal),snapshot);
 assert.equal(picture.view?.value.outputs?.length,actual.projectView!.outputs?.length);
 assert.equal(picture.domains.length,actual.structure!.nodes.length);
 assert.equal(await read('project/PROJECT_MANAGEMENT.json'),journalText);
});

test('legacy snapshot is never relabelled as a different new entry and first repair preserves its old source identity',async t=>{
 const {dir,store:workspaces}=await fixture(t),old:RemoteSnapshot={at:'2026-12-16T00:00:00Z',managementSha:'a'.repeat(40),index:'历史入口原文',status:'',issues:[],engines:[],receipts:[],errors:[]};
 const projects=new Projects(dir,async()=>{throw Error('offline');});
 await projects.load();const p=(await projects.add('旧项目','owner/repo','main','docs/INDEX.md'))[0];
 await fs.writeFile(path.join(dir,p.id+'.snapshot.json'),JSON.stringify(old));
 const w=await workspaces.importSnapshot(p.id,p.repo,old,p.index,p.managementRef);
 await projects.setIndex(p.id,'project/INDEX.md',p.index);
 assert.equal(await projects.cached(p.id),null);
 const cached=JSON.parse(await fs.readFile(path.join(dir,p.id+'.snapshot.json'),'utf8'));
 assert.equal(cached.indexPath,p.index);assert.equal(cached.index,old.index);
 await assert.rejects(workspaces.importSnapshot(p.id,p.repo,cached,'project/INDEX.md',p.managementRef),/旧项目入口/);
 assert.deepEqual(await workspaces.load(p.id),w);
});


test('real shared journal does not settle staged local evidence from a failed or outstanding observation',async t=>{
 const {store}=await fixture(t);
 const journal=parseJournal(JSON.parse(await fs.readFile(new URL('../../project/PROJECT_MANAGEMENT.json',import.meta.url),'utf8')));
 const work=replay(journal).works.find(w=>w.state!=='cancelled')!;assert.ok(work);
 const item=(await store.put('recover',{...newItem('knowledge'),title:'真实工作待恢复资料',body:'原始引用'})).items[0];
 const link={route:'item:'+item.id,revision:item.updated,location:'L1',quote:'原始引用'};
 await store.stageFormalLinks('recover',work.id,[link],journal.source!.repo,[]);
 for(const view of [{state:'failed',journal},{state:'available',journal,pending:{}},{state:'missing'}]){
  const w=await store.recoverFormalLinks('recover',view,journal.source!.repo,[]);
  assert.equal((w.workLinks||[]).length,0);assert.deepEqual(w.pendingWorkLinks,[{...link,workId:work.id}]);
 }
 const confirmed=await store.recoverFormalLinks('recover',{state:'available',journal},journal.source!.repo,[]);
 assert.deepEqual(confirmed.workLinks,[{...link,workId:work.id}]);assert.deepEqual(confirmed.pendingWorkLinks,[]);
 assert.deepEqual(await store.load('recover'),confirmed);
});


test('parallel verifier prevents obsolete runtime builds without allowing a knowledge-only change to cancel the last code validation',async()=>{
 const yaml=await fs.readFile(new URL('../../.github/workflows/isolated-desktop-verification.yml',import.meta.url),'utf8');
 assert.match(yaml,/knowledge:\r?\n\s+concurrency:\r?\n\s+group: pais-knowledge-\$\{\{ github.ref \}\}\r?\n\s+cancel-in-progress: true/);
 assert.match(yaml,/runtime:\r?\n\s+concurrency:\r?\n\s+group: pais-runtime-\$\{\{ github.ref \}\}\r?\n\s+cancel-in-progress: true/);
 assert.match(yaml,/git diff --quiet "\$BEFORE" "\$GITHUB_SHA" -- desktop \.github\/workflows\/isolated-desktop-verification\.yml \.github\/verification/);
});

test('actual preserved research heading identities resolve to full fixed originals after live knowledge convergence',async()=>{
 const root=new URL('../../',import.meta.url),originalCommit='e29b5174770cee4e9f8b002b0c288b45d8e36796';
 const current=await fs.readFile(new URL('../../project/research/system-reassessment.md',import.meta.url),'utf8');
 const git=(...args:string[])=>execFileSync('git',args,{cwd:fileURLToPath(root),encoding:'utf8'}).trim();
 const shallow=git('rev-parse','--is-shallow-repository')==='true';
 if(shallow){console.log('PAIS_SELF_HISTORY_EVIDENCE '+JSON.stringify({shallow:true,originalUnavailable:true}));return;}
 const original=git('show',originalCommit+':project/research/system-reassessment.md');
 const heading=(source:string)=>[...source.matchAll(/^(#{2,6}) (.+)$/gm)];
 const oldHeadings=heading(original),newHeadings=heading(current),url='https://github.com/ch3758134-prog/Project-AI-Sys/blob/'+originalCommit+'/project/research/system-reassessment.md';
 assert.ok(oldHeadings.length>100);assert.ok(current.length<original.length*.5,`Live research entry grew to ${current.length} chars; fixed original ${original.length}. Compact current judgments and pin the previous complete entry without dropping historical headings.`);
 // The compacted entry must point back to the actual complete preceding preamble, not a movable branch or an incomplete range.
 const archive=current.match(/\*\*上一完整接续原件\*\*：\[[^\]]+\]\(https:\/\/github\.com\/ch3758134-prog\/Project-AI-Sys\/blob\/([a-f0-9]{40})\/project\/research\/system-reassessment\.md\?plain=1#L1-L(\d+)\)/);
 assert.ok(archive,'Missing fixed previous complete research entry');
 const archived=git('show',archive[1]+':project/research/system-reassessment.md');
 const firstArchivedHeading=heading(archived)[0];assert.ok(firstArchivedHeading);
 assert.equal(Number(archive[2]),archived.slice(0,firstArchivedHeading.index).split('\n').length-1);
 assert.ok(archived.length>0);
 assert.deepEqual(newHeadings.map(m=>m[0]),oldHeadings.map(m=>m[0]));
 for(const [i,m] of oldHeadings.entries()){
  const lineAt=(index:number)=>original.slice(0,index).split('\n').length;
  const first=lineAt(m.index);
  const next=oldHeadings.slice(i+1).find(n=>n[1].length<=m[1].length);
  const last=next?lineAt(next.index)-1:original.split('\n').length;
  const section=current.slice(newHeadings[i].index,newHeadings[i+1]?.index??current.length);
  assert.ok(section.includes(`[当时的完整章节 · ${first}–${last}行](${url}?plain=1#L${first}-L${last})`),'Missing exact plain Markdown source range '+m[0]);
 }
 console.log('PAIS_SELF_HISTORY_EVIDENCE '+JSON.stringify({shallow:false,originalChars:original.length,liveChars:current.length,originalHeadings:oldHeadings.length,allLinksFixed:true}));
});
