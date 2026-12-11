import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {ManagementStore} from '../src/main/management-store.ts';
import {replay,workValid} from '../src/shared/management.ts';
import type {Project} from '../src/shared/types.ts';
import type {Command} from '../src/shared/management.ts';
import type {LocalProjectSetup} from '../src/shared/local-batch.ts';
const project:Project={id:'local',name:'本地研究',repo:'',managementRef:'',index:'',engines:[],remoteEngines:[],receipts:[]};
const setup:LocalProjectSetup={definition:{kind:'define',purpose:'研究',scope:'资料',success:'报告',owner:'本人',constraints:''},goal:{kind:'goal',title:'报告',expected:'原件',conditions:['检查'],dependsOn:[]}};
const work=(goalId:string):Extract<Command,{kind:'work'}>=>({kind:'work',title:'研究',goalId,requirements:'阅读',expected:'报告',completion:'检查',dependsOn:[]});
async function fixture(t:import('node:test').TestContext){const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-local-store-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));const transport={credential:async()=>{throw Error('local must not authenticate');},request:async()=>{throw Error('local must not use network');}};return {root,transport,store:new ManagementStore(root,transport)};}
test('atomic local setup, work start, evidence acceptance and restart preserve the same journal',async t=>{
    const {root,transport,store}=await fixture(t),a=await store.startLocalProject(project,setup),g=replay(a.journal!).goals[0];
    assert.equal(a.journal?.entries.length,3);assert.equal(a.token,a.journal?.entries.at(-1)?.id);
    await assert.rejects(store.startLocalProject(project,setup),/已有管理记录/);
    let original='';const b=await store.change(project,3,a.token,work(g.id),async()=>true,async e=>{original=e.id;},'start');
    assert.equal(replay(b.journal!).works[0].id,original);assert.equal(b.token,b.journal?.entries.at(-1)?.id);assert.notEqual(b.token,original);
    const c=await store.change(project,5,b.token,{kind:'transition',id:original,action:'submit',note:'检查通过',reference:'报告原件',version:'V1'},async()=>true,undefined,'accept');
    const reopened=await new ManagementStore(root,transport).read(project,false),s=replay(reopened.journal!);
    assert.equal(c.token,reopened.token);assert.equal(reopened.journal?.entries.length,7);assert.ok(workValid(s,s.works[0]));assert.equal(s.works[0].submission?.version,'V1');assert.equal(s.goals[0].acceptance,undefined);
});
test('failed context staging, stale request and invalid compound never persist a partial work',async t=>{
    const {root,store}=await fixture(t),a=await store.startLocalProject(project,setup),g=replay(a.journal!).goals[0],file=path.join(root,'local.management.json'),before=await fs.readFile(file);
    await assert.rejects(store.change(project,3,a.token,work(g.id),async()=>true,async()=>{throw Error('disk failure');},'start'),/disk failure/);
    await assert.rejects(store.change(project,2,a.token,work(g.id),async()=>true,undefined,'start'),/已变化/);
    await assert.rejects(store.change(project,3,a.token,work(g.id),async()=>true,undefined,'accept'),/类型无效/);
    await assert.rejects(store.change({...project,repo:'a/b',managementRef:'main'},3,a.token,work(g.id),async()=>true,undefined,'start'),/仅限本地/);
    assert.deepEqual(await fs.readFile(file),before);
});
