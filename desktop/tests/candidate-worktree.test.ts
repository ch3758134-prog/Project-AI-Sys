import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {inspectCandidateTree,prepareCandidateWorktree,prepareFixedWorktree} from '../src/main/candidate-worktree.ts';
import type {GitRunner} from '../src/main/candidate-worktree.ts';
const exec=promisify(execFile);
const run:GitRunner=async(root,args,limit=8*1024*1024,timeout=30000)=>(await exec('git',['-C',root,...args],{encoding:'buffer',maxBuffer:limit,timeout})).stdout;
const cmd=async(root:string,...args:string[])=>(await run(root,args)).toString('utf8').trimEnd();
async function fixture(t:import('node:test').TestContext){
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-candidate-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
    const root=path.join(dir,'daily'),parent=path.join(dir,'verify');await fs.mkdir(root);await fs.mkdir(parent);
    await cmd(root,'init','-b','formal');await cmd(root,'config','user.name','Test');await cmd(root,'config','user.email','test@example.invalid');await cmd(root,'config','commit.gpgsign','false');await cmd(root,'config','core.autocrlf','false');
    await fs.writeFile(path.join(root,'main.c'),'old\n');await cmd(root,'add','.');await cmd(root,'commit','-m','base');const base=await cmd(root,'rev-parse','HEAD');
    await cmd(root,'switch','-c','candidate');await fs.writeFile(path.join(root,'main.c'),'candidate\n');await fs.writeFile(path.join(root,'extra.h'),'extra\n');await cmd(root,'add','.');await cmd(root,'commit','-m','candidate');const target=await cmd(root,'rev-parse','HEAD');
    await cmd(root,'update-ref','refs/pais/candidates/candidate',target);await cmd(root,'switch','formal');
    return {root,parent,base,target,engine:{id:'e',name:'Test',root,repo:'owner/repo',candidateBranch:'candidate',entry:''}};
}
test('exact candidate can be prepared without changing dirty source files, index or branch',async t=>{
    const {root,parent,base,target,engine}=await fixture(t);
    await fs.writeFile(path.join(root,'main.c'),'local edit\n');await cmd(root,'add','main.c');await fs.writeFile(path.join(root,'untracked'),'keep');
    const index=await fs.readFile(path.join(root,'.git','index')),status=await cmd(root,'status','--porcelain');
    const result=await prepareCandidateWorktree(engine,parent,target,run);
    assert.equal(result.sha,target);assert.equal(await cmd(result.root,'rev-parse','HEAD'),target);assert.equal(await cmd(result.root,'rev-parse','--abbrev-ref','HEAD'),'HEAD');
    assert.equal(await fs.readFile(path.join(result.root,'main.c'),'utf8'),'candidate\n');assert.equal(await fs.readFile(path.join(root,'main.c'),'utf8'),'local edit\n');
    assert.equal(await cmd(root,'rev-parse','HEAD'),base);assert.equal(await cmd(root,'rev-parse','--abbrev-ref','HEAD'),'formal');assert.deepEqual(await fs.readFile(path.join(root,'.git','index')),index);assert.equal(await cmd(root,'status','--porcelain'),status);
    assert.equal(await fs.readFile(path.join(root,'untracked'),'utf8'),'keep');
});
test('stale target and nested checkout are refused before writing a copy',async t=>{
    const {root,parent,base,target,engine}=await fixture(t);
    await assert.rejects(prepareCandidateWorktree(engine,root,target,run),/目录之外/);
    await cmd(root,'update-ref','refs/pais/candidates/candidate',base);
    await assert.rejects(prepareCandidateWorktree(engine,parent,target,run),/候选已变化/);assert.deepEqual(await fs.readdir(parent),[]);
});
test('checkout disables configured required external filters',async t=>{
    const {root,parent,engine}=await fixture(t);await cmd(root,'switch','candidate');
    await fs.writeFile(path.join(root,'.gitattributes'),'main.c filter=probe\n');await cmd(root,'add','.gitattributes');await cmd(root,'commit','-m','filter attribute');const target=await cmd(root,'rev-parse','HEAD');
    await cmd(root,'update-ref','refs/pais/candidates/candidate',target);await cmd(root,'switch','formal');
    await cmd(root,'config','filter.probe.smudge','git pais-invalid-filter-command');await cmd(root,'config','filter.probe.required','true');
    const result=await prepareCandidateWorktree(engine,parent,target,run);assert.equal(await fs.readFile(path.join(result.root,'main.c'),'utf8'),'candidate\n');
    assert.equal(await cmd(root,'config','filter.probe.required'),'true');
});
test('special tree objects and incompatible Windows names are rejected',()=>{
    const sha='a'.repeat(40),row=(p:string,mode='100644')=>mode+' blob '+sha+'\t'+p+'\0';
    assert.deepEqual(inspectCandidateTree(Buffer.from(row('src/main.c')+row('docs/资料.md'))),['src/main.c','docs/资料.md']);
    for(const raw of [row('bad','120000'),row('a','160000'),row('../outside'),row('src/NUL.txt'),row('src/file.'),row('SRC/a')+row('src/b'),row('.GIT/config')])assert.throws(()=>inspectCandidateTree(Buffer.from(raw)));
});

