// A throwaway local exercise. No credentials, user directories or network targets as inputs.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {append} from '../../desktop/src/shared/management.ts';
import {executable} from '../workflow/git.mjs';
import {check} from './repository.mjs';
import {manager,receive} from './managed.mjs';
import {sha,stamp} from '../workflow/state.mjs';

export function git(cwd,...args){
  const env={GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null',
    GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0'};
  for(const k of ['PATH','Path','SystemRoot','WINDIR','TEMP','TMPDIR'])if(process.env[k])env[k]=process.env[k];
  return execFileSync(executable('git'),['-c','user.name=Lab','-c','user.email=lab@example.invalid',
    '-c','core.autocrlf=false',...args],{cwd,windowsHide:true,timeout:20000,encoding:'utf8',env,stdio:'pipe'}).trim();
}
export function change(a,file,bytes){
  fs.mkdirSync(path.dirname(path.join(a,file)),{recursive:true});
  fs.writeFileSync(path.join(a,file),bytes);
  git(a,'add','--',file);git(a,'commit','-qm','Update '+file);
  return git(a,'rev-parse','HEAD');
}
// Git can mark loose objects read-only on Windows. Only ever clean the directory
// created by this lab. Never follow a link or change a hard-linked object.
function eraseLab(tmp){
  check(path.basename(tmp).startsWith('D4 lab ')&&path.relative(fs.realpathSync.native(os.tmpdir()),path.dirname(tmp))==='','lab-location');
  function erase(name){
    const st=fs.lstatSync(name);
    if(st.isSymbolicLink()){fs.unlinkSync(name);return;}
    if(st.isDirectory()){
      for(const part of fs.readdirSync(name))erase(path.join(name,part));
      fs.rmdirSync(name);
    }else{
      if(process.platform==='win32'&&st.nlink===1&&!(st.mode&0o200))fs.chmodSync(name,0o600);
      fs.unlinkSync(name);
    }
  }
  let failure;
  for(let i=0;i<6;i++){
    try{
      if(fs.lstatSync(tmp,{throwIfNoEntry:false}))erase(tmp);
      check(!fs.existsSync(tmp),'lab-remains');return;
    }catch(e){
      failure=e;
      if(!['EPERM','EBUSY','ENOTEMPTY','EACCES'].includes(e.code))break;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,100*(i+1));
    }
  }
  const cause=String(failure?.code||failure?.name||'error').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,24);
  check(false,'lab-cleanup-'+cause);
}
export function fixture(){
  const tmp=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'D4 lab ')));
  try{
  const a=path.join(tmp,'A'),url=path.join(tmp,'private.git'),repo='demo/isolated',ref='refs/heads/main',work='increment';
  git(tmp,'init','--template=','--bare','-qb','main',url);
  git(tmp,'init','--template=','-qb','main',a);
  git(a,'remote','add','origin',url);
  let j={schema:'project-ai-sys/management/1',projectId:'example',name:'Isolated meter',source:{repo,ref:'main'},entries:[]};
  const add=(id,command)=>{j=append(j,j.entries.length,{id,at:stamp(),actor:{name:'Lab',role:'owner'},command});};
  add('def',{kind:'define',purpose:'meter',scope:'isolated',success:'read back',owner:'Lab',constraints:'temporary'});
  add('goal',{kind:'goal',title:'meter',expected:'read',conditions:['read'],dependsOn:[]});
  add('go',{kind:'lifecycle',target:'active',note:'temporary'});
  add('plan',{kind:'decision',title:'Meter',note:'source only'});
  add('approve',{kind:'resolve',id:'plan',approved:true,note:'isolated'});
  const design='Render the meter. No devices.\n';
  const spec={schema:'pais/design-contract/1',workId:work,goalId:'goal',designDecisionId:'plan',
    repository:{host:'github.com',fullName:repo,ref},startWhen:{kind:'explicit-authorization'},
    classification:'structural',reviewChecks:Array.from({length:9},(_,i)=>'D0'+(i+1)),
    budget:{totalMinutes:60},allowedPaths:['src/**','docs/**'],designFiles:[{path:'DESIGN.md',sha256:sha(design)}]};
  add(work,{kind:'work',goalId:'goal',title:'Meter',requirements:'PAIS_DESIGN_CONTRACT_V1:'+JSON.stringify(spec),
    expected:'read',completion:'verify',dependsOn:[]});
  add('start',{kind:'assign',id:work,responsible:'Lab',boundary:'isolated',start:true});
  fs.mkdirSync(path.join(a,'project'));
  fs.writeFileSync(path.join(a,'project','PROJECT_MANAGEMENT.json'),JSON.stringify(j,null,2)+'\n');
  fs.writeFileSync(path.join(a,'DESIGN.md'),design);git(a,'add','.');
  const base=change(a,'src/meter.txt','1\n');
  git(a,'push','-q','origin','main');
  const p={product:'meter',repo,ref,work,base,url,private:true,paths:['src/','docs/'],effectsApproved:true,direct:true,
    account:{id:'11',login:'alpha',repoId:'51',ownerId:'11'},until:new Date(Date.now()+1800000).toISOString(),limit:20};
  const tip=()=>git(url,'rev-parse',ref);
  const connect=()=>({identify:async()=>tip()});
  return {tmp,a,url,p,base,tip,connect,clean:()=>eraseLab(tmp)};
  }catch(e){eraseLab(tmp);throw e;}
}
export async function exercise(){
  let stage='init',lab;
  try{
    lab=fixture();
    const {tmp,a,p,base,tip,connect,clean}=lab;
    stage='create';
    const host=manager(tmp,p,connect);
    stage='enable';await host.enable(a,base);
    stage='commit';const head=change(a,'src/meter.txt','2\n');
    fs.writeFileSync(path.join(a,'remain.txt'),'local');
    let blocked=false;
    try{git(a,'push','origin','main');}catch(e){blocked=String(e.stderr).includes('Protected copy');}
    check(blocked&&tip()===base,'push-not-blocked');
    stage='save';const sent=await host.save(a,head);
    check(sent.state==='confirmed'&&sent.remaining===1&&tip()===head,'wrong-receipt');
    stage='receive';const copy=await receive(tmp,p,connect,head);
    check(copy.head===head&&!fs.existsSync(path.join(copy.root,'remain.txt')),'wrong-copy');
    stage='detach';await host.detach(a);
    const result={state:'lab-ok',blocked,base,head,remaining:sent.remaining,received:copy.head,formalSyncAuthorized:false};
    stage='cleanup';lab=undefined;clean();
    return {...result,cleaned:true};
  }catch(e){
    if(e.reason)throw e;
    const type=String(e.code||e.name||'error').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,20);
    const line=String(e.stack||'').match(/sync-worker\.cjs:(\d+):/);
    check(false,'lab-'+stage+'-'+type+(line?'-'+line[1]:''));
  }finally{lab?.clean();}
}
