import {githubFetch,githubStatus} from './github-transport.ts';
import type {FixedGitObject} from '../shared/asset-format.ts';
const fullSha=(s:unknown):s is string=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
type Entry={path?:unknown;type?:unknown;mode?:unknown;sha?:unknown};
/** Check actual published Git objects, not merely the syntax of a source URL.
 * Exact tree walks do not download file contents (including large binary blobs). */
export async function verifyOutputObjects(objects:readonly FixedGitObject[],token:string,fetcher=githubFetch):Promise<void>{
 const cache=new Map<string,Promise<unknown>>();
 async function read(repo:string,endpoint:string):Promise<unknown>{
  if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)||repo.split('/').some(s=>s==='.'||s==='..'))throw Error('成果仓库身份无效');
  const url='https://api.github.com/repos/'+repo+endpoint;
  let result=cache.get(url);
  if(!result){
   if(cache.size>=200)throw Error('本次原件过多，请分批登记');
   result=(async()=>{const response=await fetcher(url,{headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'User-Agent':'Project-AI-Sys'},signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw Error('成果原件尚未在远端核实：'+repo+' · '+githubStatus(response.status));
    return response.json();
   })();cache.set(url,result);
  }
  return result;
 }
 for(const o of objects){
  if(!fullSha(o.sha))throw Error('成果需要确切提交');
  const commit=await read(o.repo,'/git/commits/'+o.sha) as {sha?:unknown;tree?:{sha?:unknown}};
  if(commit.sha!==o.sha||!fullSha(commit.tree?.sha))throw Error('未取得确切的远端提交');
  if(o.kind==='commit'||o.kind==='directory'&&!o.path)continue;
  const segments=o.path.split('/');
  if(segments.some(s=>!s||s==='.'||s==='..'||s.toLowerCase()==='.git'||/[\\:\x00-\x1f]/.test(s)))throw Error('成果原件路径无效');
  let tree=commit.tree.sha;
  for(let i=0;i<segments.length;i++){
   const data=await read(o.repo,'/git/trees/'+tree) as {sha?:unknown;tree?:Entry[];truncated?:boolean};
   if(data.sha!==tree||!Array.isArray(data.tree))throw Error('成果目录读取无效');
   const row=data.tree.find(e=>e.path===segments[i]),last=i===segments.length-1;
   if(!row)throw Error((data.truncated?'目录不完整，无法核实原件：':'远端不存在所选原件：')+o.path);
   if(!fullSha(row.sha))throw Error('成果原件对象身份无效');
   if(last&&o.kind==='file'){
    if(row.type!=='blob'||!['100644','100755'].includes(String(row.mode)))throw Error('成果原件不是普通文件：'+o.path);
   }else{
    if(row.type!=='tree'||row.mode!=='040000')throw Error('成果原件不是目录：'+o.path);
    tree=row.sha;
   }
  }
 }
}
