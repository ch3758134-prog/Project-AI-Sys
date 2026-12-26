import {registerSync} from './sync.ts';
import {tracking,permittedFocus,type LocalRequest,type Mark} from './tracking.ts';
import {app,dialog,ipcMain,utilityProcess,type BrowserWindow} from 'electron';
import path from 'node:path';
import {recents,remoteChoice,same,type Card,type Choice,type Pin,type Result} from './read-model.ts';

type RequestDoc={oid:string,repoId?:number,name:string,item:Result['docs'][number]['item']};
function inspect<T=Result>(choice:Choice,doc?:RequestDoc,local?:{request:LocalRequest,checkpoint?:Mark}):Promise<T>{
  return new Promise((resolve,reject)=>{
    const child=utilityProcess.fork(path.join(__dirname,'read-worker.cjs'),[],{serviceName:'Project read'});
    const timer=setTimeout(()=>{reject(Error('读取超时，未使用上次结果'));child.kill();},45000);
    child.once('exit',()=>{clearTimeout(timer);reject(Error('读取进程已退出'));});
    child.once('message',(data:{view?:T,error?:string})=>{
      clearTimeout(timer);
      if(data.view!==undefined)resolve(data.view);
      else reject(Error(data.error||'无法读取'));
      child.kill();
    });
    child.postMessage({choice,doc,local});
  });
}

export function registerRead(win:BrowserWindow,origin:string){
  const recent=recents(app.getPath('userData')),marks=tracking(app.getPath('userData'));
  let current:Card|undefined,busy=false;
  const openSync=registerSync(win,origin);
  const page=origin+'/read.html';
  win.webContents.on('did-start-navigation',()=>{current=undefined;});
  async function open(choice:Choice,pin?:Pin){
    const view=await inspect(choice);
    if(pin&&view.limited)throw Error('原入口暂不可读（'+view.limited+'），请核对原目录和 Git 配置。');
    if(pin&&!same(pin,view)){
      const diff=pin.repo!==view.repo?'仓库已变更：'+pin.repo+' → '+view.repo:
        pin.branch!==view.branch?'分支已变更：'+pin.branch+' → '+view.branch:'同名仓库标识已变更';
      throw Error(diff+'。已保留原入口，请核对后重新选择。');
    }
    if(win.isDestroyed()||win.webContents.getURL()!==page)throw Error('页面已切换');
    if(choice.kind==='local'&&view.workspaceKey){
      try{view.mark=await marks.load(view.workspaceKey);}
      catch{view.markError='停点不可读，已保留原件。仍可查看本地现场。';}
    }
    return current={choice,view};
  }
  ipcMain.handle('desktop:read',async(event,op:string,arg:unknown)=>{
    if(win.isDestroyed()||event.sender!==win.webContents||!event.senderFrame||
       event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==page)throw Error('来源无效');
    if(busy)throw Error('请等待读取结束');
    busy=true;
    try{
      switch(op){
        case 'local':{
          const r=arg as LocalRequest,old=current;
          if(!old||old.choice.kind!=='local'||!r?.key||r.key!==old.view.workspaceKey||
              !['check','refresh','mark','pause','resume','remove'].includes(r.action)||
              typeof r.focus!=='string'||!permittedFocus(old.view,r.focus)||
              (r.login!==undefined&&(r.action!=='check'||typeof r.login!=='string'||!/^([a-z0-9][a-z0-9-]{0,38})?$/i.test(r.login))))
            throw Error('当前副本或关注项无效，请重新打开。');
          const checkpoint=old.view.mark;
          if((checkpoint?.revision??'')!==r.revision)throw Error('请刷新停点。');
          const view=await inspect(old.choice,undefined,{request:r,checkpoint});
          if(view.workspaceKey!==r.key||old!==current||win.isDestroyed()||win.webContents.getURL()!==page)
            throw Error('来源或副本已变化，请重新选择。');
          if(r.action==='check'||r.action==='refresh'){
            try{
              const now=await marks.load(r.key);
              if(now?.revision!==checkpoint?.revision)throw Error();
              view.mark=now;
            }catch{throw Error('停点已变化或不可读，请重新打开工程。');}
          }else{
            if(view.oid!==old.view.oid&&r.action==='mark')throw Error('提交已变化，请先刷新现场。');
            view.mark=await marks.change(view,r);
            if(r.action==='mark')view.sinceMark=0;
          }
          return current={choice:old.choice,view};
        }
        case 'readDoc':{
          if(!current||current.view.limited||typeof arg!=='number'||!Number.isInteger(arg))throw Error('资料未选定');
          const {choice,view}=current;
          const d=view.docs[arg];
          if(!d)throw Error('资料不在当前版本');
          return d.text??await inspect<string>(choice,{oid:view.oid,repoId:view.repoId,name:d.name,item:d.item});
        }
        case 'recent':return await recent.list();
        case 'pick':{
          const selection=await dialog.showOpenDialog(win,{title:'选择已有工程根目录',properties:['openDirectory']});
          if(selection.canceled)return null;
          current=undefined;
          return await open({kind:'local',path:selection.filePaths[0]});
        }
        case 'lookup':current=undefined;return await open(remoteChoice(arg));
        case 'reopen':{
          current=undefined;
          const pin=(await recent.list()).find(p=>p.id===arg);
          if(!pin)throw Error('入口不存在');
          return await open(pin.choice,pin);
        }
        case 'remember':if(current)return await recent.add(current);break;
        case 'forget':if(typeof arg==='string')return await recent.remove(arg);break;
        case 'sync':return await openSync(current?.choice.kind==='local'?current.choice.path:undefined);
        case 'legacy':current=undefined;await win.loadURL(origin+'/index.html');return;
      }
      throw Error('此操作不可用');
    }finally{busy=false;}
  });
}
