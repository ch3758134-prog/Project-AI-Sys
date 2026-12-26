import {app,dialog,ipcMain,utilityProcess,type BrowserWindow} from 'electron';
import path from 'node:path';
import {recents,remoteChoice,same,type Card,type Choice,type Pin,type Result} from './read-model.ts';

function inspect(choice:Choice):Promise<Result>{
  return new Promise((resolve,reject)=>{
    const child=utilityProcess.fork(path.join(__dirname,'read-worker.cjs'),[],{serviceName:'Project read'});
    const timer=setTimeout(()=>{reject(Error('读取超时，未使用上次结果'));child.kill();},45000);
    child.once('exit',()=>{clearTimeout(timer);reject(Error('读取进程已退出'));});
    child.once('message',(data:{view?:Result,error?:string})=>{
      clearTimeout(timer);
      if(data.view)resolve(data.view);
      else reject(Error(data.error||'无法读取'));
      child.kill();
    });
    child.postMessage(choice);
  });
}

export function registerRead(win:BrowserWindow,origin:string){
  const recent=recents(app.getPath('userData'));
  let current:Card|undefined,busy=false;
  const page=origin+'/read.html';
  win.webContents.on('did-start-navigation',()=>{current=undefined;});
  async function open(choice:Choice,pin?:Pin){
    const view=await inspect(choice);
    if(pin&&view.limited)throw Error('原入口暂不可读（'+view.limited+'），请核对原目录和 Git 配置。');
    if(pin&&!same(pin,view))throw Error('路径、仓库或分支有变化，或暂不可读。请核实后重新选择。');
    if(win.isDestroyed()||win.webContents.getURL()!==page)throw Error('页面已切换');
    return current={choice,view};
  }
  ipcMain.handle('desktop:read',async(event,op:string,arg:unknown)=>{
    if(win.isDestroyed()||event.sender!==win.webContents||!event.senderFrame||
       event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==page)throw Error('来源无效');
    if(busy)throw Error('请等待读取结束');
    busy=true;
    try{
      switch(op){
        case 'recent':return await recent.list();
        case 'pick':{
          current=undefined;
          const selection=await dialog.showOpenDialog(win,{title:'选择已有工程根目录',properties:['openDirectory']});
          if(selection.canceled)return null;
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
        case 'legacy':current=undefined;await win.loadURL(origin+'/index.html');return;
      }
      throw Error('此操作不可用');
    }finally{busy=false;}
  });
}
