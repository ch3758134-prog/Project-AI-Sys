import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {git} from '../src/main/git.ts';
import {repositoryView} from '../src/main/repository.ts';
import {executeRepositoryAction,repositoryExpectation} from '../src/main/repository-actions.ts';
import type {RepositoryAction} from '../src/shared/repository.ts';
async function fixture(t:import('node:test').TestContext){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-actions-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const run=(...args:string[])=>git(root,args);
 await run('init','-b','trunk');await run('config','user.name','Actual tester');await run('config','user.email','tester@example.invalid');await run('config','commit.gpgsign','false');await run('config','tag.gpgSign','false');
 const act=async(a:RepositoryAction)=>executeRepositoryAction(root,repositoryExpectation(await repositoryView(root)),a);
 return {root,run,act};
}
test('stage, unstage and commit only the selected index, including an unborn repository',async t=>{
 const {root,run,act}=await fixture(t);const f=path.join(root,'研究.md');await fs.writeFile(f,'first\n');
 await act({kind:'stage',path:'研究.md'});await act({kind:'unstage',path:'研究.md'});assert.equal(await fs.readFile(f,'utf8'),'first\n');
 await act({kind:'stage',path:'研究.md'});await fs.writeFile(f,'second\n');await fs.writeFile(path.join(root,'other.md'),'other');
 const v=await act({kind:'commit',message:'initial document'});assert.equal((await run('show','HEAD:研究.md')).toString(),'first\n');assert.equal(await fs.readFile(f,'utf8'),'second\n');assert.ok(v.changes.some(x=>x.path==='other.md'&&x.index==='?'));
 await act({kind:'stage',path:'研究.md'});await act({kind:'unstage',path:'研究.md'});assert.equal((await run('show',':研究.md')).toString(),'first\n');assert.equal(await fs.readFile(f,'utf8'),'second\n');
});
test('stale index, unsafe path, existing refs and dirty branch switching are rejected',async t=>{
 const {root,run,act}=await fixture(t);await fs.writeFile(path.join(root,'a'),'a');await act({kind:'stage',path:'a'});const v=await act({kind:'commit',message:'first'});const target=v.head!;
 await act({kind:'branch',name:'study/next',target});await act({kind:'tag',name:'v1',target});await assert.rejects(act({kind:'branch',name:'study/next',target}));await assert.rejects(act({kind:'stage',path:'../escape'}));
 await fs.writeFile(path.join(root,'a'),'b');await assert.rejects(act({kind:'switch',name:'study/next',target}),/有变化/);await act({kind:'stage',path:'a'});await assert.rejects(executeRepositoryAction(root,repositoryExpectation(v),{kind:'commit',message:'stale'}),/已变化/);
 await act({kind:'commit',message:'second'});const next=await act({kind:'switch',name:'study/next',target});assert.equal(next.branch,'study/next');assert.equal(await fs.readFile(path.join(root,'a'),'utf8'),'a');assert.equal((await run('rev-parse','refs/tags/v1')).toString().trim(),target);
});
test('native commit respects a rejecting pre-commit hook and preserves staged changes',async t=>{
 const {root,run,act}=await fixture(t);const hooks=path.join(root,'.git','hooks');await fs.writeFile(path.join(hooks,'pre-commit'),'#!/bin/sh\nexit 1\n',{mode:0o755});await run('config','core.hooksPath',hooks);
 await fs.writeFile(path.join(root,'x'),'x');await act({kind:'stage',path:'x'});await assert.rejects(act({kind:'commit',message:'must reject'}));const v=await repositoryView(root);assert.equal(v.head,null);assert.equal(v.changes[0].index,'A');
});

test('origin synchronization is explicit, fast-forward uses a pinned tracking ref and never overwrites divergence',async t=>{
 const {root,run,act}=await fixture(t);await run('remote','add','origin','https://github.com/example/research.git');
 await fs.writeFile(path.join(root,'a'),'first');await act({kind:'stage',path:'a'});const first=(await act({kind:'commit',message:'first'})).head!;
 await act({kind:'branch',name:'old',target:first});await fs.writeFile(path.join(root,'a'),'second');await act({kind:'stage',path:'a'});const next=(await act({kind:'commit',message:'second'})).head!;
 await run('update-ref','refs/remotes/origin/trunk',next);await act({kind:'switch',name:'old',target:first});await run('branch','--set-upstream-to=origin/trunk','old');
 const v=await repositoryView(root);assert.deepEqual(v.tracking,{ref:'origin/trunk',ahead:0,behind:1});
 const expected=repositoryExpectation(v),action={kind:'fastForward',name:'trunk',target:next} as const;
 await assert.rejects(executeRepositoryAction(root,expected,action,'other/research'));
 const updated=await executeRepositoryAction(root,expected,action,'example/research');assert.equal(updated.head,next);assert.equal(await fs.readFile(path.join(root,'a'),'utf8'),'second');
 await run('update-ref','refs/remotes/origin/trunk',first);await assert.rejects(executeRepositoryAction(root,repositoryExpectation(await repositoryView(root)),{kind:'fastForward',name:'trunk',target:first},'example/research'),/分叉或本地领先/);
});
test('remote operation preparation fixes the destination and refspec without performing a network call',async t=>{
 const {root,run,act}=await fixture(t);await run('remote','add','origin','https://github.com/example/research.git');
 await fs.writeFile(path.join(root,'a'),'first');await act({kind:'stage',path:'a'});const v=await act({kind:'commit',message:'first'});
 const {prepareRepositoryAction}=await import('../src/main/repository-actions.ts');const expected=repositoryExpectation(v);
 const fetch=await prepareRepositoryAction(root,expected,{kind:'fetch'},'example/research');assert.ok(fetch.args.includes('+refs/heads/*:refs/remotes/origin/*'));assert.ok(fetch.args.includes('--no-prune'));
 const push=await prepareRepositoryAction(root,expected,{kind:'push',name:'trunk',target:v.head!},'example/research');assert.equal(push.args.at(-1),v.head+':refs/heads/trunk');assert.ok(push.args.includes('--no-force'));assert.ok(push.args.includes('--no-mirror'));
 await assert.rejects(prepareRepositoryAction(root,expected,{kind:'push',name:'main',target:v.head!},'example/research'));
 await run('remote','set-url','--push','origin','https://github.com/other/research.git');await assert.rejects(prepareRepositoryAction(root,expected,{kind:'push',name:'trunk',target:v.head!},'example/research'),/不一致/);
});

