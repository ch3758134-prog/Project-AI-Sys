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
test('actual linked worktrees report Git-visible status and upstream state without exposing their paths as file changes',async t=>{
 const {root,run}=await fixture(t);const parent=await fs.mkdtemp(path.join(os.tmpdir(),'pais-linked-worktree-')),other=path.join(parent,'topic');t.after(async()=>{await fs.rm(parent,{recursive:true,force:true});await fs.rm(root,{recursive:true,force:true});});
 await fs.writeFile(path.join(root,'tracked.md'),'base\n');await run('add','--','tracked.md');await run('commit','-m','base');const base=(await repositoryView(root)).head!;
 await fs.writeFile(path.join(root,'.git','info','exclude'),'local-private.txt\n');await fs.writeFile(path.join(root,'local-private.txt'),'preserve outside Git status\n');
 await run('worktree','add','-b','topic',other,base);await run('remote','add','origin','https://github.com/example/research.git');await run('update-ref','refs/remotes/origin/topic',base);await run('branch','--set-upstream-to=origin/topic','topic');
 await fs.writeFile(path.join(other,'tracked.md'),'topic commit\n');await git(other,['add','--','tracked.md']);await git(other,['commit','-m','topic change']);
 await fs.writeFile(path.join(other,'tracked.md'),'uncommitted topic change\n');await fs.writeFile(path.join(other,'new notes.md'),'untracked\n');
 const samePath=(left:string,right:string)=>process.platform==='win32'?path.resolve(left).toLowerCase()===path.resolve(right).toLowerCase():path.resolve(left)===path.resolve(right);
 const rootLookup=process.platform==='win32'?root.toUpperCase():root,view=await repositoryView(root);
 const roots=await Promise.all(view.worktrees.map(async w=>({worktree:w,realPath:await fs.realpath(w.path)}))),mainRoot=await fs.realpath(rootLookup),topicRoot=await fs.realpath(other);
 const main=roots.find(w=>samePath(w.realPath,mainRoot))?.worktree,topic=roots.find(w=>samePath(w.realPath,topicRoot))?.worktree;
 assert.ok(main,JSON.stringify({root,rootLookup,worktrees:roots.map(w=>({path:w.worktree.path,realPath:w.realPath}))}));assert.equal(main.workingTree,'clean');assert.equal(main.changeCount,0);assert.equal(await fs.readFile(path.join(root,'local-private.txt'),'utf8'),'preserve outside Git status\n');
 assert.ok(topic);assert.equal(topic.head,await git(other,['rev-parse','HEAD']).then(b=>b.toString().trim()));assert.equal(topic.workingTree,'dirty',JSON.stringify(topic));assert.equal(topic.changeCount,2);assert.deepEqual(topic.tracking,{ref:'origin/topic',ahead:1,behind:0});
 assert.equal(view.changes.length,0);
});
