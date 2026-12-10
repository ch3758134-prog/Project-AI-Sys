import {githubFetch,githubStatus} from './github-transport.ts';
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
 const file=[...parts,'PROJECT_VIEW.json'].map(encodeURIComponent).join('/');
 const endpoint='https://api.github.com/repos/'+p.repo+'/contents/'+file;
 const url=endpoint+'?ref='+encodeURIComponent(p.managementRef);
 const headers={Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'Content-Type':'application/json','User-Agent':'Project-AI-Sys'};
 async function read(allowMissing=false):Promise<{raw:unknown;value:ProjectView;token:string}|null>{
  const response=await fetcher(url,{headers,signal:AbortSignal.timeout(20000)});
  if(response.status===404&&allowMissing)return null;
  if(!response.ok)throw Error(githubStatus(response.status));
  const r=await response.json() as {type?:string;sha?:string;encoding?:string;size?:number;content?:string};
  if(r.type!=='file'||typeof r.sha!=='string'||!sha.test(r.sha)||r.encoding!=='base64'||typeof r.content!=='string'||typeof r.size!=='number'||r.size<0||r.size>limit)throw Error('项目认识文件无法安全编辑（需要 1 MB 以内的普通 Git 文件）');
  const bytes=Buffer.from(r.content,'base64');
  if(bytes.length!==r.size||bytes.length>limit)throw Error('项目认识文件读取不完整');
  const raw:unknown=JSON.parse(bytes.toString('utf8'));
  const value=parseProjectView(raw,p);
  if(value.sources.some(s=>s.itemId))throw Error('共享项目认识不能包含本地资料身份');
  return {raw,value,token:r.sha};
 }
 let current=await read(expected===null);
 if(expected===null){
  if(current)throw Error('远端已有项目认识，请同步项目后重新编辑');
  if(command.kind!=='put'||command.id)throw Error('首次登记必须新建产出');
  const response=await fetcher('https://api.github.com/repos/'+p.repo+'/commits/'+encodeURIComponent(p.managementRef),{headers,signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error('无法确认项目分支：'+githubStatus(response.status));
  const result=await response.json() as {sha?:string};
  if(typeof result.sha!=='string'||!sha.test(result.sha))throw Error('项目分支版本无效');
  const value=initialOutputView(p,new Date().toISOString(),result.sha);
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
