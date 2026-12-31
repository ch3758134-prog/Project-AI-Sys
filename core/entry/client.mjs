// A host-provisioned profile is outside all repositories. No chat text is read.
import path from 'node:path';
import {boundary} from './hint.mjs';
import {createPublicKey} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {reader} from '../evidence/attempt.mjs';
import {check} from '../continuity/repository.mjs';
import {read,canonical} from '../workflow/state.mjs';
import {approved,discover,matches} from './source.mjs';
import {connect} from './session.mjs';

const fail=reason=>({readOnly:true,writeAuthorized:false,formalSyncAuthorized:false,reason,methods:[]});
const inside=(root,p)=>{
  const d=path.relative(root,p);
  return !path.isAbsolute(d)&&d!=='..'&&!d.startsWith('..'+path.sep);
};
export function locate(profile,cwd,product){
  const local=cwd?discover(cwd):null;
  const projectKey=createPublicKey(profile.projectKey),releaseKey=createPublicKey(profile.releaseKey);
  const options=profile.entries.map(entry=>({...entry,route:approved(entry.approval,projectKey)}))
    .filter(x=>(!local||matches(x.route,local))&&(!product||x.route.product===product));
  check(options.length===1,'choose-scope');
  return {projectKey,releaseKey,entry:options[0],local};
}

export async function run(profile,dir,{cwd,product,id,phase,online=true,transport,channel,transfer}={}){
  try{
    const {entry,projectKey,releaseKey}=locate(profile,cwd,product);
    const work=entry.works?.filter(w=>!id||w.id===id);
    if(entry.works?.length&&work?.length!==1)return fail('choose-work');
    const active=work?.length===1?work[0]:undefined;
    // The host records eligibility for a genuinely new task. A chat command cannot grant that status.
    const request=active?{...active,phase:phase==='new'&&active.phase!=='new'?'resume':phase??active.phase}:null;
    const read=online&&entry.route.enabled?(transport??reader(entry.route.login)):null;
    const result=await connect({dir,approval:entry.approval,projectKey,releaseKey,read,cwd,work:request,request:{id},online,channel,transfer});
    if(!active&&work?.length&&result.summary)return {...fail('choose-work'),summary:result.summary};
    return result;
  }catch(e){return fail(e.reason??'unavailable');}
}

if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [mode,home,product,id,phase]=process.argv.slice(2);
  const event=['SessionStart','UserPromptSubmit'].includes(mode);
  let result=event?{}:fail('unavailable');
  try{
    const dir=canonical(home);
    check(path.isAbsolute(home)&&!inside(process.cwd(),dir),'private-home-required');
    if(event){
      result=boundary(dir,process.cwd(),mode);
    }else{
      check(['local','remote','offline'].includes(mode),'unknown-mode');
      const profile=read(path.join(dir,'profile.json'));
      result=await run(profile,dir,{cwd:mode==='remote'?undefined:process.cwd(),product,id,phase,online:mode!=='offline'});
      delete result.transfer; // explicit export through the verified host only
    }
  }catch{/* generic, non-blocking degradation */}
  console.log(JSON.stringify(result));
}

// Trusted programmatic host. A prompt is only a local nudge, never an implicit remote read.
// The caller invokes ResumeWork or BeginWork at a real task boundary, not on every message.
export async function onEvent(event,dir,options={}){
  try{
    if(event==='SessionStart'||event==='UserPromptSubmit')
      return boundary(dir,options.cwd,event);
    if(!['ResumeWork','BeginWork'].includes(event))return {};
    const profile=read(path.join(canonical(dir),'profile.json'));
    const result=await run(profile,dir,{...options,phase:event==='BeginWork'?'new':'resume'});
    delete result.transfer;
    return result;
  }catch{return fail('unavailable');}
}
