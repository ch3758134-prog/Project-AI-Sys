import type {Mark,LocalRequest} from './tracking.ts';
export type Plan={
  head:string,base:string|null,observedAt:string,finishedAt:string,work:string|null,source:'cache'|'github',
  relation:string,remaining:number,checked:number,ahead?:number,totalFiles?:number,paths:string[],
  issues:{code:string,oid?:string,name?:string}[],issueCount:number,scopeChecked:boolean,complete:boolean,
  repoId?:number,userId?:number,writeAuthorized:false,formalSyncAuthorized:false
};
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs/promises';

export type Choice={kind:'local',path:string}|{kind:'remote',repo:string,branch:string,login:string};
export type Pin={id:string,choice:Choice,repo:string,branch:string,repoId?:number,workspaceKey?:string};
export type Result={
  resume?:{issues?:{id:number,state?:string,comment?:number,updatedAt?:string}[],locations:string[],items:{id:string,state:string,version:string|null,run?:number,attempt?:number,index:boolean,record:string,delivered:boolean}[],
    gaps:string[],details:{name:string,kind:string,tags?:string[],sha256?:string}[],documents:string[],more:number,omitted:number,suggestion?:string|null},
  attention?:boolean,workspaceKey?:string,mark?:Mark,markError?:string,sinceMark?:number|null,plan?:Plan,limited?:string,repo:string,branch:string,oid:string,repoId?:number,observedAt:string,online:boolean,
  changes?:{modified:number,untracked:number,staged:number,conflict:number},lineEndings?:string,comparison?:string,ahead?:number,cachedOrigin?:string,next:string,
  management:{kind:string,paths:string[],events:number|null,lifecycle:string|null},
  docCount:number,docs:{name:string,text?:string,item?:{sha:string,size:number,mode:string,type:string}}[],
  rows:{title:string,id:string,state:string,delivery:string,expected:string,candidate:string|null,prerequisiteGap?:boolean,valid:boolean|null}[],
  jobs:{exact:boolean,oid:string,run:number,attempt:number,name:string,state:string}[]|null,
  accepted:null|{title:string,event:string,candidate:string|null,reference?:string|null,tested?:string|null,testRun?:number,testAttempt?:number,archived?:boolean,reportAt?:string,scope:string,contractAt?:string,submittedAt?:string,acceptedAt?:string}
};
export type Card={view:Result,choice:Choice};
export type ReviewRequest={doc?:number,work:string,head:string,online:boolean,prior?:string};
export type ReviewResult={matched:boolean,remaining:NonNullable<Result['changes']>,packet:{
  work:string|null,state:string|null,repo:string,branch:string,source:string,head:string,candidate:string|null,
  evidence?:string,automatic?:{matched:number,total:number,inputs:string},document?:{name:string,blob:string},remote:string|null,decision:string,checks:{id:string,result:string,run?:number,number?:number}[],
  errors:string[],preview:{steps:string[],state:string}[]
}};
export type ReadBridge={
  delivery:(request:ReviewRequest)=>Promise<ReviewResult>,
  sync:()=>Promise<void>,
  local:(request:LocalRequest)=>Promise<Card>,readDoc:(index:number)=>Promise<string>,recent:()=>Promise<Pin[]>,pick:()=>Promise<Card|null>,lookup:(data:Choice)=>Promise<Card>,
  reopen:(id:string)=>Promise<Card>,remember:()=>Promise<Pin[]>,forget:(id:string)=>Promise<Pin[]>,
  legacy:()=>Promise<void>
};
export function remoteChoice(raw:unknown):Choice {
  const x=raw as Partial<Extract<Choice,{kind:'remote'}>>;
  if(x?.kind!=='remote'||typeof x.repo!=='string'||typeof x.branch!=='string'||typeof x.login!=='string'||
    !/^[\w-][\w.-]{0,99}\/[\w-][\w.-]{0,99}$/.test(x.repo)||!/^[\w./-]{1,200}$/.test(x.branch)||!/^[a-z0-9-]{0,39}$/i.test(x.login))throw Error('输入无效');
  return {kind:'remote',repo:x.repo,branch:x.branch,login:x.login};
}
function valid(pin:Pin){
  if(!pin||typeof pin.id!=='string'||!/^[0-9a-f-]{36}$/.test(pin.id)||typeof pin.repo!=='string'||typeof pin.branch!=='string')return false;
  const c=pin.choice;
  if(c.kind==='local')return (pin.workspaceKey===undefined||/^[a-f0-9]{64}$/.test(pin.workspaceKey))&&typeof c.path==='string'&&path.isAbsolute(c.path)&&!c.path.includes('\0');
  remoteChoice(c);
  return c.repo===pin.repo&&c.branch===pin.branch&&Number.isSafeInteger(pin.repoId);
}
export function same(pin:Pin,view:Result){
  return !view.limited&&pin.repo===view.repo&&pin.branch===view.branch&&pin.repoId===view.repoId&&(!pin.workspaceKey||pin.workspaceKey===view.workspaceKey);
}
export function recents(dir:string){
  const file=path.join(dir,'desktop-read-v1.json');
  async function list():Promise<Pin[]>{
    try{
      const stat=await fs.lstat(file);
      if(!stat.isFile()||stat.size>131072)throw Error();
      const all=JSON.parse(await fs.readFile(file,'utf8'));
      if(!Array.isArray(all)||all.length>20||!all.every(valid))throw Error();
      return all;
    }catch(e){
      if((e as NodeJS.ErrnoException).code==='ENOENT')return [];
      throw Error('无法读取最近工程，原文件保留');
    }
  }
  async function save(rows:Pin[]){
    const tmp=file+'.'+randomUUID();
    const bytes=JSON.stringify(rows);
    if(Buffer.byteLength(bytes)>131072)throw Error('最近工程记录过大');
    await fs.writeFile(tmp,bytes,{flag:'wx',mode:0o600});
    try{await fs.rename(tmp,file);}finally{await fs.rm(tmp,{force:true});}
    return rows;
  }
  return {list,async add({view,choice}:Card){
    const pin={id:randomUUID(),choice,repo:view.repo,branch:view.branch,repoId:view.repoId,workspaceKey:view.workspaceKey};
    if(view.limited||!valid(pin))throw Error('工程未核实');
    const others=(await list()).filter(p=>JSON.stringify(p.choice)!==JSON.stringify(choice));
    return save([pin,...others].slice(0,20));
  },async remove(id:string){return save((await list()).filter(p=>p.id!==id));}};
}
