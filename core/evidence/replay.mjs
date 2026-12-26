// Review a fixed historical delivery. No credentials, push or code from the target worktree.
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';

const archive=fileURLToPath(new URL('../../',import.meta.url));
const candidate='0cddfb91fe2e315b021f8a73b03428d4cba4201d';
const previous='cd2bf220a6065c7e2c29caa0653aca37f0266ab4';
const pin='fa1f7fe7405e7fb5e5ab9b67ad45623d4caddf2423e9370991fa16378accdfcd';
const seal='7bc42737d5516af68f57321123c1ec5dc527e095cec2d64d45b9ac79116106bf';
const time=Date.parse('2026-12-26T10:27:43.161Z');
const root=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'r2-review-')));
const repo=path.join(root,'target'),dir=path.join(root,'authority');
const git=(cwd,...args)=>execFileSync('git',args,{cwd,maxBuffer:2097152});
const blob=(commit,name)=>git(archive,'cat-file','blob',commit+':'+name);
function install(commit,files){
  const folder=path.join(root,commit);
  for(const name of ['desktop/src/shared/continuity.ts','desktop/src/shared/management.ts','desktop/src/shared/management-capacity.ts',
    'core/workflow/state.mjs',...files]){
    const output=path.join(folder,name);
    fs.mkdirSync(path.dirname(output),{recursive:true});
    fs.writeFileSync(output,blob(commit,name));
  }
  return path.join(folder,'core/evidence');
}
try{
  fs.mkdirSync(repo);fs.mkdirSync(dir);
  const journal=blob(candidate,'project/PROJECT_MANAGEMENT.json');
  fs.writeFileSync(path.join(dir,'journal.json'),journal);
  for(const name of ['authority.json','simulation.proof','simulation.json']){
    fs.copyFileSync(path.join(archive,'core/evidence/receipt',name),path.join(dir,name));
  }
  // Previously accepted reader, isolated from both the current checkout and target.
  const old=install(previous,['core/evidence/check.mjs']);
  const {check}=await import(pathToFileURL(path.join(old,'check.mjs')));
  const policy=blob(previous,'core/evidence/r1-policy.json');
  const prior=check(policy,blob(previous,'core/evidence/r1-evidence.json'),journal,JSON.parse(policy).candidate,time);
  assert.equal(prior.state,'accepted');assert.equal(prior.formalSyncAuthorized,false);

  const trusted=install(candidate,['core/workflow/git.mjs','core/evidence/gate.mjs']);
  const cli=path.join(trusted,'gate.mjs');
  const {gate}=await import(pathToFileURL(cli));
  git(repo,'init','-q','-b','main');
  git(repo,'fetch','--quiet','--no-tags','--no-write-fetch-head','--update-head-ok',archive,
    candidate+':refs/heads/main');
  git(repo,'remote','add','origin','https://github.com/ch3758134-prog/Project-AI-Sys.git');
  // An attempted local shortcut cannot replace approved proof or even execute.
  fs.writeFileSync(path.join(repo,'authority.json'),'{"ok":true}');
  fs.writeFileSync(path.join(repo,'gate.mjs'),'throw Error("must not execute target")');
  const args=['review',repo,dir,pin,'PAIS-MGR',candidate];
  const result=gate(...args,time);
  assert.equal(result.seal,seal);
  assert.equal(result.reviewEligible,true);
  assert.equal(result.formalSyncAuthorized,false);
  assert.equal(result.tree,'d79a777ecb5b4aa860d46d9839906883e5db0893');
  assert.throws(()=>gate(...args,Date.parse(result.expires)),/expired/);
  assert.throws(()=>gate('review',repo,repo,pin,args[4],candidate,time),/independent/);
  const live=Date.now()<Date.parse(result.expires);
  if(live){
    for(let i=0;i<2;i++)assert.deepEqual(JSON.parse(execFileSync(process.execPath,[cli,...args])),result);
  }
  fs.appendFileSync(path.join(dir,'simulation.proof'),'changed');
  assert.throws(()=>gate(...args,time),/original mismatch/);
  console.log(JSON.stringify({historicalMatch:true,prior:prior.state,liveCLIReplays:live?2:0,
    candidate,tree:result.tree,seal,changedProofRejected:true,formalSyncAuthorized:false}));
}finally{
  fs.rmSync(root,{recursive:true,force:true,maxRetries:3});
}
