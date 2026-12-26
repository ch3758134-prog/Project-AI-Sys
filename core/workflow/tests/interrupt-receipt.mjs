// Test process only. Stop after the actual Git push and readback, immediately
// before publishing the local receipt. Never replace transport or validation.
import fs from 'node:fs';
import path from 'node:path';
import {read} from '../state.mjs';
import {remoteHead} from '../git.mjs';
const root=process.argv[2], candidate=process.argv[3];
const original=fs.renameSync;
fs.renameSync=function(from,to){
  if(to===path.join(root,'state','active.json') && fs.existsSync(path.join(root,'state','intent.json'))){
    const i=read(path.join(root,'state','intent.json'));
    if(i.operation==='submit'&&i.C===candidate&&remoteHead(root)===i.M)process.exit(86);
  }
  return original.call(fs,from,to);
};
const {submit}=await import('../workflow.mjs');
await submit(root,candidate);
throw Error('Interruption fixture did not fire');
