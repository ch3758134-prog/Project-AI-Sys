import {git,verifyRoot,originRepo} from './git.ts';
import {validateRelative} from './files.ts';
import type {Project} from '../shared/types.ts';

/** Only use explicitly associated repositories with a matching live origin.
 * Read exact committed regular blobs, not working files, filters or LFS pointers. */
export async function localCommittedAsset(p:Project,repo:string,sha:string,file:string,limit:number):Promise<Buffer|undefined>{
 validateRelative(file);
 if(!/^[a-f0-9]{40}$/.test(sha))throw Error('需要确切提交');
 for(const e of p.engines){
  if(!e.repo||e.repo.toLowerCase()!==repo.toLowerCase())continue;
  try{
   const root=await verifyRoot(e.root);
   const urls=(await git(root,['remote','get-url','--all','origin'])).toString('utf8').trim().split('\n');
   if(urls.length!==1||originRepo(urls[0]).toLowerCase()!==repo.toLowerCase())continue;
   const run=(args:string[],max=1024*1024)=>git(root,['--no-replace-objects',...args],max);
   const actual=(await run(['rev-parse','--verify',sha+'^{commit}'])).toString('utf8').trim();
   if(actual!==sha)continue;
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
