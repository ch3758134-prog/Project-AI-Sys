// The caller supplies a read-only, account-scoped GET transport. Nothing in
// either the worktree or the returned workflow data supplies a request URL.
import {check} from '../continuity/repository.mjs';
import {fullSha} from '../workflow/state.mjs';

const positive=n=>Number.isSafeInteger(n)&&n>0;
export async function targetHead(read,target){
  const {repo,repoId,branch,login,userId}=target;
  check(/^[\w.-]+\/[\w.-]+$/.test(repo)&&!repo.includes('..')&&positive(repoId)&&
    /^[\w./-]+$/.test(branch)&&!branch.includes('..'),'identity');
  if(login){
    const me=await read('/user');
    check(positive(userId)&&me.id===userId&&me.login===login,'identity');
  }else check(login===''&&userId===null,'identity');
  const base='/repos/'+repo,info=await read(base);
  check(info.id===repoId&&info.full_name===repo&&(login||info.private===false),'identity');
  const ref=await read(base+'/git/ref/heads/'+branch);
  check(ref.ref==='refs/heads/'+branch&&ref.object?.type==='commit'&&fullSha(ref.object.sha),'ref');
  return ref.object.sha;
}

export async function attempt(read,target,spec){
  const {repo,repoId,branch,candidate}=target;
  const {run,number,workflow,jobs}=spec;
  check([run,number,workflow].every(positive)&&Array.isArray(jobs)&&jobs.length&&jobs.length<=500&&
    new Set(jobs.map(x=>x.id)).size===jobs.length&&jobs.every(x=>positive(x.id)&&typeof x.name==='string'&&
    Array.isArray(x.steps)&&x.steps.length&&x.steps.every(s=>typeof s==='string'&&s.length)),'requirements');
  const root='/repos/'+repo+'/actions/runs/'+run;
  const matches=r=>r.id===run&&r.run_attempt===number&&r.workflow_id===workflow&&r.repository?.id===repoId&&
    r.repository.full_name===repo&&r.head_repository?.id===repoId&&r.head_branch===branch&&r.head_sha===candidate;
  const path=root+'/attempts/'+number;
  const fixed=await read(path);
  check(matches(fixed)&&matches(await read(root)),'attempt');
  const seen=new Map();
  let total;
  for(let page=1;page<=5;page++){
    const data=await read(path+'/jobs?per_page=100&page='+page);
    total??=data.total_count;
    check(positive(total)&&total<=500&&total===data.total_count&&Array.isArray(data.jobs)&&
      data.jobs.length===Math.min(100,total-seen.size),'incomplete');
    for(const j of data.jobs){
      check(positive(j.id)&&!seen.has(j.id)&&j.run_id===run&&j.run_attempt===number&&j.head_sha===candidate,'mixed');
      seen.set(j.id,j);
    }
    if(seen.size===total)break;
  }
  const latest=await read(root);
  check(matches(latest)&&latest.status===fixed.status&&latest.conclusion===fixed.conclusion,'changed');
  const states=jobs.map(({id,name,steps})=>{
    const j=seen.get(id);
    if(!j||j.name!==name)return 'missing';
    if(j.conclusion==='skipped')return 'skipped';
    if(j.status!=='completed'||!j.steps?.length||['cancelled','timed_out','action_required'].includes(j.conclusion))return 'blocked';
    if(j.conclusion==='failure')return 'failed';
    if(j.conclusion!=='success')return 'unknown';
    return steps.every(s=>j.steps.filter(t=>t.name===s).length===1&&
      j.steps.some(t=>t.name===s&&t.status==='completed'&&t.conclusion==='success'))?'passed':'missing';
  });
  const result=states.includes('failed')?'failed':states.find(s=>s!=='passed')||
    (fixed.status==='completed'&&fixed.conclusion==='success'?'passed':'blocked');
  return {result,run,number,jobs:jobs.map((j,i)=>({id:j.id,result:states[i]}))};
}

import {spawnSync} from 'node:child_process';
import {executable} from '../workflow/git.mjs';
import {Buffer} from 'node:buffer';

function credential(login){
  if(!login)return '';
  const env={};
  for(const key of ['Path','PATH','HOME','APPDATA','USERPROFILE','SystemRoot','LOCALAPPDATA','XDG_CONFIG_HOME'])
    if(process.env[key])env[key]=process.env[key];
  const r=spawnSync(executable('gh'),['auth','token','--hostname','github.com','--user',login,'--no-refresh'],
    {env:{...env,GH_PROMPT_DISABLED:'1'},encoding:'utf8',windowsHide:true,timeout:5500,maxBuffer:8192});
  if(r.status!==0||!r.stdout.trim())throw Error('account');
  return r.stdout.trim();
}
export function reader(login){
  const token=credential(login);
  const read=async path=>{
    const headers={'Accept':'application/vnd.github+json','User-Agent':'Project-AI-Sys-read'};
    if(token)headers.Authorization='Bearer '+token;
    const r=await fetch('https://api.github.com'+path,{method:'GET',headers,redirect:'error',signal:AbortSignal.timeout(9000)});
    if(!r.ok||!r.body)throw Error('read');
    const chunks=[];let length=0;
    for await(const chunk of r.body){
      length+=chunk.length;
      if(length>8388608)throw Error('limit');
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  };
  return read;
}
