import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import type {Item} from '../shared/workspace.ts';

export type RecordRevision=Pick<Item,'id'|'kind'|'title'|'body'|'status'|'version'|'updated'|'source'|'review'|'criteria'|'next'|'references'>;
const hash=(text:string)=>createHash('sha256').update(text).digest('hex');
const identity=/^[A-Za-z0-9_-]{1,120}$/;
export function isRecordRevision(value:unknown):value is string{
 return typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;
}
export function recordSnapshot(item:Item):RecordRevision{
 return {id:item.id,kind:item.kind,title:item.title,body:item.body,status:item.status,version:item.version,updated:item.updated,source:item.source,review:item.review,criteria:item.criteria,next:item.next,references:item.references};
}
/** Exact locally observed record revisions, separate from a user-entered product version. */
export class RecordHistory{
 constructor(privateRoot:string){this.root=privateRoot;}
 private readonly root:string;
 private file(projectId:string,itemId:string,revision:string){
  if(!identity.test(projectId)||!identity.test(itemId)||!isRecordRevision(revision))throw Error('记录版本身份无效');
  return path.join(this.root,projectId,itemId,hash(revision)+'.json');
 }
 async read(projectId:string,itemId:string,revision:string):Promise<RecordRevision>{
  const file=this.file(projectId,itemId,revision);
  const s=await fs.stat(file);if(!s.isFile()||s.size>8*1024*1024)throw Error('历史记录格式或容量无效');
  const value=JSON.parse(await fs.readFile(file,'utf8'));
  if(value.projectId!==projectId||value.record?.id!==itemId||value.record.updated!==revision||typeof value.record.body!=='string'||typeof value.record.title!=='string'||value.hash!==hash(JSON.stringify(value.record)))throw Error('历史记录校验失败，未以当前正文代替');
  return value.record;
 }
 async capture(projectId:string,item:Item):Promise<void>{
  if(item.attachment)return;
  const record=recordSnapshot(item),file=this.file(projectId,item.id,item.updated),text=JSON.stringify({projectId,record,hash:hash(JSON.stringify(record))});
  await fs.mkdir(path.dirname(file),{recursive:true});const temp=file+'.'+randomUUID()+'.tmp';
  try{
   await fs.writeFile(temp,text,{flag:'wx'});
   try{await fs.link(temp,file);}catch(e){
    if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e;
    const saved=await this.read(projectId,item.id,item.updated);
    if(hash(JSON.stringify(saved))!==hash(JSON.stringify(record)))throw Error('同一记录版本出现不同正文，已保留历史，禁止覆盖');
   }
  }finally{await fs.rm(temp,{force:true});}
 }
}
