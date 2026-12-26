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
async function remote(input,doc){
  const {login}=target(input),token=credential(login);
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
  return doc?remoteDocument(input,read,doc):inspectRemote(input,read);
}
process.parentPort.once('message',async({data})=>{
  const {choice,doc}=data;
  try{
    // The bundled code is loaded. Git paths must always refer to the real filesystem.
    process.noAsar=true;
    const view=choice.kind==='local'?(doc?localDocument(choice.path,doc.oid,doc.name):inspectLocal(choice.path)):await remote(choice,doc);
    process.parentPort.postMessage({view});
  }catch(error){
    const why=error.reason||error.message;
    process.parentPort.postMessage({error:why==='changed'?'版本已变化，请重新读取。':
      ['wrong-account','account'].includes(why)?'请检查指定账号的 gh 登录和版本。未改用其他账号。':
      doc?'无法读取此版本的资料。请检查访问权限、UTF-8 编码和 512 KiB 限制。':
      choice.kind==='local'?'本地读取未完成，请核对 Git、目录和分支。':'远端读取未完成，请核对账号、仓库、分支及访问权限。'});
  }
});
