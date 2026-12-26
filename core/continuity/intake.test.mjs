import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sha} from '../workflow/state.mjs';
import {context,bind} from './repository.mjs';
import {locations,allowUnmanagedLab} from './intake.mjs';
import {preview,observe} from './preview.mjs';
import {begin,store,review} from './progress.mjs';
import {save,handoff,install,reconcile} from './save.mjs';

const [primary,alt,nested]=locations,repo='example/meter',ref='refs/heads/main';
const empty={schema:'project-ai-sys/management/1',projectId:'meter',name:'Meter',source:{repo,ref:'main'},entries:[]};
const buf=j=>Buffer.from(JSON.stringify(j));
const base={repo,ref,oid:'a'.repeat(40),files:Object.fromEntries(locations.map(n=>[n,null]))};
const see=(f,opt={})=>observe({...base,...opt,files:{...base.files,...f}});
const cli=fileURLToPath(new URL('./pais.mjs',import.meta.url));
function git(root,...args){
  return execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe'],
    env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TEMP:process.env.TEMP,
      GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:path.join(root,'.empty-config'),GIT_CONFIG_COUNT:'1',
      GIT_CONFIG_KEY_0:'core.autocrlf',GIT_CONFIG_VALUE_0:'false',
      GIT_AUTHOR_NAME:'Trial',GIT_AUTHOR_EMAIL:'test@example.org',GIT_COMMITTER_NAME:'Trial',
      GIT_COMMITTER_EMAIL:'test@example.org'}}).trim();
}
function put(root,name,text){
  fs.mkdirSync(path.dirname(path.join(root,name)),{recursive:true});
  fs.writeFileSync(path.join(root,name),text);
}
function fixture(t,source){
  const tmp=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'intake ')));
  t.after(()=>fs.rmSync(tmp,{force:true,recursive:true,maxRetries:5}));
  const a=path.join(tmp,'work'),url=path.join(tmp,'remote.git');
  git(tmp,'init','-q','--bare','-b','main',url);git(tmp,'init','-q','-b','main',a);
  const cmd=(...args)=>git(a,...args);
  const commit=()=>{cmd('add','.');cmd('commit','-qm','intake');return cmd('rev-parse','HEAD');};
  cmd('remote','add','origin',url);put(a,'WORK.md','old work\n');put(a,'.gitignore','ignored\n');
  if(source)put(a,source,buf(empty));
  const oid=commit();cmd('push','origin','main');
  const p={schema:'pais/continuity/1',transport:'lab',url,ref,repo,account:null,product:'meter',work:'trial',
    mode:'develop',paths:['WORK.md','docs/'],until:new Date(Date.now()+600000).toISOString(),entry:'WORK.md',temporary:true};
  const c=context(a);
  return {a,c,p,tmp,cmd,commit,oid,url};
}

