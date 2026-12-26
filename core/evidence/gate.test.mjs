import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {gate} from './gate.mjs';
import {sha,json} from '../workflow/state.mjs';
import {append} from '../../desktop/src/shared/management.ts';

const root=fileURLToPath(new URL('../../',import.meta.url));
const work='r2-closure-20261226',actor='PAIS-MGR';
const original=JSON.parse(fs.readFileSync(path.join(root,'project/PROJECT_MANAGEMENT.json')));
const start=original.entries.findIndex(e=>e.id===work+'-start');
assert.ok(start>0);
const journal={...original,entries:original.entries.slice(0,start+1)};
const marker='PAIS_DESIGN_CONTRACT_V1:';
const contract=j=>j.entries.find(x=>x.id===work).command.requirements.split(marker)[1];
const time=Date.parse(journal.entries.at(-1).at);
const iso=n=>new Date(time+n).toISOString();
const submit=version=>({version,reference:'https://github.com/'+journal.source.repo+'/commit/'+version});
const transition=(j,action,extra={},id=work)=>append(j,j.entries.length,{
  id:'fixture-'+j.entries.length,at:iso(500),actor:{name:actor,role:'manager'},
  command:{kind:'transition',id,action,note:'fixture',...extra}});
function fixture(t,kinds=['build']){
  const temp=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'r2-')));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true,maxRetries:3}));
  const repo=path.join(temp,'target'),dir=path.join(temp,'reviewer');
  fs.mkdirSync(repo);fs.mkdirSync(dir);
  const run=(...args)=>execFileSync('git',args,{cwd:repo,encoding:'utf8',env:{
    PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TEMP:process.env.TEMP,
    HOME:temp,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:path.join(temp,'none'),
    GIT_AUTHOR_NAME:'Fixture',GIT_AUTHOR_EMAIL:'fixture@example.org',
    GIT_COMMITTER_NAME:'Fixture',GIT_COMMITTER_EMAIL:'fixture@example.org'}}).trim();
  const put=(name,data)=>{const f=path.join(repo,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,data);};
  const save=(name,data)=>{fs.writeFileSync(path.join(dir,name),data);return sha(data);};
  const commit=()=>{run('add','-A');run('commit','-qm','fixture');return run('rev-parse','HEAD');};
  run('init','-q','-b','main');run('config','core.autocrlf','false');
  run('remote','add','origin','https://github.com/'+journal.source.repo+'.git');
  for(const f of JSON.parse(contract(journal)).designFiles)put(f.path,fs.readFileSync(path.join(root,f.path)));
  put('.gitignore','ignored\n');put('core/evidence/data.txt','initial');
  const base=commit();
  const p={repo:journal.source.repo,ref:'refs/heads/main',work,actor,base,candidate:base,
    contract:sha(contract(journal)),epoch:1,attempt:1,issued:iso(0),expires:iso(60000),
    inputs:sha('sdk and fixtures'),required:kinds.map(type=>({type,verifier:sha(type),count:1}))};
  const a={schema:'pais/review/1',policy:p,journal:'',records:{}};
  const use=j=>{a.journal=save('journal.json',json(j));};
  use(journal);
  const pin=()=>save('authority.json',json(a));
  const check=(mode='review',who=actor,target=p.candidate,now=time+1000)=>gate(mode,repo,dir,pin(),who,target,now);
  const cli=(mode,trust=pin())=>{
    const result=spawnSync(process.execPath,[path.join(root,'core/evidence/gate.mjs'),mode,repo,dir,trust,actor,p.candidate],{encoding:'utf8'});
    return [result.status,JSON.parse(result.stdout)];
  };
  const change=(name='core/evidence/data.txt',data='v2')=>{put(name,data);p.candidate=commit();};
  const record=(type,edit={})=>{
    const original=save(type+'.proof','external fixture '+type);
    const e={seal:a.seal,type,verifier:sha(type),source:'test-only',ended:iso(500),
      exit:0,passed:1,failed:0,skipped:0,original,...edit};
    a.records[type]=save(type+'.json',json(e));
  };
  const collect=()=>{
    a.records={};
    const {seal}=check('seal');
    Object.defineProperty(a,'seal',{value:seal,configurable:true});
    kinds.forEach(type=>record(type));return seal;
  };
  return {a,p,run,repo,dir,put,save,commit,use,check,pin,cli,change,record,collect};
}

test('V05 assigned only, frozen contract and independent authority',t=>{
  const f=fixture(t),j=structuredClone(journal);j.entries.pop();f.use(j);
  assert.equal(f.check('begin').reviewEligible,false);
  assert.throws(()=>f.check('begin','other'),/authority/);
  assert.throws(()=>f.check('begin',actor,f.p.base,time+60000),/expired/);
  for(const edit of [
    x=>x.source.repo='wrong/repo',
    x=>x.entries.at(-3).command.approved=false,
    x=>x.entries.splice(-3,1),
    x=>x.entries.at(-2).command.dependsOn=['missing'],
    x=>x.entries.at(-2).command.requirements+=' '
  ]){const copy=structuredClone(j);edit(copy);f.use(copy);assert.throws(()=>f.check('begin'));}
  for(const edit of [c=>c.designDecisionId='missing',c=>c.budget.totalMinutes=0,
    c=>c.designFiles[0].sha256=sha('wrong'),c=>c.designFiles[0].path='missing.md',
    c=>c.allowedPaths=['../**'],c=>c.reviewChecks.pop()]){
    const copy=structuredClone(j),c=JSON.parse(contract(copy));edit(c);
    copy.entries.at(-2).command.requirements=marker+JSON.stringify(c);
    f.p.contract=sha(contract(copy));f.use(copy);assert.throws(()=>f.check('begin'));
  }
  f.p.contract=sha(contract(journal));f.use(journal);
  assert.throws(()=>f.check('begin'),/not eligible/);
  assert.throws(()=>transition(journal,'start'));
  assert.equal(f.cli('sync')[0],2);
  f.save('authority.json','{}');assert.equal(f.cli('review','0'.repeat(64))[0],3);
});

