import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Workspaces } from '../src/main/workspace.ts';
import { Projects } from '../src/main/projects.ts';
import { newItem } from '../src/shared/workspace.ts';
import type { RemoteSnapshot } from '../src/shared/types.ts';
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
