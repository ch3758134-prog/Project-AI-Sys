import fs from 'node:fs/promises';
import path from 'node:path';
import {scoped} from './files.ts';
import {git,verifyRoot,originRepo,validBranch} from './git.ts';

export const ideEntry=(file:string)=>/\.(uvprojx|uvproj|sln|slnx|code-workspace)$/i.test(file);
export async function checkEntry(root:string,file:string):Promise<string>{
 if(!file)return '';
 if(!ideEntry(file))throw Error('请选择支持的 IDE 工程文件');
 const actual=await scoped(root,file);
 if(!(await fs.stat(actual)).isFile())throw Error('请选择工程文件');
 return file;
}
export async function relativeEntry(root:string,absolute:string):Promise<string>{
 const relative=path.relative(root,absolute).split(path.sep).join('/');
 return checkEntry(root,relative);
}
export async function discoverEngineering(root:string){
 const entries:string[]=[],pending=[{dir:'',depth:0}];let visited=0,scanned=0;
 const ignored=new Set(['.git','node_modules','objects','listings','dist','out','build','bin','obj','.venv','.idea','.vs']);
 while(pending.length&&visited<160&&scanned<6000&&entries.length<100){
  const {dir,depth}=pending.shift()!;visited++;
  const children=await scoped(root,dir).then(p=>fs.readdir(p,{withFileTypes:true})).catch(()=>[]);
  for(const child of children){
   if(++scanned>6000||entries.length>=100)break;
   if(child.isSymbolicLink()||ignored.has(child.name.toLowerCase()))continue;
   const rel=dir?dir+'/'+child.name:child.name;
   if(child.isDirectory()&&depth<5&&pending.length<160)pending.push({dir:rel,depth:depth+1});
   else if(child.isFile()&&ideEntry(rel)){try{entries.push(await checkEntry(root,rel));}catch{/* inaccessible entry */}}
  }
 }
 entries.sort((a,b)=>a.split('/').length-b.split('/').length||a.localeCompare(b));
 let repo='',branch='',branches:string[]=[];
 try{
  await verifyRoot(root);
  repo=originRepo((await git(root,['config','--get','remote.origin.url']).catch(()=>Buffer.alloc(0))).toString('utf8'));
  branch=(await git(root,['rev-parse','--abbrev-ref','HEAD']).catch(()=>Buffer.alloc(0))).toString('utf8').trim();
  if(!validBranch(branch)||branch==='HEAD')branch='';
  const refs=(await git(root,['for-each-ref','--format=%(refname:strip=3)','refs/remotes/origin'],1024*1024,10000)).toString('utf8');
  branches=[...new Set(refs.split(/\r?\n/).filter(x=>x!=='HEAD'&&validBranch(x)))].sort();
 }catch{/* ordinary directory or Git unavailable */}
 return {root,name:path.basename(root)||root,entries,repo,branch,branches};
}
