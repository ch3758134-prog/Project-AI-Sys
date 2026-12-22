import {git,verifyRoot,originRepo,readCommittedBlob} from './git.ts';
import {validateRelative} from './files.ts';
import type {Project} from '../shared/types.ts';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {basisKey,parseProjectView} from '../shared/project-view.ts';
import {parseUniqueJson} from '../shared/strict-json.ts';
import type {ProjectView} from '../shared/project-view.ts';
import {projectGitObject} from '../shared/asset-format.ts';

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
   return await readCommittedBlob(root,sha,file,limit);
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

/** A local object is not necessarily reachable from the observed shared branch.
 * Read-only preflight; never fetch, push, switch branches or rewrite the projection. */
export async function checkSharedKnowledgeAt(root:string,view:ProjectView,sharedHead:string){
 if(!/^[a-f0-9]{40}$/.test(sharedHead))throw Error('Expected exact shared HEAD');
 const run=async (...args:string[])=>(await git(root,['--no-replace-objects',...args])).toString('utf8').trim();
 if(await run('rev-parse','--is-shallow-repository')!=='false')throw Error('Shared knowledge requires full history');
 if(await run('rev-parse','--verify',sharedHead+'^{commit}')!==sharedHead)throw Error('Shared HEAD is not present locally; fetch and recheck');
 const failures:string[]=[], ancestors=new Map<string,boolean>();
 async function reachable(sha:string){
  if(!ancestors.has(sha)){
   try{
    // merge-base peels annotated tags: a fixed commit URL must name a commit itself.
    if(await run('rev-parse','--verify',sha+'^{commit}')!==sha)throw Error('not an exact commit');
    await run('merge-base','--is-ancestor',sha,sharedHead);ancestors.set(sha,true);
   }
   catch{ancestors.set(sha,false);}
  }
  return ancestors.get(sha)===true;
 }
 const basis=view.basis.find(b=>basisKey(b,view.repo)===view.managementRef);
 if(!basis||!await reachable(basis.sha))failures.push('basis: not verified in shared history '+(basis?.sha||'(missing)'));
 const active=new Set([...view.topics.flatMap(t=>t.evidence),...(view.outputs||[]).flatMap(o=>o.sources),...view.actions.flatMap(a=>a.evidence),...view.changes.flatMap(c=>c.evidence)]);
 const rows=new Map(view.sources.map(s=>[s.id,s]));
 // Include every real consumer of a failed source so a repair can update all
 // references without deleting the historical source or weakening validation.
 const consumers=new Map<string,string[]>();
 const register=(ids:string[],label:string)=>{for(const id of new Set(ids)){const list=consumers.get(id)||[];list.push(label);consumers.set(id,list);}};
 for(const t of view.topics)register(t.evidence,'topic:'+t.id);
 for(const o of view.outputs||[])register(o.sources,'output:'+o.id);
 for(const a of view.actions)register(a.evidence,'action:'+a.id);
 for(const [i,c] of view.changes.entries())register(c.evidence,'change:'+String(i+1));
 const fail=(id:string,reason:string)=>failures.push(id+': '+reason+'; consumers: '+(consumers.get(id)||[]).join(', '));
 let checked=0,notChecked=0;
 for(const id of active){
  const source=rows.get(id);
  if(!source){fail(id,'missing source');continue;}
  const original=source.url?projectGitObject(source.url,{repo:view.repo,engines:[]}):null;
  if(!original){
   // Own Git links are either fixed and well-formed or an explicit failure.
   // CI URLs, external originals and local items require other verification.
   const url=source.url?new URL(source.url):null;
   const parts=url?.pathname.split('/').slice(1)||[];
   if(url?.hostname==='github.com'&&parts.slice(0,2).join('/').toLowerCase()===view.repo.toLowerCase()&&['blob','tree','commit'].includes(parts[2])){
    fail(id,'own Git evidence must be a valid fixed original');
   }else notChecked++;
   continue;
  }
  if(!await reachable(original.sha)){fail(id,'not verified in shared history '+original.sha);continue;}
  try{
   if(original.kind!=='commit'){
    // A symlink is also a blob; require the same regular-file modes as localCommittedAsset.
    // git() already enables literal pathspecs. Keep the NUL terminator and exact path.
    if(original.path){
     const entry=(await git(root,['--no-replace-objects','ls-tree','-z',original.sha,'--',original.path])).toString('utf8');
     const match=/^(100644|100755|040000) (blob|tree) ([a-f0-9]{40})\t([^\0]+)\0$/.exec(entry);
     if(!match||match[4]!==original.path||(original.kind==='file'?match[1]==='040000'||match[2]!=='blob':match[1]!=='040000'||match[2]!=='tree'))throw Error('wrong tree entry mode or path');
     if(await run('cat-file','-t',match[3])!==match[2])throw Error('wrong object kind');
    }else if(original.kind!=='directory'||await run('cat-file','-t',original.sha+'^{tree}')!=='tree')throw Error('wrong root tree');
   }
   checked++;
  }catch{fail(id,'original path or object kind not verified '+original.sha+':'+original.path);}
 }
 return {sharedHead,active:active.size,checked,notChecked,failures};
}

/** Actual self-project CLI consumer: query live origin, not a stale tracking ref.
 * The working projection is checked before commit; a later ref/file change requires a new check. */
export async function preflightSelfKnowledge(root:string){
 root=await verifyRoot(root);
 const repo='ch3758134-prog/Project-AI-Sys',ref='main';
 const urls=(await git(root,['remote','get-url','--all','origin'])).toString('utf8').trim().split(/\r?\n/);
 if(urls.length!==1||originRepo(urls[0]).toLowerCase()!==repo.toLowerCase())throw Error('Expected the actual Project-AI-Sys origin');
 const observe=async ()=>{
  const value=(await git(root,['ls-remote','--exit-code','origin','refs/heads/main'])).toString('utf8').trim();
  const match=/^([a-f0-9]{40})\trefs\/heads\/main$/.exec(value);
  if(!match)throw Error('Could not observe exact shared main');
  return match[1];
 };
 const file=path.join(root,'project','PROJECT_VIEW.json'),head=await observe();
 const raw=await readFile(file,'utf8');
 const view=parseProjectView(parseUniqueJson(raw),{name:'Project-AI-Sys',repo,managementRef:ref});
 const result=await checkSharedKnowledgeAt(root,view,head);
 if(await observe()!==head||await readFile(file,'utf8')!==raw)throw Error('Shared HEAD or working projection changed; recheck before writing');
 return result;
}
