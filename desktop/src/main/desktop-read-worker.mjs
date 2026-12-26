import {preflight} from '../../../core/continuity/preflight.mjs';
import {inspectLocal, inspectRemote, target, localDocument, remoteDocument} from '../../../core/continuity/desktop.mjs';
import {spawnSync} from 'node:child_process';
import {executable} from '../../../core/workflow/git.mjs';
import {Buffer} from 'node:buffer';

function credential(login){
  if(!login)return '';
  const env={};
  for(const key of ['Path','PATH','HOME','APPDATA','USERPROFILE','SystemRoot','LOCALAPPDATA','XDG_CONFIG_HOME'])
    if(process.env[key])env[key]=process.env[key];
  const r=spawnSync(executable('gh'),['auth','token','--hostname','github.com','--user',login,'--no-refresh'],
    {env:{...env,GH_PROMPT_DISABLED:'1'},encoding:'utf8',windowsHide:true,timeout:5500,maxBuffer:8192});
  if(r.status!==0||!r.stdout.trim())throw Error('account');
  return r.stdout.trim();
}
function reader(login){
  const token=credential(login);
  const read=async path=>{
    const headers={'Accept':'application/vnd.github+json','User-Agent':'Project-AI-Sys-read'};
    if(token)headers.Authorization='Bearer '+token;
    const r=await fetch('https://api.github.com'+path,{method:'GET',headers,redirect:'error',signal:AbortSignal.timeout(9000)});
    if(!r.ok||!r.body)throw Error('read');
    const chunks=[];let length=0;
    for await(const chunk of r.body){
      length+=chunk.length;
      if(length>8388608)throw Error('limit');
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  };
  return read;
}
async function remote(input,doc){
  const read=reader(target(input).login);
  return doc?remoteDocument(input,read,doc):inspectRemote(input,read);
}
process.parentPort.once('message',async({data})=>{
  const {choice,doc,local}=data;
  try{
    // The bundled code is loaded. Git paths must always refer to the real filesystem.
    process.noAsar=true;
    let view;
    if(choice.kind!=='local')view=await remote(choice,doc);
    else if(doc)view=localDocument(choice.path,doc.oid,doc.name);
    else if(local?.request.action==='check'){
      const {key,focus,login}=local.request;
      view=await preflight(choice.path,{expected:key,checkpoint:local.checkpoint,
        work:focus.startsWith('work:')?focus.slice(5):undefined,login,read:login===undefined?undefined:reader(login)});
    }else view=inspectLocal(choice.path,local?.checkpoint);
    process.parentPort.postMessage({view});
  }catch(error){
    const why=error.reason||error.message;
    process.parentPort.postMessage({error:why==='changed'?'版本已变化，请重新读取。':
      ['wrong-account','account'].includes(why)?'请检查指定账号的 gh 登录和版本。未改用其他账号。':
      doc?'无法读取此版本的资料。请检查访问权限、UTF-8 编码和 512 KiB 限制。':
      local?.request.login!==undefined?'联机核对失败，请检查仓库、分支和账号权限。未沿用缓存结论。':
      choice.kind==='local'?'本地读取未完成，请核对 Git、目录和分支。':'远端读取未完成，请核对账号、仓库、分支及访问权限。'});
  }
});
