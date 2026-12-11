import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {emptyObserved,observeText,parseObservedIndex,parseObservedText} from '../shared/observed-text.ts';
import type {ObservedIndex,ObservedText} from '../shared/observed-text.ts';

/** Project-scoped derived index. Caller serializes writes using the existing IPC queue. */
export class ObservedStore {
 private readonly root:string;
 constructor(root:string){this.root=root;}
 private file(pid:string){if(!/^[A-Za-z0-9_-]{1,120}$/.test(pid))throw Error('项目身份无效');return path.join(this.root,pid+'.json');}
 async read(pid:string):Promise<ObservedIndex>{
  const file=this.file(pid);
  try{
   const stat=await fs.lstat(file);if(!stat.isFile()||stat.isSymbolicLink()||stat.size>16*1024*1024)throw Error('派生检索索引异常');
   const v=JSON.parse(await fs.readFile(file,'utf8'));
   if(v.schema!==1||v.projectId!==pid)throw Error('派生检索索引身份无效');
   return parseObservedIndex(v.index);
  }catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return emptyObserved;throw e;}
 }
 async add(pid:string,input:ObservedText):Promise<void>{
  const row=parseObservedText(input),file=this.file(pid),old=await this.read(pid),next=observeText(old,row);
  if(next===old)return;
  const temp=file+'.'+randomUUID()+'.tmp';
  await fs.mkdir(this.root,{recursive:true});
  try{await fs.writeFile(temp,JSON.stringify({schema:1,projectId:pid,index:next}),{flag:'wx'});await fs.rename(temp,file);}
  finally{await fs.rm(temp,{force:true});}
 }
}
