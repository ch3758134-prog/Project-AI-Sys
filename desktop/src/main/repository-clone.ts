import fs from 'node:fs/promises';
import path from 'node:path';
import {git,validRepo,validBranch,verifyRoot,originRepo} from './git.ts';
import {runNativeGit} from './repository-actions.ts';

/** The parent and target are local choices. Do not overwrite or nest inside an existing Git repository. */
export async function planClone(parent:string,repo:string,branch:string){
 if(!validRepo(repo)||typeof branch!=='string'||branch&&!validBranch(branch))throw Error('仓库或分支无效');
 const base=await fs.realpath(parent);if(!(await fs.stat(base)).isDirectory())throw Error('请选择目录');
 const name=repo.split('/')[1];
 if(/[. ]$/.test(name)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name))throw Error('仓库名称无法作为 Windows 目录名');
 const dest=path.join(base,name);
 if(await fs.lstat(dest).then(()=>true,e=>{if((e as NodeJS.ErrnoException).code==='ENOENT')return false;throw e;}))throw Error('目标目录已经存在，请关联已有目录或选择其他父目录');
 let inside=false;
 try{await git(base,['rev-parse','--git-dir']);inside=true;}catch(e){if((e as {code?:unknown}).code!==128)throw e;}
 if(inside)throw Error('请选择 Git 仓库之外的目录');
 const url='https://github.com/'+repo+'.git';
 const expanded=(await git(base,['ls-remote','--get-url',url])).toString('utf8').trim();
 if(expanded!==url)throw Error('本机 Git URL 重写改变了克隆目标，请使用原生 Git 工具处理');
 const args=['-c','protocol.allow=never','-c','protocol.https.allow=always','-c','http.followRedirects=false','clone','--no-recurse-submodules','--origin','origin',...(branch?['--branch',branch]:[]),'--',url,dest];
 return {base,dest,args};
}
export async function cloneRepository(parent:string,repo:string,branch:string){
 const p=await planClone(parent,repo,branch);
 await fs.mkdir(p.dest);
 try{
  await runNativeGit(p.base,p.args,true);
  const root=await verifyRoot(p.dest);
  const actual=originRepo((await git(root,['remote','get-url','origin'])).toString('utf8'));
  if(actual.toLowerCase()!==repo.toLowerCase())throw Error('实际 origin 不匹配');
  return root;
 }catch(e){throw Error('克隆未完整确认；请检查目录 '+p.dest+'。未自动清理。'+String(e));}
}