test('V06 Git object seal leaves staged, dirty, ignored and untracked bytes intact',t=>{
  const f=fixture(t);f.change();
  const file='core/evidence/data.txt';
  f.put(file,'staged');f.run('add',file);f.put(file,'dirty');f.put('ignored','ignored');f.put('new','new');
  const snap=()=>[f.run('show-ref'),f.run('rev-parse','HEAD'),...['.git/config','.git/index',file,'ignored','new']
    .map(x=>sha(fs.readFileSync(path.join(f.repo,x))))];
  const before=snap(),seal=f.check('seal');
  assert.equal(seal.tree,f.run('rev-parse','HEAD^{tree}'));assert.deepEqual(before,snap());
  assert.throws(()=>f.check('seal',actor,f.p.base),/target/);
  f.run('branch','-m','other');assert.throws(()=>f.check('seal'),/checkout/);
  f.run('branch','-m','main');f.run('remote','set-url','origin','https://github.com/example/other.git');
  assert.throws(()=>f.check('seal'),/checkout/);
});
test('V06 intermediate violation survives revert, Git link and split history rejected',t=>{
  const f=fixture(t);f.change('outside','wrong');
  f.run('rm','-q','outside');f.change();assert.throws(()=>f.check('seal'),/scope/);
  const other=f.p.candidate;
  f.run('checkout','-q','-B','main',f.p.base);f.change('core/evidence/data.txt','branch');
  const base=f.p.base;f.p.base=other;assert.throws(()=>f.check('seal'),/divergent/);f.p.base=base;
  const link=f.run('hash-object','-w','core/evidence/data.txt');
  f.run('update-index','--add','--cacheinfo','120000,'+link+',core/evidence/symlink');
  f.run('commit','-qm','link');f.p.candidate=f.run('rev-parse','HEAD');
  assert.throws(()=>f.check('seal'),/unsafe/);
});

test('V07 all four kinds required, originals pinned; hardware is a fixture only',t=>{
  const f=fixture(t,['research','build','simulation','hardware']);f.change();f.collect();
  assert.equal(f.check().refs.length,4);
  delete f.a.records.hardware;assert.throws(()=>f.check(),/fields/);
  for(const patch of [{skipped:1},{failed:1},{passed:0},{exit:2},{ended:iso(-1)},{ended:iso(5000)},
    {verifier:sha('other')},{type:'simulation'},{seal:sha('other')}]){
    f.record('hardware',patch);assert.throws(()=>f.check(),/evidence|checks/);
  }
  f.record('hardware');f.save('hardware.proof','replacement');assert.throws(()=>f.check(),/original/);
  f.save('hardware.json','{}');assert.throws(()=>f.check(),/unapproved/);
  f.record('hardware');f.p.inputs=sha('drift');assert.throws(()=>f.check(),/identity/);
});
test('V08 explicit retry, M2 submission reference, revoked prerequisites and return',t=>{
  const f=fixture(t);f.change();
  const first=f.collect();f.record('build',{exit:1});assert.throws(()=>f.check(),/failed/);
  f.p.attempt++;assert.throws(()=>f.check(),/identity/);
  assert.notEqual(f.collect(),first);
  const result=f.check();assert.equal(result.reviewEligible,true);assert.equal(result.formalSyncAuthorized,false);
  assert.deepEqual(f.check(),result);
  f.use(transition(journal,'submit',submit(f.p.base)));assert.throws(()=>f.check(),/submission/);
  const j=transition(journal,'submit',submit(f.p.candidate));f.use(j);
  assert.equal(f.check().submission,submit(f.p.candidate).reference);
  f.use(transition(j,'return'));assert.throws(()=>f.check(),/not eligible/);
  const accepted=transition(j,'reviewAccept');f.use(accepted);assert.equal(f.check().state,'accepted');
  f.use(transition(accepted,'reopen',{},'r2-evidence-20261226'));assert.throws(()=>f.check(),/prerequisite/);
  f.use(transition(journal,'block'));assert.throws(()=>f.check(),/not eligible/);
  f.use(journal);f.change('core/evidence/data.txt','next');assert.throws(()=>f.check(),/identity/);
});
test('V08 actual CLI restarts, changed files and expired or missing authority fail closed',t=>{
  const f=fixture(t);f.change();
  const now=Date.now(),fresh=structuredClone(journal);
  fresh.entries.at(-1).at=new Date(now-5000).toISOString();f.use(fresh);
  f.p.issued=fresh.entries.at(-1).at;f.p.expires=new Date(now+120000).toISOString();
  const {seal}=gate('seal',f.repo,f.dir,f.pin(),actor,f.p.candidate);
  f.record('build',{seal,ended:new Date(now).toISOString()});
  const first=f.cli('review');assert.equal(first[0],0,JSON.stringify(first));assert.deepEqual(f.cli('review'),first);
  const trusted=f.pin();f.record('build',{seal,ended:new Date(now).toISOString(),passed:2});f.pin();
  assert.equal(f.cli('review',trusted)[0],3);
  f.p.expires=new Date(now-1).toISOString();assert.equal(f.cli('review')[0],3);
  fs.unlinkSync(path.join(f.dir,'journal.json'));
  f.p.expires=new Date(now+120000).toISOString();assert.equal(f.cli('review')[0],4);
});
