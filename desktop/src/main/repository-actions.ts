import {refuseLegacy} from '../shared/managed-targets.ts';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {git,verifyRoot,originRepo,validRepo} from './git.ts';
import {validateRelative} from './files.ts';
import {repositoryView} from './repository.ts';
import {untrackedDirectory} from '../shared/repository.ts';
import type {RepositoryAction,RepositoryExpectation,RepositoryView} from '../shared/repository.ts';

const execute=promisify(execFile);
const sha=/^[a-f0-9]{40}$/;
const txt=async(root:string,args:string[]) => (await git(root,['--no-replace-objects',...args])).toString('utf8').trimEnd();
/** Mutations intentionally keep native hooks and signing. Never use the read-only helper to commit. */
export async function runNativeGit(root:string,args:string[],skipLfs=false){
 const env:NodeJS.ProcessEnv={...process.env,GIT_TERMINAL_PROMPT:'0',GIT_LITERAL_PATHSPECS:'1',...(skipLfs?{GIT_LFS_SKIP_SMUDGE:'1'}:{})};
 for(const key of Object.keys(env))if(/^(GIT_DIR|GIT_WORK_TREE|GIT_INDEX_FILE|GIT_COMMON_DIR|GIT_OBJECT_DIRECTORY|GIT_ALTERNATE_OBJECT_DIRECTORIES|GIT_NAMESPACE|GIT_CONFIG_COUNT|GIT_CONFIG_PARAMETERS|GIT_CONFIG_KEY_\d+|GIT_CONFIG_VALUE_\d+)$/.test(key))delete env[key];
 try{await execute('git',['-C',root,'--no-replace-objects','-c','core.fsmonitor=false','-c','protocol.ext.allow=never','-c','protocol.file.allow=never',...args],{env,encoding:'utf8',windowsHide:true,timeout:120000,maxBuffer:2*1024*1024});}
 catch(e){const err=e as {stderr?:string;killed?:boolean;code?:string};throw Error((err.killed?'Git 操作超时，结果尚未确认。请刷新仓库检查。':'Git 未正常完成，请刷新仓库检查。')+(typeof err.stderr==='string'&&err.stderr.trim()?'\n'+err.stderr.trim().slice(0,3000):''));}
}
export function repositoryExpectation(v:RepositoryView):RepositoryExpectation{return {head:v.head,branch:v.branch,indexToken:v.indexToken};}
async function checkIdle(root:string){
 for(const marker of ['MERGE_HEAD','CHERRY_PICK_HEAD','REVERT_HEAD','rebase-merge','rebase-apply','sequencer','BISECT_LOG']){
  const p=await txt(root,['rev-parse','--git-path',marker]);
  if(await fs.stat(path.resolve(root,p)).then(()=>true,()=>false))throw Error('仓库有尚未完成的 Git 操作，请先处理。');
 }
}
async function validRef(root:string,name:string,kind:'branch'|'tag'){
 if(typeof name!=='string'||!name||name.length>180||name.startsWith('-')||name==='HEAD'||/[\x00-\x20\x7f]/.test(name))throw Error('Git 引用名称无效');
 const ref='refs/'+(kind==='branch'?'heads/':'tags/')+name;
 await git(root,['check-ref-format',ref]);return ref;
}
async function exactCommit(root:string,target:string){
 if(typeof target!=='string'||!sha.test(target)||await txt(root,['rev-parse','--verify',target+'^{commit}'])!==target)throw Error('请选择确切的提交版本');
}
async function checkOrigin(root:string,registeredRepo:string,push=false){
 if(!validRepo(registeredRepo))throw Error('请先关联或更新 GitHub 仓库信息');
 const args=['remote','get-url',...(push?['--push']:[]),'--all','origin'];
 const urls=(await txt(root,args)).split('\n');
 if(urls.length!==1||originRepo(urls[0]).toLowerCase()!==registeredRepo.toLowerCase())throw Error('origin 与登记的 GitHub 仓库不一致，或配置了多个地址');
}
async function checkClean(root:string,v:RepositoryView){
 if(v.changes.length)throw Error('工作区或暂存区有变化，请先处理；不自动暂存或丢弃。');
 if((await txt(root,['ls-files','-v','-z'])).split('\0').some(x=>/^[a-zS] /.test(x))||await txt(root,['config','--bool','core.sparseCheckout']).catch(()=>'')==='true')throw Error('特殊索引或稀疏检出请使用原生 Git 工具');
}
const network=['-c','protocol.allow=never','-c','protocol.https.allow=always','-c','protocol.ssh.allow=always','-c','http.followRedirects=false'];
export async function prepareRepositoryAction(directory:string,expected:RepositoryExpectation,action:RepositoryAction,registeredRepo=''){
 const root=await verifyRoot(directory),v=await repositoryView(root);
 if(!expected||v.head!==expected.head||v.branch!==expected.branch||v.indexToken!==expected.indexToken)throw Error('仓库版本或暂存区已变化，请刷新后重试。');
 if(!action||typeof action!=='object')throw Error('无效 Git 操作');
 await checkIdle(root);
 let args:string[],description:string,paths:string[]|undefined;
 switch(action.kind){
  case 'stage':case 'unstage':{
   const c=v.changes.find(x=>x.path===action.path);
   if(c&&untrackedDirectory(c))throw Error('未跟踪目录可能包含独立 Git 仓库，请在原生 Git 工具中确认后处理');
   validateRelative(action.path);
   if(!c)throw Error('文件变化已不存在，请刷新');
   if(action.kind==='stage'){
    if(c.working===' ')throw Error('没有未暂存变化');
    args=['add','--',action.path];description='暂存文件当前实际内容：'+action.path;
   }else{
    if(c.index===' '||c.index==='?')throw Error('文件未暂存');
    args=v.head?['restore','--staged','--',action.path]:['rm','--cached','--',action.path];description='仅取消暂存，不修改工作文件：'+action.path;
   }break;
  }
  case 'stageMany':case 'unstageMany':{
   if(!Array.isArray(action.paths)||!action.paths.length||action.paths.length>10000)throw Error('批量文件数量无效');
   paths=[...new Set(action.paths)];
   if(paths.length!==action.paths.length)throw Error('重复的文件路径');
   const changes=new Map(v.changes.map(c=>[c.path,c]));
   for(const file of paths){
    const c=changes.get(file);
    if(c&&untrackedDirectory(c))throw Error('未跟踪目录可能包含独立 Git 仓库，请单独处理：'+file);
    validateRelative(file);
    if(!c|| (action.kind==='stageMany'?c.working===' ':c.index===' '||c.index==='?'))throw Error('文件状态已变化，请刷新：'+file);
   }
   if(Buffer.byteLength(paths.join('\0'),'utf8')>4*1024*1024)throw Error('所选路径过多，请分批处理');
   args=action.kind==='stageMany'?['add']:v.head?['restore','--staged']:['rm','--cached'];
   description=(action.kind==='stageMany'?'暂存所选文件的当前内容':'取消所选文件暂存，保留工作文件')+' · '+paths.length+' 项\n'+paths.slice(0,12).join('\n')+(paths.length>12?'\n…其余 '+(paths.length-12)+' 项':'');
   break;
  }
  case 'commit':{
   if(!v.branch)throw Error('请先切换到本地分支');
   if(typeof action.message!=='string'||!action.message.trim()||action.message.length>10000||action.message.includes('\0'))throw Error('请输入有效提交说明');
   if(!v.changes.some(c=>c.index!==' '&&c.index!=='?'))throw Error('没有已暂存变化');
   args=['commit','--message='+action.message];description='提交当前全部已暂存变化（不包含未暂存内容）：\n'+action.message;break;
  }
  case 'branch':case 'tag':{
   const ref=await validRef(root,action.name,action.kind);await exactCommit(root,action.target);
   if(await txt(root,['show-ref','--verify','--hash',ref]).catch(()=>''))throw Error('引用已存在，不覆盖');
   args=[action.kind,'--',action.name,action.target];description=(action.kind==='branch'?'新建本地分支：':'新建标签：')+action.name+'\n版本：'+action.target;break;
  }
  case 'switch':{
   const ref=await validRef(root,action.name,'branch');await exactCommit(root,action.target);
   if(await txt(root,['show-ref','--verify','--hash',ref]).catch(()=>'')!==action.target)throw Error('分支版本已变化，请刷新');
   await checkClean(root,v);
   args=['switch','--no-guess','--no-overwrite-ignore','--no-recurse-submodules','--',action.name];description='切换本地分支：'+action.name+'\n版本：'+action.target;break;
  }
  case 'fetch':{
   await checkOrigin(root,registeredRepo);
   args=[...network,'fetch','--no-tags','--no-prune','--no-prune-tags','--no-recurse-submodules','--no-auto-maintenance','--no-write-fetch-head','--refmap=','origin','+refs/heads/*:refs/remotes/origin/*'];
   description='获取 origin 分支：'+registeredRepo+'\n仅更新远端跟踪引用，不合并、不修改工作文件。';break;
  }
  case 'fastForward':{
   await checkOrigin(root,registeredRepo);await checkClean(root,v);
   if(!v.head||!v.branch)throw Error('请先选择已有提交的本地分支');
   const expectedRemote=v.tracking?.ref||'origin/'+v.branch;
   if(expectedRemote!=='origin/'+action.name)throw Error('目标不是当前分支对应的 origin 分支');
   await validRef(root,action.name,'branch');await exactCommit(root,action.target);
   if(await txt(root,['show-ref','--verify','--hash','refs/remotes/origin/'+action.name]).catch(()=>'')!==action.target)throw Error('远端跟踪版本已变化，请刷新');
   if(v.head===action.target)throw Error('已经处于目标版本');
   if(!await git(root,['merge-base','--is-ancestor',v.head,action.target]).then(()=>true,()=>false))throw Error('历史已分叉或本地领先，需要人工合并或审查');
   args=['-c','submodule.recurse=false','merge','--ff-only','--no-edit','--no-autostash','--no-overwrite-ignore',action.target];description='快进本地 '+v.branch+' 到 '+expectedRemote+'\n确切版本：'+action.target+'\n使用已经获取的版本，不隐式联网。';break;
  }
  case 'push':{
   refuseLegacy(registeredRepo,action.name,root);
   await checkOrigin(root,registeredRepo);await checkOrigin(root,registeredRepo,true);
   if(!v.head||!v.branch||action.target!==v.head)throw Error('当前本地提交已变化或分支无效');
   const expectedRemote=v.tracking?.ref||'origin/'+v.branch;
   if(expectedRemote!=='origin/'+action.name)throw Error('目标不是当前分支对应的 origin 分支');
   const ref=await validRef(root,action.name,'branch');await exactCommit(root,action.target);
   args=[...network,'push','--porcelain','--no-mirror','--no-force','--no-follow-tags','--recurse-submodules=no','origin',action.target+':'+ref];
   description='推送确切提交到 GitHub：'+registeredRepo+' / '+action.name+'\n'+action.target+'\n不包含未提交文件，不强推，不推送其他分支或标签。';break;
  }
  default:throw Error('未知 Git 操作');
 }
 return {root,args,description,paths};
}
export async function executeRepositoryAction(directory:string,expected:RepositoryExpectation,action:RepositoryAction,registeredRepo=''):Promise<RepositoryView>{
 const prepared=await prepareRepositoryAction(directory,expected,action,registeredRepo);
 if(prepared.paths){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-pathspec-'));
  try{
   const file=path.join(dir,'paths');
   await fs.writeFile(file,prepared.paths.join('\0')+'\0',{flag:'wx'});
   await runNativeGit(prepared.root,[...prepared.args,'--pathspec-from-file='+file,'--pathspec-file-nul']);
  }finally{await fs.rm(dir,{recursive:true,force:true});}
 }else await runNativeGit(prepared.root,prepared.args);
 return repositoryView(prepared.root);
}
