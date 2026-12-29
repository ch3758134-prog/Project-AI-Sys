import {refuseLegacy} from '../shared/managed-targets.ts';
import {githubFetch,githubStatus} from './github-transport.ts';
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {verifiedContentsJson} from './github-read.ts';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import type {Project} from '../shared/types.ts';
import {append,parseJournal,sameHistory} from '../shared/management.ts';
import {startLocalJournal,appendLocalCompound} from '../shared/local-batch.ts';
import type {LocalProjectSetup,LocalCompound} from '../shared/local-batch.ts';
import {journalLimits} from '../shared/management-capacity.ts';
import type {Command,Journal,Entry} from '../shared/management.ts';
import {validRepo,validBranch} from './git.ts';

export type PendingWrite={baseToken?:string;proposal:Journal};
export type ManagementView={operationId?:string;localLinks?:import('../shared/work-context.ts').WorkLink[];localPendingLinks?:import('../shared/work-context.ts').WorkLink[];localRelationError?:string;pending?:PendingWrite;conflict?:{entry:Entry;reason:string};state:'available'|'missing'|'failed';journal?:Journal;token?:string;error?:string;observedAt?:string};
const run=promisify(execFile);
const sha=/^[a-f0-9]{40}$/;
const limit=journalLimits.bytes;
export type ManagementTransport={credential:()=>Promise<string|undefined>;request:(endpoint:string,token?:string,body?:unknown)=>Promise<Response>};
export async function credential():Promise<string|undefined>{
 try{const r=await run('gh',['auth','token','--hostname','github.com','--no-refresh'],{timeout:5000,windowsHide:true,maxBuffer:8192});const t=r.stdout.trim();return t&&!/\s/.test(t)?t:undefined;}catch{return undefined;}
}
function target(p:Project):string{
 if(!validRepo(p.repo)||!validBranch(p.managementRef)||p.index!==''&&p.index.split('/').some(x=>!x||x==='.'||x==='..'||/[\\\x00-\x1f]/.test(x)))throw Error('共享项目配置无效');
 return [...p.index.split('/').slice(0,-1),'PROJECT_MANAGEMENT.json'].map(encodeURIComponent).join('/');
}
async function request(endpoint:string,token?:string,body?:unknown){
 const r=await githubFetch('https://api.github.com'+endpoint,{method:body===undefined?'GET':'PUT',headers:{Accept:'application/vnd.github+json','User-Agent':'Project-AI-Sys',...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)});
 return r;
}
export class ManagementStore{
 private readonly root:string;
 private readonly transport:ManagementTransport;
 constructor(root:string,transport:ManagementTransport={credential,request}){this.root=root;this.transport=transport;}
 private file(p:Project){if(!/^[A-Za-z0-9_-]{1,120}$/.test(p.id))throw Error('项目身份无效');return path.join(this.root,p.id+'.management.json');}
 private async cache(p:Project):Promise<ManagementView>{try{const v=JSON.parse(await fs.readFile(this.file(p),'utf8')) as ManagementView;if(!v||!['available','missing','failed'].includes(v.state)||v.state==='available'&&!v.journal||v.state==='missing'&&v.journal)throw Error('管理缓存格式无效，保留原文件');if(v.journal){v.journal=parseJournal(v.journal);this.identity(p,v.journal);if(typeof v.token!=='string'||!v.token)throw Error('管理缓存版本缺失');}if(v.pending){const n=v.pending;n.proposal=parseJournal(n.proposal);this.identity(p,n.proposal);if(!p.repo||n.baseToken!==v.token||n.proposal.entries.length!==(v.journal?.entries.length||0)+1||v.journal&&!sameHistory(v.journal,n.proposal))throw Error('待核对的共享操作无效，保留原文件');}return v;}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return {state:'missing'};throw e;}}
 private identity(p:Project,j:Journal){if(p.repo?j.source?.repo!==p.repo||j.source?.ref!==p.managementRef:!!j.source||j.projectId!==p.id)throw Error('管理记录与登记项目不符');}
 private async save(p:Project,v:ManagementView){await fs.mkdir(this.root,{recursive:true});const f=this.file(p),t=f+'.'+randomUUID()+'.tmp';try{await fs.writeFile(t,JSON.stringify(v,null,2),{flag:'wx'});await fs.rename(t,f);}finally{await fs.rm(t,{force:true});}return v;}
 private async remote(p:Project,token?:string,checkAlternatives=true,revision=p.managementRef):Promise<ManagementView>{
  // Resolve the commit before reading either object. A moving ref cannot bind
  // bytes from one revision to a tree observed at another.
  const branch=await this.transport.request('/repos/'+p.repo+'/commits/'+encodeURIComponent(revision),token);
  if(!branch.ok)throw Error('无法确认远端管理分支或权限（GitHub HTTP '+branch.status+'）'+(token?'':'。本机未检测到可用的 GitHub CLI 登录。私有仓库会以404隐藏无权访问和资源不存在。'));
  const commit=await branch.json() as {sha?:string;commit?:{tree?:{sha?:string}}};
  const fixed=commit.sha,treeSha=commit.commit?.tree?.sha;
  if(!fixed||!sha.test(fixed)||sha.test(revision)&&fixed!==revision||!treeSha||!sha.test(treeSha))throw Error('无法核对仓库实际管理入口及固定版本');
  const endpoint='/repos/'+p.repo+'/contents/'+target(p),r=await this.transport.request(endpoint+'?ref='+fixed,token);
  if(!r.ok&&r.status!==404)throw Error(githubStatus(r.status));
  const result=await this.transport.request('/repos/'+p.repo+'/git/trees/'+treeSha+'?recursive=1',token);
  if(!result.ok)throw Error('无法核对仓库实际管理入口：'+githubStatus(result.status));
  const tree=await result.json() as {tree?:{path:string;type:string;mode?:string;sha?:string}[];truncated?:boolean};
  if(!Array.isArray(tree.tree)||tree.truncated!==false||tree.tree.some(f=>!f||typeof f.path!=='string'||!f.path))throw Error('仓库目录未完整核对，不能确认管理记录');
  const registered=target(p).split('/').map(decodeURIComponent).join('/');
  const matches=tree.tree.filter(f=>f.path===registered);
  const other=tree.tree.filter(f=>f.path!==registered&&/(?:^|\/)PROJECT_MANAGEMENT\.json$/.test(f.path));
  const parentConflict=tree.tree.some(f=>registered.startsWith(f.path+'/')&&(f.type!=='tree'||f.mode!==undefined&&f.mode!=='040000'));
  if(r.status===404){
   if(matches.length||parentConflict)throw Error('登记管理入口或其父路径仍存在冲突对象，不能确认无管理记录：'+registered);
   if(checkAlternatives&&other.length)throw Error('登记位置无管理记录，但仓库存在实际管理文件或同名对象：'+other.map(f=>f.path).join('、')+'。请核对并修正项目知识入口，禁止重复建立管理记录。');
   return {state:'missing',observedAt:new Date().toISOString()};
  }
  const observed=verifiedContentsJson(await r.json(),limit,'管理记录');
  const entry=matches[0];
  if(matches.length!==1||parentConflict||entry.type!=='blob'||!['100644','100755'].includes(entry.mode||'')||entry.sha!==observed.token)throw Error('登记管理入口与固定文件树身份不一致，拒绝作为正式管理记录：'+registered);
  if(checkAlternatives&&other.length)throw Error('仓库存在其他正式管理同名对象：'+other.map(f=>f.path).join('、')+'。禁止使用歧义权威。');
  const journal=parseJournal(observed.raw);this.identity(p,journal);
  return {state:'available',journal,token:observed.token,observedAt:new Date().toISOString()};
 }
 /** Verify a local registration correction without creating or moving any remote record. */
 async verifyEntryChange(p:Project,index:string,revision=p.managementRef):Promise<ManagementView>{
  const old=await this.cache(p);if(old.pending||old.conflict)throw Error('存在待核对操作或冲突，先保留原登记并解决');
  if(p.repo)refuseLegacy(p.repo,'main');
  const auth=await this.transport.credential(),next={...p,index};
  // Both locations must be compared at one immutable revision, not two branch observations.
  if(!sha.test(revision)){
   const commit=await this.transport.request('/repos/'+p.repo+'/commits/'+encodeURIComponent(revision),auth);
   if(!commit.ok)throw Error('无法固定管理入口核对版本：'+githubStatus(commit.status));
   const fixed=(await commit.json() as {sha?:string}).sha;
   if(!fixed||!sha.test(fixed))throw Error('无法固定管理入口核对版本');
   revision=fixed;
  }
  if(target(p)!==target(next)){const current=await this.remote(p,auth,false,revision);if(current.journal)throw Error('原位置仍有正式管理记录，不允许切换至另一权威');}
  const candidate=await this.remote(next,auth,true,revision);
  if(old.journal&&(!candidate.journal||!sameHistory(old.journal,candidate.journal)))throw Error('候选正式历史与本机既有历史不一致，保留原登记');
  return candidate;
 }
 /** Save the proposal before PUT; refresh never performs a network mutation. */
 private async reconcile(p:Project,old:ManagementView,next:ManagementView):Promise<ManagementView>{
  if(old.journal&&(!next.journal||!sameHistory(old.journal,next.journal)))throw Error('远端历史删除或改写，保留已知记录，不自动接受');
  if(!old.pending)return this.save(p,{...next,conflict:old.conflict});
  const pending=old.pending;
  if(next.journal&&sameHistory(pending.proposal,next.journal))return this.save(p,{...next,conflict:old.conflict});
  if(next.token!==pending.baseToken)return this.save(p,{...next,conflict:{entry:pending.proposal.entries.at(-1)!,reason:'原操作未进入当前远端历史；已取得其他更新，请重新审查后决定。'},error:'共享操作冲突，已保留原操作供核对。'});
  return this.save(p,{...next,state:'failed',pending,conflict:old.conflict,error:'上次共享写入尚未确认。可刷新核对，或明确重试同一操作；不会创建第二条事件。'});
 }
 async read(p:Project,refresh:boolean):Promise<ManagementView>{
  const old=await this.cache(p);if(!p.repo||!refresh)return old;
  try{refuseLegacy(p.repo,'main');return await this.reconcile(p,old,await this.remote(p,await this.transport.credential()));}
  catch(e){const failed:ManagementView={...old,state:'failed',error:String(e)};try{return await this.save(p,failed);}catch{return {...failed,error:failed.error+'；本机缓存状态未能保存'};}}
 }
 private async writePending(p:Project,old:ManagementView,auth:string,retry:boolean):Promise<ManagementView>{
  const pending=old.pending;if(!pending)throw Error('没有待核对操作');
  refuseLegacy(p.repo,p.managementRef);
  const proposal=pending.proposal,e=proposal.entries.at(-1)!;
  const endpoint='/repos/'+p.repo+'/contents/'+target(p);
  let problem='',definite=false;
  try{
   const response=await this.transport.request(endpoint,auth,{message:'Project management: '+e.command.kind+' '+e.id,content:Buffer.from(JSON.stringify(proposal,null,2)+'\n').toString('base64'),branch:p.managementRef,...(pending.baseToken?{sha:pending.baseToken}:{})});
   if(!response.ok){problem='GitHub HTTP '+response.status;definite=[400,401,403,404,409,422].includes(response.status);}
  }catch{problem='共享写入结果尚未确定';}
  let observed:ManagementView;
  try{observed=await this.remote(p,auth);}catch{return this.save(p,{...old,state:'failed',error:(problem||'写后回读失败')+'；待核对操作已保存，刷新或重试同一操作。'});}
  if(!retry&&definite&&observed.token===pending.baseToken&&!(observed.journal&&sameHistory(proposal,observed.journal))){
   return this.save(p,{...observed,conflict:old.conflict,error:problem+'；未写入。'});
  }
  return this.reconcile(p,old,observed);
 }
 async retry(p:Project,confirm:(detail:string)=>Promise<boolean>):Promise<ManagementView>{
  const old=await this.cache(p);if(!p.repo||!old.pending)throw Error('没有待核对的共享操作');
  if(p.repo)refuseLegacy(p.repo,'main');
  const auth=await this.transport.credential();if(!auth)throw Error('共享写入需要本机 GitHub CLI 已登录');
  const current=await this.reconcile(p,old,await this.remote(p,auth));
  if(!current.pending)return current;
  const e=current.pending.proposal.entries.at(-1)!;
  const u=await this.transport.request('/user',auth);if(!u.ok)throw Error('无法核对 GitHub 登录账号');const login=(await u.json() as {login?:string}).login;if(!login||e.actor.name!==login+'（本地操作者）')throw Error('当前 GitHub 账号与原操作不同，请切回原账号核对');
  if(!await confirm(p.repo+' / '+p.managementRef+'\n重试原操作 '+e.id+'，保留同一事件身份及原文件版本，不创建新的管理事件。'))return current;
  // Confirmation may outlive the unique-authority observation for either
  // initialization or append. Keep pending on failed observation; reconcile
  // against newly observed history before considering any repeated PUT.
  const rechecked=await this.reconcile(p,current,await this.remote(p,auth));
  if(!rechecked.pending)return rechecked;
  return this.writePending(p,rechecked,auth,true);
 }
 async startLocalProject(p:Project,setup:LocalProjectSetup):Promise<ManagementView>{
  if(p.repo)throw Error('共享项目不能使用本地快速建立');
  const old=await this.cache(p);if(old.state!=='missing'||old.journal||old.pending)throw Error('已有管理记录，请刷新');
  const next=startLocalJournal(p,setup,command=>({id:randomUUID(),at:new Date().toISOString(),actor:{name:'本地负责人',role:'owner'},command}));
  if(Buffer.byteLength(JSON.stringify(next,null,2)+'\n')>limit)throw Error('管理历史达到容量上限');
  const last=next.entries.at(-1)!;return this.save(p,{state:'available',journal:next,token:last.id,observedAt:last.at});
 }
 async change(p:Project,expected:number,expectedToken:string|undefined,command:Command,confirm:(detail:string)=>Promise<boolean>,beforeCommit?:(entry:Entry)=>Promise<void>,compound?:LocalCompound):Promise<ManagementView>{
  if(compound!==undefined&&(p.repo||!['start','accept'].includes(compound)))throw Error('组合操作仅限本地项目');
  if(p.repo)refuseLegacy(p.repo,'main');
  const old=await this.cache(p),auth=p.repo?await this.transport.credential():undefined;
  if(old.pending)throw Error('存在待核对的共享写入，请先刷新或重试原操作');
  if(p.repo&&!auth)throw Error('共享写入需要本机 GitHub CLI 已登录；可复制操作请求交给网页 AI。');
  const current=p.repo?await this.remote(p,auth):old;
  if(old.journal&&(!current.journal||!sameHistory(old.journal,current.journal)))throw Error('共享历史冲突，禁止覆盖');
  if(current.token!==expectedToken||expected!==(current.journal?.entries.length||0))throw Error('管理记录已变化，请刷新后操作');
  const journal:Journal=current.journal||{schema:'project-ai-sys/management/1',projectId:p.repo?'project-'+randomUUID():p.id,name:p.name,source:p.repo?{repo:p.repo,ref:p.managementRef}:undefined,entries:[]};
  let actor='本地负责人';
  if(p.repo){const u=await this.transport.request('/user',auth);if(!u.ok)throw Error('无法核对 GitHub 登录账号');const login=(await u.json() as {login?:string}).login;if(!login)throw Error('GitHub 账号无效');actor=login+'（本地操作者）';}
  const e:Entry={id:randomUUID(),at:new Date().toISOString(),actor:{name:actor,role:'owner'},command};
  const next=compound?appendLocalCompound(journal,expected,e,compound,command=>({id:randomUUID(),at:new Date().toISOString(),actor:e.actor,command})):append(journal,expected,e);
  const payload=JSON.stringify(next,null,2)+'\n';if(Buffer.byteLength(payload)>limit)throw Error('管理历史达到容量上限，请先导出并安排归档迁移');
  const labels:Record<Command['kind'],string>={enablePlanning:'启用滚动规划（旧版本不兼容）',checkpoint:'记录实际进展',priorities:'调整近期重点',define:'保存项目定义',goal:'维护目标及条件',focus:'调整近期目标',work:'建立工作',reviseWork:'调整工作',assign:'分配及授权',transition:'工作推进',evaluate:'条件评价',acceptGoal:'接受目标',decision:'提出决定',resolve:'处理决定',lifecycle:'项目状态变更'};
  if(p.repo&&!await confirm(p.repo+' / '+p.managementRef+'\nGitHub 登录账号：'+actor+'\n'+labels[command.kind]+' · 修订 '+expected+' → '+next.entries.length+'\n仅更新项目管理记录，不修改实际工程或 Issue。'))return current;
  await beforeCommit?.(e);
  if(!p.repo){const last=next.entries.at(-1)!;return this.save(p,{state:'available',journal:next,token:last.id,observedAt:last.at});}
  // A single-file CAS cannot detect a second authority created at another path
  // during confirmation, even when the existing registered blob is unchanged.
  // Recheck the complete authority immediately before staging every shared write.
  // This does not make the subsequent PUT a branch-wide atomic CAS.
  const rechecked=await this.remote(p,auth);
  if(rechecked.state!==current.state||rechecked.token!==current.token)throw Error('管理记录已变化，请刷新后操作');
  const pending=await this.save(p,{...current,conflict:old.conflict,state:'failed',pending:{baseToken:current.token,proposal:next},error:'共享操作待写后核对'});
  return this.writePending(p,pending,auth!,false);
 }
}
