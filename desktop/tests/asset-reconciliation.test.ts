import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {Workspaces} from '../src/main/workspace.ts';
import {newItem} from '../src/shared/workspace.ts';
import type {RemoteSnapshot} from '../src/shared/types.ts';
const repo='owner/project',ref='management';
const snapshot:RemoteSnapshot={at:'2026-12-07T09:00:00Z',managementSha:'a'.repeat(40),index:'# 索引',status:'状态原文',statusPath:'project/STATUS.md',issues:[{number:6,title:'实际工作',body:'assignment-id W-1 / worker author / status active',state:'open'}],issueCoverage:'complete',engines:[],receipts:[],errors:[],structure:{schema:'project-ai-sys/structure/1',repo,managementRef:ref,nodes:[{id:'research',title:'研究',issues:[6],documents:['project/STATUS.md']}]}};
async function fixture(t:{after(f:()=>Promise<void>):void}){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-reconcile-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));return {dir,store:new Workspaces(dir)};}
test('cached actual assets restore and reconcile repeatedly without losing local work, IDs or scope',async t=>{
    const {dir,store}=await fixture(t);
    const local=await store.put('p',{...newItem('knowledge'),title:'个人笔记',body:'保留'});
    const localId=local.items[0].id;
    let w=await store.importSnapshot('p',repo,snapshot,'project/INDEX.md',ref);
    const issue=w.items.find(i=>i.sourceKey===repo+':issue:6')!;
    assert.equal(issue.assignee,'author');
    assert.equal(w.items.find(i=>i.sourceKey===repo+':status')?.source,'https://github.com/'+repo+'/blob/'+snapshot.managementSha+'/project/STATUS.md');
    await store.associateWork('p',issue.id,'','research');
    const fresh=new Workspaces(dir);
    w=await fresh.importSnapshot('p',repo,snapshot,'project/INDEX.md',ref);
    assert.equal(w.items.filter(i=>i.sourceKey===repo+':issue:6').length,1);
    assert.equal(w.items.find(i=>i.id===issue.id)?.topicId,'research');
    assert.equal(w.items.find(i=>i.id===localId)?.body,'保留');
    assert.equal(w.structure?.value.nodes[0].id,'research');
});
test('partial observation preserves work; old cache cannot roll back newer closed state',async t=>{
    const {store}=await fixture(t);
    const first=await store.importSnapshot('p',repo,snapshot,'project/INDEX.md',ref);
    const id=first.items.find(i=>i.kind==='work')!.id;
    const next={...snapshot,at:'2026-12-07T10:00:00Z',issues:[{...snapshot.issues[0],state:'closed'}]};
    await store.importSnapshot('p',repo,next,'project/INDEX.md',ref);
    const partial=await store.importSnapshot('p',repo,{...next,at:'2026-12-07T11:00:00Z',issueCoverage:'partial',issues:[],structure:undefined},'project/INDEX.md',ref);
    assert.equal(partial.items.find(i=>i.id===id)?.remoteState,'closed');
    const restored=await store.importSnapshot('p',repo,snapshot,'project/INDEX.md',ref);
    assert.equal(restored.items.find(i=>i.id===id)?.remoteState,'closed');
});
test('removed shared scope is not silently lost and work can still update',async t=>{
    const {store}=await fixture(t);
    await store.importSnapshot('p',repo,snapshot,'project/INDEX.md',ref);
    const next=await store.importSnapshot('p',repo,{...snapshot,at:'2026-12-07T11:00:00Z',structure:{...snapshot.structure!,nodes:[]},issues:[{...snapshot.issues[0],title:'已更新'}]},'project/INDEX.md',ref);
    assert.equal(next.structure?.value.nodes[0].id,'research');
    assert.match(next.structureIssue||'',/迁移/);
    assert.equal(next.items.find(i=>i.kind==='work')?.title,'已更新');
});