test('arbitrary selected commit can be checked out without a candidate branch',async t=>{
 const {root,parent,base,target,engine}=await fixture(t);
 await fs.writeFile(path.join(root,'main.c'),'keep local\n');
 const result=await prepareFixedWorktree({...engine,candidateBranch:''},parent,target,run);
 assert.equal(await cmd(result.root,'rev-parse','HEAD'),target);
 assert.equal(await cmd(root,'rev-parse','HEAD'),base);
 assert.equal(await fs.readFile(path.join(root,'main.c'),'utf8'),'keep local\n');
});

test('candidate verifier rejects replacement refs even when HEAD and tracked status appear correct',async t=>{
 const {root,parent}=await fixture(t);
 const scripts=path.join(root,'desktop','scripts');await fs.mkdir(scripts,{recursive:true});
 const script=path.join(scripts,'verify-candidate.mjs');
 await fs.copyFile(new URL('../scripts/verify-candidate.mjs',import.meta.url),script);
 await fs.writeFile(path.join(scripts,'check-env.mjs'),'process.exitCode=1;\n');
 await cmd(root,'add','desktop');await cmd(root,'commit','-m','original verifier fixture');
 const original=await cmd(root,'rev-parse','HEAD');
 await fs.writeFile(path.join(root,'main.c'),'replacement content\n');
 await cmd(root,'add','main.c');await cmd(root,'commit','-m','replacement tree');
 const replacement=await cmd(root,'rev-parse','HEAD');
 await cmd(root,'replace',original,replacement);
 await cmd(root,'update-ref','HEAD',original,replacement);
 assert.equal(await cmd(root,'rev-parse','HEAD'),original);
 assert.equal(await cmd(root,'status','--porcelain=v1','--untracked-files=no'),'');
 assert.notEqual(await cmd(root,'--no-replace-objects','status','--porcelain=v1','--untracked-files=no'),'');
 await assert.rejects(exec(process.execPath,[script,original],{cwd:root,env:{...process.env,TEMP:parent,TMP:parent,TMPDIR:parent}}),
  (e:unknown)=>e instanceof Error&&/Git replacement refs/.test(e.message));
 assert.equal(await cmd(root,'rev-parse','refs/replace/'+original),replacement);
 assert.equal(await fs.readFile(path.join(root,'main.c'),'utf8'),'replacement content\n');
});