test('Q01 fixed locations, collisions and explicit selection never fall through',()=>{
  for(const n of locations){
    const x=see({[n]:buf(empty)});
    assert.equal(x.management.kind,n===primary?'canonical':'alternate');
    assert.equal(x.management.lifecycle,'draft');assert.equal(x.writeAuthorized,false);
  }
  assert.equal(see({[alt]:buf(empty),[primary]:buf(empty)}).management.kind,'ambiguous');
  assert.equal(see({[primary]:buf(empty)},{explicit:nested}).management.kind,'explicit-missing');
  assert.equal(see({[alt]:buf(empty)},{repo:'another/meter'}).management.kind,'source-mismatch');
  assert.equal(observe({...base,files:{}}).writeAuthorized,false);
  const bad={...empty,entries:[{id:'e',at:'now',actor:{role:'executor',name:'test'},command:{kind:'reviseWork'}}]};
  assert.equal(see({[alt]:buf(bad)}).management.kind,'incompatible');
  assert.equal(see({[alt]:Buffer.from('{')}).management.kind,'incompatible');
});
test('Q02 original draft escape is closed and cannot be hidden by removing its file',t=>{
  const {a,c,p,cmd,commit,oid}=fixture(t,alt);bind(c,p);
  assert.throws(()=>begin(c,p,oid),/work-no-longer-active/);
  fs.unlinkSync(path.join(a,alt));const next=commit();cmd('push','origin','main');
  assert.throws(()=>begin(c,p,next),/management-removed/);
});
test('Q03 entry alone cannot grant GitHub rights, explicit bare trial still works',t=>{
  const {c,p,oid}=fixture(t);bind(c,p);
  assert.throws(()=>allowUnmanagedLab(c,{...p,transport:'github'},oid),/explicit-lab-only/);
  assert.equal(begin(c,p,oid).base,oid);
  assert.equal(see({}).management.kind,'not-found-at-known-paths');
});
test('Q04 new source, revert, real hook, handoff, review and independent reconciliation',t=>{
  const {a,c,p,tmp,oid,url,cmd,commit}=fixture(t);bind(c,p);begin(c,p,oid);install(c);
  put(a,alt,buf(empty));put(a,'WORK.md','change\n');
  assert.throws(()=>handoff(c,p,'new',['WORK.md']),/local-management-changed/);
  commit();fs.unlinkSync(path.join(a,alt));const latest=commit();
  assert.throws(()=>save(c,p,oid,latest),/management-changed/);
  assert.throws(()=>cmd('push','origin','main'),/management-changed/);
  assert.equal(git(url,'rev-parse','main'),oid);
  const other=path.join(tmp,'other');git(tmp,'clone','-q','--no-local',a,other);
  git(other,'push',url,'main');
  store(c,'intent',{id:'receipt',work:p.work,old:oid,oid:latest,ref:p.ref,closed:false});
  assert.equal(reconcile(c,p).outcome,'confirmed');
  assert.throws(()=>review(c,p,'submit',tmp,tmp,'0'.repeat(64),'trial',latest),/management-changed/);
});
test('Q05 stale success, retry, different product ref and workflow cannot substitute',()=>{
  const job={...base,workflow:'suite',run:1,attempt:1,status:'completed',conclusion:'success'};
  const stale=[{...job,oid:'b'.repeat(40)},{...job,ref:'refs/heads/motor'},{...job,workflow:'other'}];
  assert.equal(see({},{requiredWorkflow:'suite',runs:stale}).verification,'unknown');
  assert.equal(see({},{requiredWorkflow:'suite',runs:[job,{...job,attempt:2,status:'queued'}]}).verification.state,'queued');
  assert.equal(see({[alt]:buf({...empty,source:{repo,ref:'management'}})},
    {sourceRef:'refs/heads/management'}).next,'compare-management-and-code');
});

test('Q06/Q07 unbound preview preserves original files, credentials, hooks and branch identity',t=>{
  const {a,c,cmd,tmp,oid}=fixture(t,alt);
  cmd('remote','set-url','origin','git@github.com:example/meter.git');
  cmd('branch','management');
  put(a,'WORK.md','staged\n');cmd('add','WORK.md');put(a,'WORK.md','dirty\n');
  put(a,'new','local');put(a,'ignored','private');put(a,'.git/hooks/pre-push','original');
  const snapshot=()=>[cmd('show-ref'),...['.git/config','.git/index','.git/HEAD','.git/hooks/pre-push',
    'WORK.md','ignored','new'].map(n=>sha(fs.readFileSync(path.join(a,n))))];
  const before=snapshot(),x=JSON.parse(execFileSync(process.execPath,[cli,'preview',a,'--json'],{encoding:'utf8'}));
  assert.equal(x.management.kind,'alternate');assert.equal(x.repo,repo);
  assert.deepEqual(x.changes,{staged:1,modified:1,ignored:1,untracked:1,conflict:0});
  assert.equal(x.saved,'unknown');assert.equal(x.bound,false);assert.equal(x.hookPresent,true);
  assert.equal(x.writeAuthorized,false);assert.equal(x.oid,oid);
  assert.equal(preview(a,{sourceRef:'refs/heads/management',explicit:alt}).management.kind,'source-mismatch');
  assert.equal(preview(a,{sourceRef:'refs/heads/missing',explicit:alt}).next,'management-ref-unavailable');
  assert.equal(preview(a,{explicit:nested}).management.kind,'explicit-missing');
  assert.deepEqual(snapshot(),before);assert.equal(fs.existsSync(c.dir),false);
  assert.equal(preview(tmp).local,'no-local-git-root');
  const linked=path.join(tmp,'linked');cmd('worktree','add','-q','--detach',linked,oid);
  assert.equal(preview(linked).local,'linked-or-unsupported');
  cmd('branch','-m','master');
  assert.equal(preview(a).management.kind,'source-mismatch');
  cmd('config','core.hooksPath',tmp);assert.equal(preview(a).local,'limited');
  const shallow=path.join(tmp,'shallow');git(tmp,'clone','-q','--no-local','--depth','1',a,shallow);
  assert.equal(preview(shallow).local,'limited');
});
