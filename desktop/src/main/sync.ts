import {dialog,ipcMain,utilityProcess,type BrowserWindow} from 'electron';
import path from 'node:path';

type View={state:string,head?:string,code?:string};
function invoke(action:string,root?:string,expected?:string,parent?:string,win?:BrowserWindow){
 return new Promise<View>((resolve,reject)=>{
  const child=utilityProcess.fork(path.join(__dirname,'sync-worker.cjs'),[],{serviceName:'Project sync'});
  // The detached credential exchange has no send path. Closing the page cancels the worker.
  const abort=()=>{child.kill();reject(Error('页面已关闭，后续请先核对回执。'));};
  const page=win?.webContents;
  page?.once('destroyed',abort);
  page?.once('did-start-navigation',abort);
  child.once('exit',()=>{
    if(page&&!page.isDestroyed()){
      page.removeListener('destroyed',abort);
      page.removeListener('did-start-navigation',abort);
    }
  });
  const timer=setTimeout(()=>{child.kill();reject(Error('操作超时，请先核对上次结果。'));},120000);
  child.once('exit',()=>{clearTimeout(timer);reject(Error('操作已中断，请核对回执。'));});
  child.once('message',(data:View)=>{clearTimeout(timer);resolve(data);child.kill();});
  child.postMessage({action,root,expected,parent});
 });
}
export function registerSync(win:BrowserWindow,origin:string){
 let root:string|undefined,expected:string|undefined,busy=false;
 const page=origin+'/sync.html';
 ipcMain.handle('desktop:managed',async(event,action:string)=>{
   if(win.isDestroyed()||event.sender!==win.webContents||event.senderFrame!==event.sender.mainFrame||
      event.senderFrame?.url!==page)throw Error('页面已变化');
   if(!['back','choose','inspect','exercise','enable','save','stop','resume','reconcile','receive','detach','unlock'].includes(action))
     throw Error('不支持此操作');
   if(action==='stop'&&root)return invoke('stop',root);
   if(busy)throw Error('操作仍在进行');
   busy=true;
   try{
     if(action==='back'){root=undefined;expected=undefined;await win.loadURL(origin+'/read.html');return;}
     let parent:string|undefined;
     if(action==='choose'||action==='receive'){
       const selection=await dialog.showOpenDialog(win,{properties:['openDirectory'],
         title:action==='choose'?'选择本地独立副本':'选择接续位置，将在其中创建新的独立目录'});
       if(selection.canceled)return {state:'cancelled'};
       if(action==='choose'){root=selection.filePaths[0];expected=undefined;action='inspect';}
       else parent=selection.filePaths[0];
     }
     if(win.isDestroyed()||win.webContents.getURL()!==page)throw Error('页面已变化');
     if(action==='receive'){
       const approved=await invoke('inspect',root);
       if(!approved.head||approved.head!==expected)throw Error('版本已变化，请刷新');
     }
     const result=await invoke(action,root,expected,parent,win);
     if(action==='inspect')expected=result.head;
     return result;
   }finally{busy=false;}
 });
 return async (source?:string)=>{
   root=source;expected=undefined;
   await win.loadURL(page);
 };
}
