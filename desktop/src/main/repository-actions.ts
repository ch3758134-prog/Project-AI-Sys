import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import {git,verifyRoot} from './git.ts';
import {validateRelative} from './files.ts';
import {repositoryView} from './repository.ts';
import type {RepositoryAction,RepositoryExpectation,RepositoryView} from '../shared/repository.ts';

const execute=promisify(execFile);
const sha=/^[a-f0-9]{40}$/;
const txt=async(root:string,args:string[]) => (await git(root,['--no-replace-objects',...args])).toString('utf8').trimEnd();
/** Mutations intentionally keep native hooks and signing. Never use the read-only helper to commit. */
async function native(root:string,args:string[]){
 const env:NodeJS.ProcessEnv={...process.env,GIT_TERMINAL_PROMPT:'0',GIT_LITERAL_PATHSPECS:'1'};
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
export async function prepareRepositoryAction(directory:string,expected:RepositoryExpectation,action:RepositoryAction){
 const root=await verifyRoot(directory),v=await repositoryView(root);
 if(!expected||v.head!==expected.head||v.branch!==expected.branch||v.indexToken!==expected.indexToken)throw Error('仓库版本或暂存区已变化，请刷新后重试。');
 if(!action||typeof action!=='object')throw Error('无效 Git 操作');
 await checkIdle(root);
 let args:string[],description:string;
 switch(action.kind){
  case 'stage':case 'unstage':{
   validateRelative(action.path);
   const c=v.changes.find(x=>x.path===action.path);
   if(!c)throw Error('文件变化已不存在，请刷新');
   if(action.kind==='stage'){
    if(c.working===' ')throw Error('没有未暂存变化');
    args=['add','--',action.path];description='暂存文件当前实际内容：'+action.path;
   }else{
    if(c.index===' '||c.index==='?')throw Error('文件未暂存');
    args=v.head?['restore','--staged','--',action.path]:['rm','--cached','--',action.path];description='仅取消暂存，不修改工作文件：'+action.path;
   }break;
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
   if(v.changes.length)throw Error('工作区或暂存区有变化，请先处理；不自动暂存或丢弃。');
   if((await txt(root,['ls-files','-v','-z'])).split('\0').some(x=>/^[a-zS] /.test(x))||await txt(root,['config','--bool','core.sparseCheckout']).catch(()=>'')==='true')throw Error('特殊索引或稀疏检出请使用原生 Git 工具');
   args=['switch','--no-guess','--no-overwrite-ignore','--no-recurse-submodules','--',action.name];description='切换本地分支：'+action.name+'\n版本：'+action.target;break;
  }
  default:throw Error('未知 Git 操作');
 }
 return {root,args,description};
}
export async function executeRepositoryAction(directory:string,expected:RepositoryExpectation,action:RepositoryAction):Promise<RepositoryView>{
 const prepared=await prepareRepositoryAction(directory,expected,action);
 await native(prepared.root,prepared.args);
 return repositoryView(prepared.root);
}
