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
