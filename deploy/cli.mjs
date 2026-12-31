import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {check} from '../core/continuity/repository.mjs';
import {strictJson,exists,canonical} from '../core/workflow/state.mjs';
import {privateHome} from '../core/entry/hint.mjs';
import {transport} from './registry.mjs';
import {approved} from '../core/entry/source.mjs';
import {createPublicKey} from 'node:crypto';
import {active,settings} from './release.mjs';
import {locked,restore,enroll,publish,pull,audit,workAt} from './service.mjs';

function mkdirOutsideGit(dir){
  let p=dir;
  while(!exists(p))p=path.dirname(p);
  privateHome(p);
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  return privateHome(dir);
}
export function discovery(home,launcher,scopes=[]){
  const base=mkdirOutsideGit(path.join(home,'.agents','skills'));
  const folder=path.join(base,'project-work-resume-local');
  const dest=path.join(folder,'SKILL.md');
  const body=fs.readFileSync(new URL('./local.md',import.meta.url),'utf8').replaceAll('@@CLI@@',()=>launcher)+scopes.map(r=>'\n- '+r.repo+' @ '+r.ref+' → '+r.product).join('')+'\n';
  if(exists(folder)){
    privateHome(folder);
    check(exists(dest)&&fs.readFileSync(canonical(dest),'utf8')===body,'existing-discovery-preserved');
    return 'current';
  }
  fs.mkdirSync(folder,{mode:0o700});
  fs.writeFileSync(dest,body,{flag:'wx',mode:0o600});
  return 'installed';
}
async function main(){
  const [mode,...args]=process.argv.slice(2);
  const initial=['init','restore'].includes(mode);
  const dir=path.join(process.platform==='win32'?process.env.LOCALAPPDATA:os.homedir(),'Project-AI-Sys-Managed');
  check(path.isAbsolute(dir),'private-root');
  if(initial)mkdirOutsideGit(dir);
  else privateHome(dir);
  return locked(dir,async()=>{
    if(initial){
      const [login,id,a,b,c]=args;
      check(args.length===5,'installation-arguments');
      const api=transport(login);
      const result=mode==='init'?await enroll(dir,api,{login,id:Number(id),commit:a,digest:b,recipe:c}):
        await restore(dir,api,{login,id:Number(id),repoId:Number(a),fingerprint:b,floor:Number(c)});
      // Never let a downloaded release replace the installer or the discovery text.
      const {trust,v}=active(dir);
      const scopes=v.approvals.map(a=>approved(a,createPublicKey(trust.projectKey)));
      return {...result,discovery:discovery(os.homedir(),fileURLToPath(import.meta.url),scopes)};
    }
    const {trust}=settings(dir),offline=mode==='offline';
    const api=offline?null:transport(trust.login);
    if(mode==='update')return pull(dir,api);
    if(mode==='verify')return audit(dir,api);
    if(mode==='publish')return publish(dir,api,args[0],args.slice(1));
    if(mode==='resume'){
      check(args.length===3,'original-work-required');
      return workAt(dir,api,{cwd:process.cwd(),product:args[0],resume:{id:args[1],revision:args[2]}});
    }
    check(['locate','work','offline','share'].includes(mode),'mode');
    const work=mode==='locate'?undefined:strictJson(fs.readFileSync(0,'utf8').replace(/^\uFEFF/,''));
    return workAt(dir,api,{cwd:process.cwd(),product:args[0],expectedDigest:args[1],work,offline,share:mode==='share'});
  });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{console.log(JSON.stringify(await main()));}
  catch(e){console.log(JSON.stringify({reason:e.reason??'unavailable',writeAuthorized:false}));process.exitCode=1;}
}
