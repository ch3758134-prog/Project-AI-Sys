import type {GitHubRead} from './github-read.ts';
import {validateRelative} from './files.ts';
import type {RepositoryCommit,RepositoryHistory,RemoteCommitDetail,RemoteCommitFile} from '../shared/repository.ts';

const validSha=(s:unknown):s is string=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const pageSize=50;
const detailSize=100;
function record(value:unknown):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('GitHub 提交数据格式无效');
 return value as Record<string,unknown>;
}
function sha(value:unknown):string{
 if(!validSha(value))throw Error('需要确切 Git 提交');
 return value;
}
function pageNumber(page:number,max:number){
 if(!Number.isSafeInteger(page)||page<1||page>max)throw Error('历史分页范围无效');
}
function commit(value:unknown):RepositoryCommit{
 const r=record(value),c=record(r.commit),a=c.author&&typeof c.author==='object'?record(c.author):{};
 if(!Array.isArray(r.parents)||typeof c.message!=='string')throw Error('GitHub 提交数据不完整');
 return {sha:sha(r.sha),parents:r.parents.map(p=>sha(record(p).sha)),author:typeof a.name==='string'?a.name.slice(0,300):'未知作者',date:typeof a.date==='string'&&Number.isFinite(Date.parse(a.date))?a.date:'',subject:c.message.split(/\r?\n/,1)[0].slice(0,500)};
}
function safePath(value:unknown):value is string{
 if(typeof value!=='string')return false;
 try{validateRelative(value);return true;}catch{return false;}
}
const count=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:0;
export async function remoteRepositoryHistory(read:GitHubRead,head:string,page=1):Promise<RepositoryHistory>{
 sha(head);pageNumber(page,1000);
 const rows=await read.json('/commits?sha='+head+'&per_page='+pageSize+'&page='+page);
 if(!Array.isArray(rows)||rows.length>pageSize)throw Error('GitHub 历史列表无效');
 const commits=rows.map(commit);
 if(page===1&&commits[0]?.sha!==head)throw Error('未取得所选提交的完整历史起点');
 return {commits,more:rows.length===pageSize&&page<1000};
}
export async function remoteRepositoryCommit(read:GitHubRead,target:string,page=1):Promise<RemoteCommitDetail>{
 sha(target);pageNumber(page,30);
 const row=record(await read.json('/commits/'+target+'?per_page='+detailSize+'&page='+page));
 const c=commit(row);
 if(c.sha!==target||!Array.isArray(row.files)||row.files.length>detailSize)throw Error('GitHub 提交或变化文件未取得');
 let remaining=1024*1024;
 const files:RemoteCommitFile[]=row.files.map(raw=>{
  const f=record(raw);
  if(typeof f.filename!=='string'||typeof f.status!=='string'||f.filename.length>4096)throw Error('GitHub 变化文件格式无效');
  const path=f.filename,previousPath=typeof f.previous_filename==='string'&&f.previous_filename.length<=4096?f.previous_filename:undefined;
  const provided=typeof f.patch==='string'?f.patch:undefined,max=Math.min(remaining,100000);
  const patch=provided===undefined||!max?undefined:provided.slice(0,max);
  remaining-=patch?.length||0;
  return {path,previousPath,status:f.status,additions:count(f.additions),deletions:count(f.deletions),openable:safePath(path),previousOpenable:safePath(previousPath??path),patch,patchLimited:provided!==undefined&&provided.length>(patch?.length||0)};
 });
 return {commit:c,message:String(record(row.commit).message).slice(0,12000),files,more:files.length===detailSize&&page<30,limited:files.length===detailSize&&page===30};
}
