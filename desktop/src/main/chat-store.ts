import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {changeChats,emptyChats,parseChats} from '../shared/chat-routing.ts';
import type {ChatCommand,Chats} from '../shared/chat-routing.ts';

export class ChatStore{
 private root:string;
 constructor(root:string){this.root=root;}
 private file(pid:string){if(!/^[A-Za-z0-9_-]{1,120}$/.test(pid))throw Error('项目身份无效');return path.join(this.root,pid+'.json');}
 async read(pid:string):Promise<Chats>{
  try{return parseChats(JSON.parse(await fs.readFile(this.file(pid),'utf8')));}
  catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return emptyChats();throw e;}
 }
 async change(pid:string,revision:number,cmd:ChatCommand):Promise<Chats>{
  const next=changeChats(await this.read(pid),revision,cmd,randomUUID(),new Date().toISOString());
  await fs.mkdir(this.root,{recursive:true});
  const file=this.file(pid),tmp=file+'.'+randomUUID()+'.tmp';
  try{await fs.writeFile(tmp,JSON.stringify(next,null,2),{flag:'wx'});await fs.rename(tmp,file);}finally{await fs.rm(tmp,{force:true});}
  return next;
 }
}
