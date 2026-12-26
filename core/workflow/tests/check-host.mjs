// Fingerprint the real hosted checkout and explicit disposable profile sentinels.
// No credentials, profile discovery, or file contents are printed.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const sha=b=>createHash('sha256').update(b).digest('hex');
const git=(...a)=>execFileSync('git',['--no-optional-locks',...a],{maxBuffer:16*1024*1024});
const out=path.join(process.env.RUNNER_TEMP,'r1-evidence');
const sentinels=['profile.json','github-bindings.json'].map(f=>path.join(process.env.RUNNER_TEMP,'r1-sentinel-'+f));
for(const p of sentinels)fs.writeFileSync(p,'{"fixture":"leave untouched"}\n',{flag:'wx'});
const snapshot=()=>{
  const files=git('ls-files','-z','--others','--exclude-standard').toString().split('\0').filter(Boolean);
  const ignored=git('ls-files','-z','--others','--ignored','--exclude-standard').toString().split('\0').filter(Boolean);
  const digest=paths=>sha(JSON.stringify(paths.sort().map(f=>[f,sha(fs.readFileSync(f))])));
  return {head:git('rev-parse','HEAD').toString().trim(),index:sha(fs.readFileSync('.git/index')),
    tracked:sha(git('diff','--no-ext-diff','--binary','HEAD')),untracked:digest(files),ignored:digest(ignored),
    config:sha(git('config','--list','--show-origin','-z')),sentinels:digest(sentinels)};
};
const before=snapshot();
const run=spawnSync(process.execPath,['--test','--test-reporter=spec','--test-concurrency=1','core/workflow/tests/*.test.mjs'],{stdio:'inherit',timeout:1200000});
const after=snapshot();
fs.writeFileSync(path.join(out,'checkout.json'),JSON.stringify({before,after},null,2));
assert.deepEqual(after,before);
console.log('CHECKOUT_UNCHANGED '+JSON.stringify(before));
if(run.error)throw run.error;
assert.equal(run.status,0);
