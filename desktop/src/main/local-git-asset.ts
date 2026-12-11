import {git,verifyRoot,originRepo} from './git.ts';
import {validateRelative} from './files.ts';
import type {Project} from '../shared/types.ts';

async function* matchingRoots(p:Project,repo:string,sha:string){
 for(const e of p.engines){
  if(!e.repo||e.repo.toLowerCase()!==repo.toLowerCase())continue;
  try{
   const root=await verifyRoot(e.root);
   const urls=(await git(root,['remote','get-url','--all','origin'])).toString('utf8').trim().split('\n');
   if(urls.length!==1||originRepo(urls[0]).toLowerCase()!==repo.toLowerCase())continue;
   const actual=(await git(root,['--no-replace-objects','rev-parse','--verify',sha+'^{commit}'])).toString('utf8').trim();
   if(actual===sha)yield {root,id:e.id};
  }catch{/* Not an available matching local object store. */}
 }
}
/** Only use explicitly associated repositories with a matching live origin.
 * Read exact committed regular blobs, not working files, filters or LFS pointers. */
export async function localCommittedAsset(p:Project,repo:string,sha:string,file:string,limit:number):Promise<Buffer|undefined>{
 validateRelative(file);
 if(!/^[a-f0-9]{40}$/.test(sha))throw Error('需要确切提交');
 for await(const {root} of matchingRoots(p,repo,sha)){
  try{
   const run=(args:string[],max=1024*1024)=>git(root,['--no-replace-objects',...args],max);
   const entry=(await run(['ls-tree','-z',sha,'--',file])).toString('utf8');
   const m=/^(100644|100755) blob ([a-f0-9]{40})\t([^\0]+)\0$/.exec(entry);
   if(!m||m[3]!==file)continue;
   const size=Number((await run(['cat-file','-s',m[2]])).toString('utf8').trim());
   if(!Number.isSafeInteger(size)||size<0||size>limit)continue;
   const data=await run(['cat-file','blob',m[2]],limit+1);
   if(data.length!==size)continue;
   return data;
  }catch{/* Other associated worktrees or the remote cache remain available. */}
 }
 return undefined;
}

export async function localCommittedTree(p:Project,repo:string,sha:string):Promise<{files:{path:string;size:number}[];truncated:boolean}|undefined>{
 if(!/^[a-f0-9]{40}$/.test(sha))throw Error('目录需要固定提交');
 for await(const {root} of matchingRoots(p,repo,sha)){
  try{
   const raw=(await git(root,['--no-replace-objects','ls-tree','-r','-l','-z',sha],16*1024*1024)).toString('utf8');
   const rows=raw.split('\0');if(rows.pop()!=='')throw Error('Git 目录输出不完整');
   const files:{path:string;size:number}[]=[];let truncated=false;
   for(const row of rows){
    const m=/^(100644|100755) blob [a-f0-9]{40} +(\d+)\t([^\0]+)$/.exec(row);
    if(!m){if(/^100(?:644|755) blob /.test(row))truncated=true;continue;}
    try{validateRelative(m[3]);}catch{truncated=true;continue;}
    const size=Number(m[2]);if(!Number.isSafeInteger(size))continue;
    if(files.length===10000){truncated=true;break;}
    files.push({path:m[3],size});
   }
   return {files,truncated};
  }catch{/* Continue with another worktree or remote tree. */}
 }
 return undefined;
}

/** Locate an already-present commit, never fetch or switch a branch. */
export async function localCommitLocation(p:Project,repo:string,sha:string):Promise<string|undefined>{
 if(!/^[a-f0-9]{40}$/.test(sha))throw Error('需要确切提交');
 for await(const {id} of matchingRoots(p,repo,sha))return id;
 return undefined;
}
