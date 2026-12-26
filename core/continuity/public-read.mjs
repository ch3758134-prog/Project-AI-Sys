// Only reads the public management repository. Never pushes or changes the runner checkout.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {context,bind,state} from './repository.mjs';
import {status} from './progress.mjs';

const repo='ch3758134-prog/Project-AI-Sys',url='https://github.com/'+repo+'.git';
const tmp=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'r3-public-')));
const archive=fileURLToPath(new URL('../../',import.meta.url));
try{
  const root=path.join(tmp,'reader');
  execFileSync('git',['clone','--quiet','--no-local','--single-branch','-b','main',archive,root]);
  execFileSync('git',['remote','set-url','origin',url],{cwd:root});
  const c=context(root);
  const policy={schema:'pais/continuity/1',transport:'public',url,repo,account:null,ref:'refs/heads/main',
    product:'management',work:'r3-continuity-20261226',entry:'project/STATUS.md',mode:'observe',
    temporary:false,until:new Date(Date.now()+600000).toISOString(),paths:['project/STATUS.md']};
  bind(c,policy);
  const first=status(c,state(c),true);
  const second=status(context(root),policy,false);
  assert.equal(first.remote.management.accepted?.candidate,'361a9b2eac5bc0cd8fbc290413ac56b83d72193c');
  assert.equal(first.remote.management.accepted.event,'r3-continuity-20261226-accept');
  assert.equal(first.remote.management.accepted.packageVerified,false);
  assert.ok(first.remote.management.events>=175);
  assert.notEqual(first.remote.oid,first.remote.management.accepted.candidate);
  assert.deepEqual(first.remote,second.remote);
  assert.equal(second.saved,'unknown');
  assert.equal(first.formalSyncAuthorized,false);
  console.log('R4_LIVE '+JSON.stringify({observed:first.remote.oid,events:first.remote.management.events,
    accepted:first.remote.management.accepted.candidate,offline:second.saved,access:'public-read'}));
}finally{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5});}
