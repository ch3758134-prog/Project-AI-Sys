import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {git} from '../src/main/git.ts';
import {repositoryView,repositoryHistory,repositoryDiff,repositoryPatch} from '../src/main/repository.ts';
async function fixture(t:import('node:test').TestContext){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-repo-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const run=(...args:string[])=>git(root,args);
 await run('init','-b','trunk');await run('config','user.name','Actual tester');await run('config','user.email','tester@example.invalid');await run('config','commit.gpgsign','false');
 return {root,run};
}
test('native history and comparison work for a document repository without candidate branch or IDE',async t=>{
 const {root,run}=await fixture(t);
 await fs.writeFile(path.join(root,'研究.md'),'first\n');await run('add','--','研究.md');await run('commit','-m','first');const first=(await repositoryView(root)).head!;
 await run('tag','-a','draft-one','-m','draft one');await run('branch','experiment');
 await fs.writeFile(path.join(root,'研究.md'),'second\n');await run('add','--','研究.md');await run('commit','-m','second');
 const v=await repositoryView(root);assert.equal(v.branch,'trunk');assert.equal(v.changes.length,0);assert.ok(v.refs.some(r=>r.kind==='tag'&&r.sha===first));assert.ok(v.refs.some(r=>r.name==='refs/heads/experiment'));
 const h=await repositoryHistory(root,v.head!);assert.deepEqual(h.commits.map(c=>c.subject),['second','first']);assert.equal(h.commits[1].parents.length,0);
 const target={kind:'commits',base:first,target:v.head!} as const;assert.deepEqual((await repositoryDiff(root,target)).files,[{status:'M',path:'研究.md'}]);assert.match(await repositoryPatch(root,target,'研究.md'),/\+second/);
 const initial={kind:'commits',base:null,target:first} as const;assert.equal((await repositoryDiff(root,initial)).files[0].status,'A');await assert.rejects(repositoryDiff(root,{kind:'commits',base:null,target:v.head!}));await assert.rejects(repositoryHistory(root,'--all'));await assert.rejects(repositoryPatch(root,target,'../escape'));
 assert.equal((await repositoryView(root)).head,v.head);assert.equal((await repositoryView(root)).changes.length,0);
});
test('unborn repository and staged versus unstaged changes preserve the actual Git index',async t=>{
 const {root,run}=await fixture(t);assert.equal((await repositoryView(root)).head,null);
 await fs.writeFile(path.join(root,'report.md'),'staged\n');await run('add','--','report.md');
 await fs.writeFile(path.join(root,'report.md'),'working\n');await fs.writeFile(path.join(root,'new.md'),'untracked');
 const v=await repositoryView(root);assert.deepEqual(v.changes.find(c=>c.path==='report.md'),{index:'A',working:'M',path:'report.md'});assert.ok(v.changes.some(c=>c.index==='?'&&c.path==='new.md'));
 assert.match(await repositoryPatch(root,{kind:'staged'},'report.md'),/\+staged/);assert.match(await repositoryPatch(root,{kind:'working'},'report.md'),/\+working/);
 assert.equal((await run('show',':report.md')).toString(),'staged\n');assert.equal(await fs.readFile(path.join(root,'report.md'),'utf8'),'working\n');
});

test('working comparison includes untracked text files and previews real content without changing the index',async t=>{
 const {root,run}=await fixture(t);await fs.writeFile(path.join(root,'new [1].md'),'first\r\nsecond');
 const diff=await repositoryDiff(root,{kind:'working'});assert.deepEqual(diff.files,[{status:'?',path:'new [1].md'}]);
 const patch=await repositoryPatch(root,{kind:'working'},'new [1].md');
 assert.match(patch,/@@ -0,0 \+1,2 @@\n\+first\n\+second/);assert.match(patch,/No newline at end of file/);
 assert.equal((await run('ls-files','--stage')).toString(),'');assert.equal(await fs.readFile(path.join(root,'new [1].md'),'utf8'),'first\r\nsecond');
 await fs.writeFile(path.join(root,'binary.dat'),Buffer.from([0,1,2]));assert.match(await repositoryPatch(root,{kind:'working'},'binary.dat'),/无法预览文本/);
});
