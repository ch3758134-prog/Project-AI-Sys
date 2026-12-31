// GitHub REST transport. No token in argv, remote URL, disk or diagnostic output.
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {executable} from '../core/workflow/git.mjs';
import {check,validId} from '../core/continuity/repository.mjs';
import {fullSha,strictJson} from '../core/workflow/state.mjs';
import {repository} from '../core/methods/release.mjs';

export function transport(login){
  check(validId(login),'invalid-login');
  const env={GH_PROMPT_DISABLED:'1'};
  for(const k of ['Path','PATH','HOME','APPDATA','USERPROFILE','SystemRoot','LOCALAPPDATA','XDG_CONFIG_HOME','HTTPS_PROXY','NO_PROXY'])
    if(process.env[k])env[k]=process.env[k];
  const r=spawnSync(executable('gh'),['auth','token','--hostname','github.com','--user',login],
    {env,encoding:'utf8',windowsHide:true,timeout:20000,maxBuffer:8192});
  check(r.status===0&&r.stdout.trim(),'credential-unavailable');
  const headers={'User-Agent':'Project-AI-Sys-deployment',Accept:'application/vnd.github+json',
    Authorization:'Bearer '+r.stdout.trim(),'Content-Type':'application/json'};
  return async (endpoint,method='GET',body)=>{
    check(/^\/(?:user$|user\/repos$|repos\/)/.test(endpoint)&&!endpoint.includes('..'),'endpoint');
    const res=await fetch('https://api.github.com'+endpoint,{method,headers,redirect:'error',
      signal:AbortSignal.timeout(15000),body:body?JSON.stringify(body):undefined});
    if(!res.ok)throw Object.assign(new Error('github'),{status:res.status,reason:'github-'+res.status});
    const chunks=[];let n=0;
    for await(const c of res.body){n+=c.length;check(n<=8388608,'response-limit');chunks.push(c);}
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  };
}
export const hubName='Project-AI-Sys-Private';
export async function account(api,login,id){
  check(validId(login)&&!login.includes('..')&&Number.isSafeInteger(id)&&id>0,'identity');
  const me=await api('/user');check(me.id===id&&me.login===login,'identity');
}
export async function hub(api,login,id,repoId,create=false){
  await account(api,login,id);
  const name=login+'/'+hubName,base='/repos/'+name;
  let info;
  try{info=await api(base);}catch(e){
    if(e.status!==404||!create||repoId)throw e;
    // No auto retries on a write with unknown outcome.
    info=await api('/user/repos','POST',{name:hubName,private:true,auto_init:true,has_wiki:false,has_projects:false});
    repoId=info.id;
  }
  check(!(create&&!repoId),'existing-vault-use-restore');
  check(info.id===repoId&&info.full_name===name&&info.owner?.id===id&&info.private===true
    &&!info.fork&&!info.archived&&info.default_branch==='main','wrong-private-repository');
  return info.id;
}
const blob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
function decode(obj){
  check(obj.encoding==='base64'&&fullSha(obj.sha)&&typeof obj.content==='string','invalid-object');
  const b=Buffer.from(obj.content,'base64');
  check(b.length<950000&&blob(b)===obj.sha,'object-digest');
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b);
}
export function vault(api,identity){
  const {login,account:id,repoId}=identity,base='/repos/'+login+'/'+hubName;
  const verify=()=>hub(api,login,id,repoId);
  const url=key=>{
    check(/^(?:release|receipts\/[0-9a-f]{64})\.json$/.test(key),'invalid-location');
    return base+'/contents/'+key;
  };
  const read=async key=>{
    await verify();
    let v;
    try{v=await api(url(key)+'?ref=main');}
    catch(e){if(e.status===404)return null;throw e;}
    check(v.type==='file'&&v.path===key&&!v.target&&!v.submodule_git_url,'wrong-object');
    return {value:strictJson(decode(v)),sha:v.sha};
  };
  const put=async(key,value,expected)=>{
    const bytes=Buffer.from(JSON.stringify(value)+'\n');
    check(bytes.length<900000,'file-limit');
    const prior=await read(key);
    if(prior?.sha===blob(bytes))return prior;
    check((prior?.sha??null)===expected&&(!prior||key==='release.json'),'conflict');
    await verify();
    try{await api(url(key),'PUT',{message:key==='release.json'?'Save approved deployment':'Preserve work selection',
      content:bytes.toString('base64'),branch:'main',...(expected?{sha:expected}:{})});}
    catch{/* Verify before deciding if a transport failure means the write failed. */}
    const receipt=await read(key);
    check(receipt?.sha===blob(bytes),'write-unconfirmed');
    return receipt;
  };
  return {read,put};
}
export async function publicSource(api,commit,paths){
  check(fullSha(commit),'commit');
  const base='/repos/'+repository,meta=await api(base);
  check(meta.id===1478730581&&meta.full_name===repository&&meta.private===false,'public-identity');
  const tree=await api(base+'/git/trees/'+commit+'?recursive=1');
  check(tree.truncated===false,'truncated');
  const out={};
  for(const p of paths){
    const list=tree.tree.filter(x=>x.path===p),x=list[0];
    check(list.length===1&&x.type==='blob'&&x.mode==='100644'&&fullSha(x.sha)&&x.size<=524288,'invalid-file');
    const v=await api(base+'/git/blobs/'+x.sha);
    check(v.sha===x.sha,'object-changed');
    out[p]=decode(v);
  }
  return out;
}
