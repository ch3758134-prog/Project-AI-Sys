import {refuseLegacy} from '../shared/managed-targets.ts';
import {githubFetch,githubFailure,githubStatus} from './github-transport.ts';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {assetFormat,assetLimit,imageMime} from '../shared/asset-format.ts';
import {assertNotLfsPointer,decodeSource,validateRelative} from './files.ts';
import type {Source} from '../shared/types.ts';

export type ReadAsset=({kind:'markdown'|'text'|'html'|'code';revision:string;source:Source}|{kind:'pdf'|'image';revision:string;path:string;mime:string;bytes:Uint8Array})&{proof?:'verified'|'legacy-cache';warning?:string};
export const digest=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
/** Actual Git blob identity, distinct from the local cache checksum. */
const gitBlob=(bytes:Buffer)=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
export function parseAsset(file:string,bytes:Uint8Array,revision:string):ReadAsset{
 const kind=assetFormat(file);
 if(kind==='external')throw Error('此格式请打开原件');
 if(bytes.length>assetLimit(kind))throw Error('资料超过内置阅读上限，请打开原件');
 const data=Buffer.from(bytes);
 // All formats share the same conservative LFS guard, including historical aliases.
 assertNotLfsPointer(data.subarray(0,128).toString('ascii'));
 if(kind==='pdf'){
  if(!data.subarray(0,1024).includes(Buffer.from('%PDF-')))throw Error('不是有效的 PDF 文件');
  return {kind,revision,path:file,mime:'application/pdf',bytes:new Uint8Array(data)};
 }
 if(kind==='image'){
  const mime=imageMime(file),isPng=data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),isJpeg=data[0]===255&&data[1]===216,isGif=/^GIF8[79]a$/.test(data.subarray(0,6).toString('ascii')),isWebp=data.subarray(0,4).toString('ascii')==='RIFF'&&data.subarray(8,12).toString('ascii')==='WEBP',isBmp=data.subarray(0,2).toString('ascii')==='BM';
  if(!(mime==='image/png'&&isPng||mime==='image/jpeg'&&isJpeg||mime==='image/gif'&&isGif||mime==='image/webp'&&isWebp||mime==='image/bmp'&&isBmp))throw Error('图片格式与实际内容不符');
  return {kind,revision,path:file,mime,bytes:new Uint8Array(data)};
 }
 return {kind,revision,source:decodeSource(file,data,assetLimit(kind))};
}
export async function limitedFile(file:string,limit:number):Promise<Buffer>{
 const handle=await fs.open(file,'r');
 try{const st=await handle.stat();if(!st.isFile()||st.size>limit)throw Error('资料过大或不是普通文件');
  const data=Buffer.alloc(st.size+1);let offset=0;
  while(offset<data.length){const {bytesRead}=await handle.read(data,offset,data.length-offset,offset);if(!bytesRead)break;offset+=bytesRead;}
  if(offset!==st.size||(await handle.stat()).mtimeMs!==st.mtimeMs)throw Error('读取期间文件发生变化，请重试');
  return data.subarray(0,offset);
 }finally{await handle.close();}
}
export async function limitedResponse(response:Response,limit:number):Promise<Buffer>{
 if(!response.ok)throw Error(githubStatus(response.status));
 if(Number(response.headers.get('content-length'))>limit){await response.body?.cancel();throw Error('资料超过内置阅读上限');}
 if(!response.body)throw Error('未取得实际资料');
 const reader=response.body.getReader(),chunks:Uint8Array[]=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>limit){await reader.cancel();throw Error('资料超过内置阅读上限');}chunks.push(value);}}
 finally{reader.releaseLock();}
 return Buffer.concat(chunks,total);
}
export class AssetReader{
 private readonly root:string;
 private readonly request:typeof fetch;
 private readonly credential:()=>Promise<string|undefined>;
 constructor(root:string,request:typeof fetch=githubFetch,credential:()=>Promise<string|undefined>=async()=>undefined){this.root=root;this.request=request;this.credential=credential;}
 async remote(repo:string,sha:string,file:string,local?:()=>Promise<Buffer|undefined>,reverify=false):Promise<ReadAsset>{
  if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)||repo.split('/').some(x=>x==='.'||x==='..')||! /^[a-f0-9]{40}$/.test(sha))throw Error('资料必须属于明确仓库与固定提交');
  validateRelative(file);const format=assetFormat(file);if(format==='external')throw Error('此格式请打开原件');
  const limit=assetLimit(format),key=digest(Buffer.from(JSON.stringify([repo.toLowerCase(),sha,file]))),dir=path.join(this.root,'remote'),name=path.join(dir,key+'.asset');
  let remoteToken:string|undefined,credentialChecked=false,credentialUnavailable=false;
  const credentialAdvice='；本机未取得 GitHub CLI 凭据，私有仓库可能因此返回 404。请检查 GitHub CLI 是否已安装并登录，再运行 gh auth status';
  const readCredential=async()=>{
   refuseLegacy(repo,'main');
   if(credentialChecked)return remoteToken;
   credentialChecked=true;remoteToken=await this.credential();credentialUnavailable=!remoteToken;return remoteToken;
  };
  const confirmFixedBlob=async(endpoint:string,data:Buffer,token?:string)=>{
   try{await this.confirmRemoteBlob(endpoint,data,token,readCredential);}
   catch(e){const message=e instanceof Error?e.message:String(e);if(credentialUnavailable&&message.includes('HTTP 404'))throw Error(message+credentialAdvice);throw e;}
  };
  try{const data=await limitedFile(name,limit),hash=(await fs.readFile(name+'.sha256','utf8')).trim();if(digest(data)!==hash)throw Error('缓存校验失败，保留原缓存；可打开原件');
   let blob:string|undefined;try{blob=(await fs.readFile(name+'.blob','utf8')).trim();}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
   if(blob&&(!/^[a-f0-9]{40}$/.test(blob)||blob!==gitBlob(data)))throw Error('缓存原件版本核验失败，保留缓存但不作为固定原件');
   // A matching associated Git object can verify an older cache entirely offline.
   // Never relabel a legacy cache from its own SHA-256 alone.
   let localConflict=false;
   if(!blob&&local){
    const original=await local();
    if(original!==undefined){
     if(!Buffer.from(original).equals(data))localConflict=true;
     else{
      blob=gitBlob(data);
      try{await fs.writeFile(name+'.blob',blob,{flag:'wx'});}
      catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST'||(await fs.readFile(name+'.blob','utf8')).trim()!==blob)throw e;}
     }
    }
   }
   if(!blob&&reverify){
    const endpoint='https://api.github.com/repos/'+repo+'/contents/'+file.split('/').map(encodeURIComponent).join('/')+'?ref='+sha;
    await confirmFixedBlob(endpoint,data);
    blob=gitBlob(data);
    try{await fs.writeFile(name+'.blob',blob,{flag:'wx'});}catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST'||(await fs.readFile(name+'.blob','utf8')).trim()!==blob)throw e;}
   }
   return {...parseAsset(file,data,sha),proof:blob?'verified':'legacy-cache',...(localConflict?{warning:blob?'本地关联Git原件与已远端核实的缓存不同；请复查关联工程。':'旧缓存与所选提交的本地Git原件不同，仅供历史阅读，不可用作确切版本引用。'}:{})};
  }
  catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
  const localBytes=await local?.();
  if(localBytes!==undefined){const value=parseAsset(file,localBytes,sha);await this.storeRemote(dir,name,localBytes);return {...value,proof:'verified' as const};}
  const encoded=file.split('/').map(encodeURIComponent).join('/');
  const url='https://raw.githubusercontent.com/'+repo+'/'+sha+'/'+encoded;
  const endpoint='https://api.github.com/repos/'+repo+'/contents/'+encoded+'?ref='+sha;
  let response:Response|undefined,rawProblem='';
  try{response=await this.request(url,{redirect:'error',signal:AbortSignal.timeout(15000)});}
  catch(e){rawProblem=githubFailure(e);}
  if(!response||[403,404,429].includes(response.status)||response.status>=500){
   const status=response?.status;
   if(response){rawProblem=githubStatus(response.status);await response.body?.cancel().catch(()=>{});}
   // A raw-host failure must not prevent the independent API route.
   // Private files retain the established authenticated API fallback.
   let token=status!==undefined&&[403,404,429].includes(status)?await readCredential():undefined;
   const send=(auth?:string)=>this.request(endpoint,{headers:{Accept:'application/vnd.github.raw+json','User-Agent':'Project-AI-Sys',...(auth?{Authorization:'Bearer '+auth}:{})},redirect:'error',signal:AbortSignal.timeout(20000)});
   try{
    response=await send(token);
    if(!token&&[403,404,429].includes(response.status)){
     token=await readCredential();
     if(token){await response.body?.cancel().catch(()=>{});response=await send(token);}
    }
   }catch(e){throw Error('无法获取原件：原件服务'+rawProblem+'；GitHub API '+githubFailure(e));}
   if(!response.ok){const problem=githubStatus(response.status);await response.body?.cancel().catch(()=>{});throw Error('无法获取原件：'+problem+(response.status===404&&credentialUnavailable?credentialAdvice:'')+'；原件服务'+rawProblem);}
   remoteToken=token;
  }
  if(!response)throw Error('无法获取原件：'+rawProblem);
  const data=await limitedResponse(response,limit),asset=parseAsset(file,data,sha);
  await confirmFixedBlob(endpoint,data,remoteToken);
  await this.storeRemote(dir,name,data);
  return {...asset,proof:'verified' as const};
 }
 private async confirmRemoteBlob(endpoint:string,data:Buffer,token:string|undefined,credential:()=>Promise<string|undefined>):Promise<void>{
  const send=(auth?:string)=>this.request(endpoint,{headers:{Accept:'application/vnd.github+json','User-Agent':'Project-AI-Sys',...(auth?{Authorization:'Bearer '+auth}:{})},redirect:'error',signal:AbortSignal.timeout(20000)});
  let response:Response;
  try{response=await send(token);if(!token&&[403,404,429].includes(response.status)){const auth=await credential();if(auth){await response.body?.cancel().catch(()=>{});response=await send(auth);}}}
  catch(e){throw Error('无法核对固定Git原件字节：'+githubFailure(e));}
  if(!response.ok){const problem=githubStatus(response.status);await response.body?.cancel().catch(()=>{});throw Error('无法核对固定Git原件：'+problem);}
  const meta=await response.json() as {type?:unknown;sha?:unknown;size?:unknown};
  if(meta.type!=='file'||!Number.isSafeInteger(meta.size)||meta.size!==data.length||meta.sha!==gitBlob(data))
   throw Error('远端原件字节与固定Git版本不一致，拒绝作为专业证据缓存');
 }
 private async storeRemote(dir:string,name:string,data:Buffer){
  await fs.mkdir(dir,{recursive:true});const temp=name+'.'+randomUUID()+'.tmp';
  try{await fs.writeFile(temp,digest(data),{flag:'wx'});await fs.rename(temp,name+'.sha256');await fs.writeFile(temp,gitBlob(data),{flag:'wx'});await fs.rename(temp,name+'.blob');await fs.writeFile(temp,data,{flag:'wx'});await fs.rename(temp,name);}
  finally{await fs.rm(temp,{force:true});}
 }
 private localDir(projectId:string,itemId:string){
  if(!/^[A-Za-z0-9_-]{1,120}$/.test(projectId)||! /^[A-Za-z0-9_-]{1,120}$/.test(itemId))throw Error('资料身份无效');
  return path.join(this.root,'local',projectId,itemId);
 }
 async versions(projectId:string,itemId:string):Promise<string[]>{try{return (await fs.readdir(this.localDir(projectId,itemId))).filter(s=>/^[a-f0-9]{64}\.asset$/.test(s)).map(s=>s.slice(0,64)).sort();}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return [];throw e;}}
 async localVersion(projectId:string,itemId:string,file:string,revision:string):Promise<ReadAsset>{
  if(!/^[a-f0-9]{64}$/.test(revision))throw Error('资料版本无效');
  const name=path.basename(file),format=assetFormat(name),data=await limitedFile(path.join(this.localDir(projectId,itemId),revision+'.asset'),assetLimit(format));
  if(digest(data)!==revision)throw Error('历史资料版本校验失败');return parseAsset(name,data,revision);
 }
 async local(projectId:string,itemId:string,file:string):Promise<ReadAsset>{
  if(!/^[A-Za-z0-9_-]{1,120}$/.test(projectId)||! /^[A-Za-z0-9_-]{1,120}$/.test(itemId))throw Error('资料身份无效');
  const name=path.basename(file),format=assetFormat(name);if(format==='external')throw Error('此格式请打开原件');
  const data=await limitedFile(file,assetLimit(format)),hash=digest(data),asset=parseAsset(name,data,hash);
  // Preserve the exact bytes used for local references, without changing the original.
  const dir=this.localDir(projectId,itemId);await fs.mkdir(dir,{recursive:true});const target=path.join(dir,hash+'.asset'),temp=target+'.'+randomUUID()+'.tmp';
  try{await fs.writeFile(temp,data,{flag:'wx'});try{await fs.link(temp,target);}catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e;if(digest(await limitedFile(target,assetLimit(format)))!==hash)throw Error('本地资料版本缓存校验失败');}}
  finally{await fs.rm(temp,{force:true});}
  return asset;
 }
}
