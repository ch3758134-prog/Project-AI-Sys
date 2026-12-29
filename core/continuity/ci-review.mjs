// Read-only self-check. The CI job cannot authorize publication or owner acceptance.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync,execFileSync} from 'node:child_process';
import {base,work,frozenTools,pairedTrials} from './paired-trials.mjs';
import {JOURNAL} from '../workflow/git.mjs';
import {json,sha,stamp} from '../workflow/state.mjs';

const git=(...args)=>execFileSync('git',args,{maxBuffer:4194304});
const candidate=git('rev-parse','HEAD').toString().trim();
assert.equal(candidate,process.env.GITHUB_SHA);
const managed=spawnSync(process.execPath,['--test','--test-reporter=spec','core/continuity/d4.test.mjs','core/continuity/d4-auth.test.mjs'],{
  env:{...process.env,NO_COLOR:'1'},timeout:240000,maxBuffer:2097152});
if(managed.error)throw managed.error;
process.stdout.write(managed.stdout);process.stderr.write(managed.stderr);
assert.equal(managed.status,0);
const tests=['core/continuity/intake.test.mjs','core/continuity/lab.test.mjs','core/evidence/check.test.mjs','core/evidence/gate.test.mjs'];
const issued=stamp();
const run=spawnSync(process.execPath,['--test','--test-reporter=spec',...tests],{
  env:{...process.env,NO_COLOR:'1'},timeout:600000,maxBuffer:2097152});
if(run.error)throw run.error;
process.stdout.write(run.stdout);process.stderr.write(run.stderr);
assert.equal(run.status,0);
const proof=run.stdout.toString('utf8');
const bytes=git('show',base+':'+JOURNAL);
const entries=JSON.parse(bytes).entries;
const contract=entries.find(e=>e.id===work).command.requirements.split('PAIS_DESIGN_CONTRACT_V1:')[1];
const expires=new Date(Date.parse(entries.at(-1).at)+JSON.parse(contract).budget.totalMinutes*60000).toISOString();
if(!git('show',candidate+':'+JOURNAL).equals(bytes)||Date.parse(issued)>=Date.parse(expires)){
  console.log('R4_SELF regression only, outside original assignment');process.exit(0);
}
for(const [key,n] of Object.entries({tests:31,pass:31,fail:0,cancelled:0,skipped:0,todo:0}))
  assert.ok(proof.split(/\r?\n/).some(line=>line.trim()==='ℹ '+key+' '+n),'incomplete test report '+key);
const tmp=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'r4-review-')));
try{
  const stable=await frozenTools(tmp),{gate}=stable;
  const pairs=pairedTrials(stable,candidate,expires,tmp);
  const copy=path.join(tmp,'copy'),dir=path.join(tmp,'evidence');
  git('clone','--quiet','--no-local','--no-checkout','--single-branch','-b','main',process.cwd(),copy);
  const repo='ch3758134-prog/Project-AI-Sys',actor='PAIS-MGR';
  git('-C',copy,'remote','set-url','origin','https://github.com/'+repo+'.git');
  fs.mkdirSync(dir);
  const put=(name,data)=>{fs.writeFileSync(path.join(dir,name),data);return sha(data);};
  const verifier=sha(json(tests.map(f=>[f,sha(git('show',candidate+':'+f))])));
  const policy={repo,ref:'refs/heads/main',work,actor,base,candidate,contract:sha(contract),
    epoch:1,attempt:Number(process.env.GITHUB_RUN_ATTEMPT),issued,expires,
    inputs:sha(json([pairs,candidate,process.version,process.platform,process.env.GITHUB_RUN_ID])),
    required:[{type:'simulation',verifier,count:31}]};
  const a={schema:'pais/review/1',policy,journal:put('journal.json',bytes),records:{}};
  const runGate=mode=>gate(mode,copy,dir,put('authority.json',json(a)),actor,candidate);
  const {seal}=runGate('seal');
  const record={seal,type:'simulation',verifier,source:'Actions '+process.env.GITHUB_RUN_ID+' '+process.platform,
    ended:stamp(),exit:run.status,passed:31,failed:0,skipped:0,original:put('simulation.proof',run.stdout)};
  a.records.simulation=put('simulation.json',json(record));
  const result=runGate('review');
  assert.ok(result.reviewEligible&&!result.formalSyncAuthorized);
  assert.equal(result.candidate,candidate);
  assert.equal(result.state,'active');
  put('simulation.proof','replaced');
  assert.throws(()=>runGate('review'),/original mismatch/);
  console.log('R4_SELF '+JSON.stringify({...result,alteredProofRejected:true}));
}finally{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5});}
