import {preflight} from '../../../core/continuity/preflight.mjs';
import {inspectLocal, inspectRemote, target, localDocument, remoteDocument} from '../../../core/continuity/desktop.mjs';
import {reader} from '../../../core/evidence/attempt.mjs';
import {prepare} from '../../../core/evidence/delivery.mjs';

async function remote(input,doc){
  const read=reader(target(input).login);
  return doc?remoteDocument(input,read,doc):inspectRemote(input,read);
}
process.parentPort.once('message',async({data})=>{
  const {choice,doc,local,delivery}=data;
  try{
    // The bundled code is loaded. Git paths must always refer to the real filesystem.
    process.noAsar=true;
    let view;
    if(choice.kind!=='local')view=await remote(choice,doc);
    else if(delivery)view=await prepare(choice.path,{...delivery,transport:reader});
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
      delivery?'材料无法复核，检查是否更换工作、版本、证据或复制不完整。没有写入。':
      ['wrong-account','account'].includes(why)?'请检查指定账号的 gh 登录和版本。未改用其他账号。':
      doc?'无法读取此版本的资料。请检查访问权限、UTF-8 编码和 512 KiB 限制。':
      local?.request.login!==undefined?'联机核对失败，请检查仓库、分支和账号权限。未沿用缓存结论。':
      choice.kind==='local'?'本地读取未完成，请核对 Git、目录和分支。':'远端读取未完成，请核对账号、仓库、分支及访问权限。'});
  }
});