test('batch stage and unstage preserve literal paths, working files and unrelated staged changes',async t=>{
 const {root,run,act}=await fixture(t);
 const names=['研究 空格.md','[draft].md','-data.md','keep.md'];
 for(const name of names)await fs.writeFile(path.join(root,name),name+'\n');
 await act({kind:'stageMany',paths:names.slice(0,3)});
 await act({kind:'unstageMany',paths:names.slice(0,2)});
 let v=await repositoryView(root);
 assert.deepEqual(v.changes.filter(c=>c.index==='A').map(c=>c.path),['-data.md']);
 await act({kind:'stageMany',paths:names.filter(n=>n!=='-data.md')});
 await act({kind:'commit',message:'initial batch'});
 for(const name of names)await fs.writeFile(path.join(root,name),'modified '+name+'\n');
 await act({kind:'stageMany',paths:names});
 await act({kind:'unstageMany',paths:names.slice(0,3)});
 v=await repositoryView(root);
 assert.deepEqual(v.changes.filter(c=>c.index==='M').map(c=>c.path),['keep.md']);
 assert.equal(await fs.readFile(path.join(root,names[0]),'utf8'),'modified '+names[0]+'\n');
 assert.equal((await run('show',':'+names[0])).toString(),names[0]+'\n');
 await assert.rejects(act({kind:'stageMany',paths:[names[0],'../escape']}));
 await assert.rejects(act({kind:'stageMany',paths:[names[0],names[0]]}));
 assert.deepEqual((await repositoryView(root)).changes.filter(c=>c.index==='M').map(c=>c.path),['keep.md']);
});

test('untracked nested repository is visible but never staged as an accidental gitlink',async t=>{
 const {root,run,act}=await fixture(t);
 const nested=path.join(root,'.git-sync-temp');await fs.mkdir(nested);
 await git(nested,['init','-b','trunk']);await git(nested,['config','user.name','Nested']);await git(nested,['config','user.email','nested@example.invalid']);await git(nested,['config','commit.gpgsign','false']);
 await fs.writeFile(path.join(nested,'note.md'),'nested');await git(nested,['add','--','note.md']);await git(nested,['commit','-m','nested']);
 await fs.writeFile(path.join(root,'actual.md'),'ordinary');
 const v=await repositoryView(root);assert.ok(v.changes.some(c=>c.path==='.git-sync-temp/'&&c.index==='?'));
 await assert.rejects(act({kind:'stage',path:'.git-sync-temp/'}),/未跟踪目录/);
 await assert.rejects(act({kind:'stageMany',paths:['actual.md','.git-sync-temp/']}),/未跟踪目录/);
 await act({kind:'stageMany',paths:['actual.md']});
 assert.equal((await run('ls-files','--stage')).toString().trim().split('\t').at(-1),'actual.md');
 assert.equal(await fs.readFile(path.join(nested,'note.md'),'utf8'),'nested');
});

test('native switch and fast-forward protect ignored local data even with a clean status',async t=>{
 const {root,run}=await fixture(t);
 await run('config','core.autocrlf','false');
 await run('remote','add','origin','https://github.com/example/research.git');
 const config=path.join(root,'local.cfg');
 await fs.writeFile(path.join(root,'base.md'),'base\n');
 await run('add','--','base.md');await run('commit','-m','base');
 const base=(await repositoryView(root)).head!;
 await run('switch','-c','incoming');
 await fs.writeFile(config,'remote content\n');
 await run('add','--','local.cfg');await run('commit','-m','track config');
 const target=(await repositoryView(root)).head!;
 await run('switch','trunk');
 await run('update-ref','refs/remotes/origin/trunk',target);
 await fs.writeFile(path.join(root,'.git','info','exclude'),'local.cfg\n');
 await fs.writeFile(config,'private local content\n');
 const v=await repositoryView(root);assert.equal(v.changes.length,0);
 const index=await fs.readFile(path.join(root,'.git','index'));
 for(const action of [{kind:'switch',name:'incoming',target},{kind:'fastForward',name:'trunk',target}] as const){
  await assert.rejects(executeRepositoryAction(root,repositoryExpectation(await repositoryView(root)),action,'example/research'));
  assert.equal(await fs.readFile(config,'utf8'),'private local content\n');
  const after=await repositoryView(root);assert.equal(after.head,base);assert.equal(after.branch,'trunk');
  assert.deepEqual(await fs.readFile(path.join(root,'.git','index')),index);
 }
 // Only the temporary synthetic fixture is removed to verify the no-collision control.
 await fs.unlink(config);
 const after=await executeRepositoryAction(root,repositoryExpectation(await repositoryView(root)),{kind:'fastForward',name:'trunk',target},'example/research');
 assert.equal(after.head,target);assert.equal(await fs.readFile(config,'utf8'),'remote content\n');
});
