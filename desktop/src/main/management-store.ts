import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import type {Project} from '../shared/types.ts';
import {append,parseJournal,sameHistory} from '../shared/management.ts';
import type {Command,Journal,Entry} from '../shared/management.ts';
import {validRepo,validBranch} from './git.ts';

export type ManagementView={state:'available'|'missing'|'failed';journal?:Journal;token?:string;error?:string;observedAt?:string};
const run=promisify(execFile);
const sha=/^[a-f0-9]{40}$/;
const limit=900000;
async function credential():Promise<string|undefined>{
 try{const r=await run('gh',['auth','token','--hostname','github.com'],{timeout:5000,windowsHide:true,maxBuffer:8192});const t=r.stdout.trim();return t&&!/\s/.test(t)?t:undefined;}catch{return undefined;}
}
function target(p:Project):string{
 if(!validRepo(p.repo)||!validBranch(p.managementRef)||p.index.split('/').some(x=>!x||x==='.'||x==='..'||/[\\\x00-\x1f]/.test(x)))throw Error('共享项目配置无效');
 return [...p.index.split('/').slice(0,-1),'PROJECT_MANAGEMENT.json'].map(encodeURIComponent).join('/');
}
async function request(endpoint:string,token?:string,body?:unknown){
 const r=await fetch('https://api.github.com'+endpoint,{method:body===undefined?'GET':'PUT',headers:{Accept:'application/vnd.github+json','User-Agent':'Project-AI-Sys',...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)});
 return r;
}
export class ManagementStore{
 private readonly root:string;
 constructor(root:string){this.root=root;}
 private file(p:Project){if(!/^[A-Za-z0-9_-]{1,120}$/.test(p.id))throw Error('项目身份无效');return path.join(this.root,p.id+'.management.json');}
 private async cache(p:Project):Promise<ManagementView>{try{const v=JSON.parse(await fs.readFile(this.file(p),'utf8')) as ManagementView;if(v.journal){v.journal=parseJournal(v.journal);this.identity(p,v.journal);}return v;}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return {state:'missing'};throw e;}}
 private identity(p:Project,j:Journal){if(p.repo?j.source?.repo!==p.repo||j.source?.ref!==p.managementRef:!!j.source||j.projectId!==p.id)throw Error('管理记录与登记项目不符');}
 private async save(p:Project,v:ManagementView){await fs.mkdir(this.root,{recursive:true});const f=this.file(p),t=f+'.'+randomUUID()+'.tmp';try{await fs.writeFile(t,JSON.stringify(v,null,2),{flag:'wx'});await fs.rename(t,f);}finally{await fs.rm(t,{force:true});}return v;}
 private async remote(p:Project,token?:string):Promise<ManagementView>{
  const endpoint='/repos/'+p.repo+'/contents/'+target(p),r=await request(endpoint+'?ref='+encodeURIComponent(p.managementRef),token);
  if(r.status===404){const branch=await request('/repos/'+p.repo+'/commits/'+encodeURIComponent(p.managementRef),token);if(!branch.ok)throw Error('无法确认远端管理分支或权限');return {state:'missing',observedAt:new Date().toISOString()};}
  if(!r.ok)throw Error('GitHub HTTP '+r.status);
  const v=await r.json() as {sha:string;content:string;encoding:string;size:number};
  if(v.encoding!=='base64'||!sha.test(v.sha)||typeof v.content!=='string'||v.size>limit)throw Error('管理记录格式或大小无效');
  const bytes=Buffer.from(v.content,'base64');if(bytes.length>limit)throw Error('管理记录超过安全上限');
  const journal=parseJournal(JSON.parse(bytes.toString('utf8')));this.identity(p,journal);
  return {state:'available',journal,token:v.sha,observedAt:new Date().toISOString()};
 }
 async read(p:Project,refresh:boolean):Promise<ManagementView>{
  const old=await this.cache(p);if(!p.repo||!refresh)return old;
  try{const next=await this.remote(p,await credential());if(old.journal&&(!next.journal||!sameHistory(old.journal,next.journal)))throw Error('远端历史删除或改写，保留已知记录，不自动接受');
   return await this.save(p,next);
  }catch(e){const failed:ManagementView={...old,state:'failed',error:String(e)};try{return await this.save(p,failed);}catch{return {...failed,error:failed.error+'；本机缓存状态未能保存'};}}
 }
 async change(p:Project,expected:number,expectedToken:string|undefined,command:Command,confirm:(detail:string)=>Promise<boolean>):Promise<ManagementView>{
  const old=await this.cache(p),auth=p.repo?await credential():undefined;
  if(p.repo&&!auth)throw Error('共享写入需要本机 GitHub CLI 已登录；可复制操作请求交给网页 AI。');
  const current=p.repo?await this.remote(p,auth):old;
  if(old.journal&&(!current.journal||!sameHistory(old.journal,current.journal)))throw Error('共享历史冲突，禁止覆盖');
  if(current.token!==expectedToken||expected!==(current.journal?.entries.length||0))throw Error('管理记录已变化，请刷新后操作');
  const journal:Journal=current.journal||{schema:'project-ai-sys/management/1',projectId:p.repo?'project-'+randomUUID():p.id,name:p.name,source:p.repo?{repo:p.repo,ref:p.managementRef}:undefined,entries:[]};
  let actor='本地负责人';
  if(p.repo){const u=await request('/user',auth);if(!u.ok)throw Error('无法核对 GitHub 登录账号');const login=(await u.json() as {login?:string}).login;if(!login)throw Error('GitHub 账号无效');actor=login+'（本地操作者）';}
  const e:Entry={id:randomUUID(),at:new Date().toISOString(),actor:{name:actor,role:'owner'},command};
  const next=append(journal,expected,e);
  const payload=JSON.stringify(next,null,2)+'\n';if(Buffer.byteLength(payload)>limit)throw Error('管理历史达到容量上限，需先设计归档迁移');
  const labels:Record<Command['kind'],string>={enablePlanning:'启用滚动规划（旧版本不兼容）',checkpoint:'记录实际进展',priorities:'调整近期重点',define:'保存项目定义',goal:'维护目标及条件',focus:'调整近期目标',work:'建立工作',reviseWork:'调整工作',assign:'分配及授权',transition:'工作推进',evaluate:'条件评价',acceptGoal:'接受目标',decision:'提出决定',resolve:'处理决定',lifecycle:'项目状态变更'};
  if(p.repo&&!await confirm(p.repo+' / '+p.managementRef+'\nGitHub 登录账号：'+actor+'\n'+labels[command.kind]+' · 修订 '+expected+' → '+next.entries.length+'\n仅更新项目管理记录，不修改实际工程或 Issue。'))return current;
  if(!p.repo)return this.save(p,{state:'available',journal:next,token:e.id,observedAt:e.at});
  const endpoint='/repos/'+p.repo+'/contents/'+target(p);
  let problem='';
  try{const response=await request(endpoint,auth,{message:'Project management: '+command.kind+' '+e.id,content:Buffer.from(payload).toString('base64'),branch:p.managementRef,...(current.token?{sha:current.token}:{})});if(!response.ok)problem='GitHub HTTP '+response.status;}catch{problem='共享写入结果尚未确定';}
  // Verify whether the actual remote journal contains the exact event; never retry by blind overwrite.
  const observed=await this.remote(p,auth).catch(()=>null);
  if(observed?.journal&&sameHistory(next,observed.journal))return this.save(p,observed);
  throw Error((problem||'远端回读未确认写入')+'；请刷新核对，勿重复提交。');
 }
}
