import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {context,bind,state,verifyIdentity,transport} from './repository.mjs';
import {status,begin,local,store} from './progress.mjs';
import {sha,json} from '../workflow/state.mjs';

const project=fileURLToPath(new URL('../../',import.meta.url));
const cli=path.join(project,'core/continuity/pais.mjs');
function git(root,...args){
  return execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe'],
    env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TEMP:process.env.TEMP,
      GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:path.join(root,'.empty-config'),
      GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'core.autocrlf',GIT_CONFIG_VALUE_0:'false',
      GIT_AUTHOR_NAME:'Experiment',GIT_AUTHOR_EMAIL:'test@example.org',
      GIT_COMMITTER_NAME:'Experiment',GIT_COMMITTER_EMAIL:'test@example.org'}}).trim();
}
const put=(r,n,s)=>fs.writeFileSync(path.join(r,n),s);
function commit(r,name,content,title='progress'){
  put(r,name,content);git(r,'add','--',name);git(r,'commit','-qm',title);return git(r,'rev-parse','HEAD');
}
function lab(t,b='main',overrides={}){
  const tmp=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'r3 lab ')));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5}));
  const url=path.join(tmp,'remote.git'),a=path.join(tmp,'A');
  git(tmp,'init','-q','--bare','-b',b,url);
  git(tmp,'init','-q','-b',b,a);
  git(a,'remote','add','origin',url);
  put(a,'.gitignore','ignored\n');put(a,'meter.mjs','console.log(0)\n');git(a,'add','.');
  const base=commit(a,'WORK.md','Goal: decode two unsigned channels. Next: add little-endian fixture.\n','Start meter');
  git(a,'push','origin',b);
  const p={schema:'pais/continuity/1',transport:'lab',url,ref:'refs/heads/'+b,repo:'example/meter',
    account:null,product:'meter',work:'decode',mode:'develop',paths:['meter.mjs','WORK.md','tests/'],
    until:new Date(Date.now()+600000).toISOString(),entry:'WORK.md',temporary:false,...overrides};
  const c=context(a);bind(c,p);
  const clone=name=>{const d=path.join(tmp,name);git(tmp,'clone','-q','--no-local',url,d);return d;};
  const remote=()=>git(url,'rev-parse',p.ref);
  return {tmp,a,url,p,c,base,clone,remote};
}

test('P01 account and immutable repository ID must all match; no active login fallback',()=>{
  const identities=['101','202'].map((id,i)=>({account:{id,login:'u'+id,repoId:'3'+id,ownerId:id},repo:'u'+id+'/demo'}));
  for(const p of identities){
    const u={id:p.account.id,login:p.account.login};
    const repo={id:p.account.repoId,owner:{id:u.id},full_name:p.repo,permissions:{pull:true,push:true}};
    verifyIdentity(p,u,repo,true);
    assert.throws(()=>verifyIdentity(p,{...u,id:'other'},repo,true),/account/);
    for(const patch of [{id:1},{owner:{id:42}},{full_name:'wrong/name'},{archived:true},{permissions:{pull:true}}])
      assert.throws(()=>verifyIdentity(p,u,{...repo,...patch},true));
  }
});
test('P02/P05 local observations preserve staged, edited, untracked and ignored data',t=>{
  const {a,c,p,base,clone}=lab(t);
  put(a,'meter.mjs','stage');git(a,'add','meter.mjs');put(a,'meter.mjs','edited');put(a,'new','keep');put(a,'ignored','keep');
  const snap=()=>[git(a,'show-ref'),...['meter.mjs','new','ignored','.git/config','.git/index'].map(f=>sha(fs.readFileSync(path.join(a,f))))];
  const before=snap();
  assert.equal(status(c,p,false).saved,'unknown');
  const s=status(c,p,true);
  assert.deepEqual(s.changes,{staged:1,modified:1,untracked:1,ignored:1,conflict:0});assert.equal(s.saved,'partial');
  const b=clone('B');commit(b,'WORK.md','Next: invalid frames');git(b,'push','origin','main');
  assert.equal(status(c,p,true).next,'preserve-and-compare');
  assert.deepEqual(before,snap());assert.equal(c.head(),base);
});
test('P11/P12 master and product refs, no M2, repeated begin and offline context',t=>{
  for(const b of ['master','motor','experiment/example']){
    const {c,p,base}=lab(t,b);
    const o=status(c,state(c),true);
    assert.equal(o.ref,'refs/heads/'+b);assert.equal(o.remote.context,'read-entry');
    assert.equal(o.remote.management,null);assert.equal(begin(c,p,base).base,base);
    assert.throws(()=>begin(c,p,base),/already/);
    assert.throws(()=>begin(c,{...p,mode:'observe'},base),/read-only/);
    assert.throws(()=>begin(c,{...p,until:new Date(0).toISOString()},base),/expired/);
    store(c,'halt',{reason:'cancelled'});assert.throws(()=>begin(c,p,base),/stopped/);
  }
});
