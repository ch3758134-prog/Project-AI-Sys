import {githubFetch,githubStatus} from './github-transport.ts';
import {verifiedContentsJson} from './github-read.ts';
import {parseProjectView} from '../shared/project-view.ts';
import type {ProjectView} from '../shared/project-view.ts';
import {editOutputs,initialOutputView} from '../shared/output-edit.ts';
import type {OutputCommand} from '../shared/output-edit.ts';
import {projectRepositories,projectGitObject} from '../shared/asset-format.ts';
import {verifyOutputObjects} from './output-object-verification.ts';
import type {Project} from '../shared/types.ts';

const limit=1024*1024;
const sha=/^[a-f0-9]{40}$/;
export async function saveRemoteOutputs(p:Project,expected:ProjectView|null,command:OutputCommand,token:string,id:()=>string,confirm:(detail:string)=>Promise<boolean>,fetcher=githubFetch):Promise<boolean>{
 if(!p.repo||!projectRepositories(p).includes(p.repo.toLowerCase())||!p.managementRef||!token)throw Error('共享产出编辑需要有效项目和 GitHub 登录');
 const parts=p.index?p.index.split('/').slice(0,-1):[];
 if(parts.some(x=>!x||x==='.'||x==='..'||/[\\\x00-\x1f]/.test(x)))throw Error('项目管理目录无效');
 const actualFile=[...parts,'PROJECT_VIEW.json'].join('/');
 const file=[...parts,'PROJECT_VIEW.json'].map(encodeURIComponent).join('/');
 const endpoint='https://api.github.com/repos/'+p.repo+'/contents/'+file;
 const url=endpoint+'?ref='+encodeURIComponent(p.managementRef);
 const headers={Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'Content-Type':'application/json','User-Agent':'Project-AI-Sys'};
 async function read(allowMissing=false):Promise<{raw:unknown;value:ProjectView;token:string}|null>{
  const response=await fetcher(url,{headers,signal:AbortSignal.timeout(20000)});
  if(response.status===404&&allowMissing)return null;
  if(!response.ok)throw Error(githubStatus(response.status));
  const {raw,token}=verifiedContentsJson(await response.json(),limit,'项目认识文件');
  const value=parseProjectView(raw,p);
  if(value.sources.some(s=>s.itemId))throw Error('共享项目认识不能包含本地资料身份');
  return {raw,value,token};
 }
 const branchUrl='https://api.github.com/repos/'+p.repo+'/commits/'+encodeURIComponent(p.managementRef);
 async function branch(){
  const response=await fetcher(branchUrl,{headers,signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error('无法确认项目分支：'+githubStatus(response.status));
  const result=await response.json() as {sha?:string;commit?:{tree?:{sha?:string}}};
  if(typeof result.sha!=='string'||!sha.test(result.sha))throw Error('项目分支版本无效');
  return result;
 }
 let firstHead:string|undefined;
 let current=await read(expected===null);
 if(expected===null){
  if(current)throw Error('远端已有项目认识，请同步项目后重新编辑');
  if(command.kind!=='put'||command.id)throw Error('首次登记必须新建产出');
  const result=await branch();firstHead=result.sha!;
  const tree=result.commit?.tree?.sha;
  if(typeof tree!=='string'||!sha.test(tree))throw Error('无法核对实际知识入口');
  const listing=await fetcher('https://api.github.com/repos/'+p.repo+'/git/trees/'+tree+'?recursive=1',{headers,signal:AbortSignal.timeout(20000)});
  if(!listing.ok)throw Error('无法核对实际知识入口：'+githubStatus(listing.status));
  const data=await listing.json() as {sha?:string;truncated?:boolean;tree?:{path:string;type:string;mode?:string}[]};
  if(data.sha!==tree||data.truncated||!Array.isArray(data.tree))throw Error('目录未完整核对，不能首次登记产出');
  const tracked=data.tree.filter(row=>row.type==='blob'&&['100644','100755'].includes(row.mode||''));
  const formal=[...parts,'PROJECT_MANAGEMENT.json'].join('/');
  const alternatives=tracked.filter(row=>/(?:^|\/)(?:PROJECT_VIEW|PROJECT_MANAGEMENT)\.json$/.test(row.path)&&row.path!==formal);
  if(alternatives.length)throw Error('仓库已有实际认识或其他正式管理入口：'+alternatives.map(row=>row.path).join('、')+'；请核对登记，禁止重复建立认识');
  if(p.index&&!tracked.some(row=>row.path===p.index))throw Error('登记的知识入口未找到，请核对实际入口后再首次登记');
  if(data.tree.some(row=>row.path===actualFile))throw Error('登记位置已有对象，不能首次登记');
  const value=initialOutputView(p,new Date().toISOString(),firstHead);
  current={raw:value,value,token:''};
 }else if(!current||JSON.stringify(current.value)!==JSON.stringify(parseProjectView(expected,p)))throw Error('远端项目认识已变化，请同步项目后重新编辑');
 const next=editOutputs(current.raw,p,command,id);
 // New fixed references must exist at the remote before a shared record can point to them.
 if(command.kind==='put'){
  const prior=new Set(current.value.outputs?.find(o=>o.id===command.id)?.sources||[]);
  const updated=next.value.outputs?.find(o=>o.id===command.id)||next.value.outputs?.at(-1);
  const selected=new Set(updated?.sources.filter(s=>!prior.has(s))||[]);
  const objects=next.value.sources.filter(s=>selected.has(s.id)).flatMap(s=>{const o=s.url?projectGitObject(s.url,p):null;return o?[o]:[];});
  await verifyOutputObjects(objects,token,fetcher);
 }
 const body=Buffer.from(JSON.stringify(next.raw,null,2)+'\n','utf8');
 if(body.length>limit)throw Error('项目认识文件超过编辑上限');
 if(JSON.stringify(current.value)===JSON.stringify(next.value))return true;
 if(!await confirm(p.repo+' / '+p.managementRef+'\n'+file+'\n'+(!current.token?'首次建立项目认识文件，仅登记成果，不生成虚构认识。\n':'')+(command.kind==='remove'?'移除产出登记（不删除原件）':'保存主要产出：'+command.title)+'\n只修改产出及新增来源，不改变目标、认识时间或验收。'))return false;
 if(firstHead&&(await branch()).sha!==firstHead)throw Error('确认期间项目分支已变化，请同步并重新核对实际入口');
 let problem='';
 try{
  const response=await fetcher(endpoint,{method:'PUT',headers,signal:AbortSignal.timeout(20000),body:JSON.stringify({message:'Update project outputs',content:body.toString('base64'),branch:p.managementRef,...(current.token?{sha:current.token}:{})})});
  if(!response.ok)problem=githubStatus(response.status);
 }catch{problem='共享写入结果未知';}
 let observed;
 try{observed=await read();}catch{throw Error('无法确认共享写入结果，请同步并核对 Git 历史，不自动重试');}
 if(!observed||JSON.stringify(observed.raw)!==JSON.stringify(next.raw))throw Error((problem||'远端内容已变化')+'；未确认本次产出保存，请同步核对后再操作');
 return true;
}
