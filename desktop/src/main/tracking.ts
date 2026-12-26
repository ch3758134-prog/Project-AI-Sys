import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import type {Result} from './read-model.ts';

export type Mark={
  key:string,revision:string,first:string,oid:string,at:string,focus:string,note:string,paused:boolean,
  counts:string
};
export type LocalRequest={
  action:'check'|'refresh'|'mark'|'pause'|'resume'|'remove',key:string,revision:string,
  focus:string,note?:string,login?:string
};
const token=(s:unknown)=>typeof s==='string'&&/^[\da-f-]{36}$/.test(s);
const validSha=(s:unknown)=>typeof s==='string'&&/^[\da-f]{40}$/.test(s);
export function permittedFocus(v:Result,f:string){
  return f===''||v.docs.some(d=>'file:'+d.name===f)||v.rows.some(w=>'work:'+w.id===f);
}
export function tracking(dir:string){
  function location(key:string){
    if(!/^[\da-f]{64}$/.test(key))throw Error('副本标识无效');
    return path.join(dir,'local-d3-'+key+'.json');
  }
  async function load(key:string):Promise<Mark|undefined>{
    const file=location(key);
    try{
      const stat=await fs.lstat(file);
      if(!stat.isFile()||stat.nlink!==1||stat.size>16384)throw Error();
      const m=JSON.parse(await fs.readFile(file,'utf8'));
      if(m.key!==key||!validSha(m.first)||!validSha(m.oid)||!token(m.revision)||
        typeof m.focus!=='string'||typeof m.note!=='string'||m.note.length>500||typeof m.counts!=='string'||
        typeof m.paused!=='boolean'||typeof m.at!=='string'||!Number.isFinite(Date.parse(m.at)))throw Error();
      return m;
    }catch(e){
      if((e as NodeJS.ErrnoException).code==='ENOENT')return;
      throw Error('本机停点记录无法读取，已保留原件。');
    }
  }
  async function change(v:Result,r:LocalRequest){
    if(!r.key||r.key!==v.workspaceKey||!validSha(v.oid)||!v.changes)throw Error('副本已变化');
    const file=location(r.key),lock=file+'.lock',tmp=file+'.'+randomUUID();
    try{await fs.writeFile(lock,'',{flag:'wx',mode:0o600});}
    catch{throw Error('本机记录正在使用或不可写，请核对后重试。');}
    try{
      const old=await load(r.key);
      if((old?.revision??'')!==r.revision)throw Error('停点已变化，请重新打开工程。');
      if(r.action==='remove'&&old){await fs.unlink(file);return;}
      const revision=randomUUID();
      let next:Mark;
      if(r.action==='mark'){
        if(!permittedFocus(v,r.focus)||typeof r.note!=='string'||r.note.length>500||
          /-{5}BEGIN .*PRIVATE KEY-{5}|github[_]pat_|gh[pousr]_[A-Za-z0-9]{20,}/.test(r.note))throw Error('请核对关注项与备注，不要保存凭据。');
        const c=v.changes;
        next={key:r.key,revision,first:old?.first??v.oid,oid:v.oid,at:new Date().toISOString(),
          focus:r.focus,note:r.note.trim(),paused:old?.paused??false,
          counts:[c.staged,c.modified,c.untracked,c.conflict].join('/')};
      }else if(old&&(r.action==='pause'||r.action==='resume')){
        next={...old,revision,paused:r.action==='pause'};
      }else throw Error('操作无效');
      await fs.writeFile(tmp,JSON.stringify(next),{flag:'wx',mode:0o600});
      await fs.rename(tmp,file);
      return next;
    }finally{await fs.rm(tmp,{force:true});await fs.unlink(lock);}
  }
  return {load,change};
}