test('candidate verifier refuses untracked and ignored inputs without deleting them',async t=>{
 const {root,parent}=await fixture(t);
 const desktop=path.join(root,'desktop'),scripts=path.join(desktop,'scripts');
 await fs.mkdir(scripts,{recursive:true});
 const script=path.join(scripts,'verify-candidate.mjs');
 await fs.copyFile(new URL('../scripts/verify-candidate.mjs',import.meta.url),script);
 // Deliberately fail the next phase. This tests the real CLI source guard
 // without installing dependencies or running a pretend product build.
 const envScript=path.join(scripts,'check-env.mjs');
 await fs.writeFile(envScript,'process.exitCode=1;\n');
 await fs.writeFile(path.join(desktop,'.gitignore'),'*.local\nnode_modules/\ndist/\nout/\nrelease-candidate/\n');
 await cmd(root,'add','desktop');await cmd(root,'commit','-m','verifier fixture');
 const head=await cmd(root,'rev-parse','HEAD');
 const reject=async(pattern:RegExp)=>{
  await assert.rejects(exec(process.execPath,[script,head],{cwd:root,env:{...process.env,TEMP:parent,TMP:parent,TMPDIR:parent}}),
   (e:unknown)=>e instanceof Error&&pattern.test(e.message));
 };
 // Dependency and build output directories are allowed.
 for(const name of ['node_modules','dist','out','release-candidate']){
  await fs.mkdir(path.join(desktop,name));await fs.writeFile(path.join(desktop,name,'generated'),'output');
 }
 await reject(/Environment check failed/);
 for(const relative of ['desktop/extra.test.ts','desktop/.env.local','untracked-research.md']){
  const file=path.join(root,relative);await fs.writeFile(file,'retain this local input');
  await reject(/Untracked verification inputs exist/);
  assert.equal(await fs.readFile(file,'utf8'),'retain this local input');
  await fs.unlink(file);
 }
 await cmd(root,'update-index','--assume-unchanged','desktop/scripts/check-env.mjs');
 await fs.writeFile(envScript,'process.exitCode=0;\n');
 await reject(/assume-unchanged or skip-worktree/);
 assert.equal(await fs.readFile(envScript,'utf8'),'process.exitCode=0;\n');
 assert.equal(await cmd(root,'rev-parse','HEAD'),head);
});

test('candidate verifier binds Git checks to the physical repository that npm will build',async t=>{
 const {root,parent}=await fixture(t);
 const scripts=path.join(root,'desktop','scripts');await fs.mkdir(scripts,{recursive:true});
 const script=path.join(scripts,'verify-candidate.mjs');
 await fs.copyFile(new URL('../scripts/verify-candidate.mjs',import.meta.url),script);
 await fs.writeFile(path.join(scripts,'check-env.mjs'),'process.exitCode=1;\n');
 await cmd(root,'add','desktop');await cmd(root,'commit','-m','physical verifier fixture');
 const head=await cmd(root,'rev-parse','HEAD');
 // Keep both fixture checkouts on the same LF policy. A Windows global autocrlf
 // setting otherwise converts the clone to CRLF, which the original index
 // (core.autocrlf=false) then sees as modified when core.worktree redirects it.
 const clean=path.join(parent,'clean');await cmd(root,'clone','--no-local','-c','core.autocrlf=false',root,clean);
 assert.equal(await fs.readFile(path.join(clean,'main.c'),'utf8'),'old\n');
 assert.equal(await fs.readFile(path.join(clean,'desktop','scripts','check-env.mjs'),'utf8'),'process.exitCode=1;\n');
 const env={...process.env,TEMP:parent,TMP:parent,TMPDIR:parent};
 const invoke=(extra:Record<string,string>={})=>exec(process.execPath,[script,head],{cwd:root,env:{...env,...extra}});
 await assert.rejects(invoke(),(e:unknown)=>e instanceof Error&&/Environment check failed/.test(e.message));
 await fs.writeFile(path.join(root,'main.c'),'physical local change\n');
 const redirected={GIT_DIR:path.join(clean,'.git'),GIT_WORK_TREE:clean};
 const oldStatus=await exec('git',['-C',root,'--no-replace-objects','status','--porcelain=v1','--untracked-files=no'],{env:{...env,...redirected}});
 assert.equal(oldStatus.stdout.trim(),'');
 await assert.rejects(invoke(redirected),(e:unknown)=>e instanceof Error&&/Git repository environment overrides detected/.test(e.message));
 await assert.rejects(invoke({GIT_INDEX_FILE:path.join(clean,'.git','index')}),(e:unknown)=>e instanceof Error&&/Git repository environment overrides detected/.test(e.message));
 await cmd(root,'config','core.worktree',clean);
 try{
  assert.equal(await cmd(root,'status','--porcelain=v1','--untracked-files=no'),'');
  await assert.rejects(invoke(),(e:unknown)=>e instanceof Error&&/Git worktree root differs/.test(e.message));
  assert.equal(await cmd(root,'config','core.worktree'),clean);
 }finally{await cmd(root,'config','--unset','core.worktree');}
 assert.equal(await fs.readFile(path.join(root,'main.c'),'utf8'),'physical local change\n');
 assert.equal(await fs.readFile(path.join(clean,'main.c'),'utf8'),'old\n');
 assert.equal(await cmd(root,'rev-parse','HEAD'),head);
});
