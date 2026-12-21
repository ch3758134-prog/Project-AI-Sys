/** Private local conversation routing. It never grants remote implementation authority. */
export type WebChatTarget={kind:'web';provider:'chatgpt';url:string};
export type LocalChatTarget={kind:'local';provider:string;sessionId:string};
export type ChatTarget=WebChatTarget|LocalChatTarget;
export type ChatRole={id:string;title:string;scope:string;current?:ChatVersion;history:ChatVersion[];branches:ChatVersion[]};
export type ChatVersion={id:string;target:ChatTarget;url?:string;at:string;note:string;handoff?:string;parent?:string;promotedFrom?:{parent:string;note:string;at:string}};
export type Chats={schema:1;revision:number;manager:string;roles:ChatRole[]};
export type ChatCommand=
 |{kind:'role';id:string;title:string;scope:string}
 |{kind:'manager';id:string}
 |{kind:'promote';id:string;branchId:string;note:string;handoff:string}
 |{kind:'bind'|'replace'|'branch';id:string;url?:string;target?:ChatTarget;note:string;handoff?:string;title?:string;manager?:boolean};
export const emptyChats=():Chats=>({schema:1,revision:0,manager:'',roles:[]});
function check(ok:unknown,message:string):asserts ok{if(!ok)throw Error(message);}
function value(x:unknown,max=2000,empty=false):string{check(typeof x==='string'&&x.length<=max&&(empty||x.trim()),'必要信息缺失或过长');return x.trim();}
export function chatUrl(raw:string):string{
 const u=new URL(value(raw,2048));
 check(u.origin==='https://chatgpt.com'&&!u.username&&!u.password,'请输入 ChatGPT 原对话地址');
 check(/^\/(?:g\/g-[A-Za-z0-9_-]+\/)?c\/[A-Za-z0-9_-]{8,128}\/?$/.test(u.pathname),'请输入浏览器地址栏中的原对话链接，不是首页、项目首页或分享链接');
 return u.origin+u.pathname.replace(/\/$/,'');
}
function parseTarget(raw:unknown,legacyUrl?:unknown):ChatTarget{
 if(raw===undefined)return {kind:'web',provider:'chatgpt',url:chatUrl(value(legacyUrl,2048))};
 check(raw!==null&&typeof raw==='object','会话目标无效');
 const t=raw as Record<string,unknown>;
 if(t.kind==='web'){
  check(t.provider==='chatgpt'&&typeof t.url==='string','网页会话提供方无效');
  const url=chatUrl(t.url);
  if(legacyUrl!==undefined)check(chatUrl(value(legacyUrl,2048))===url,'网页地址与会话目标不一致');
  return {kind:'web',provider:'chatgpt',url};
 }
 if(t.kind==='local'){
  const provider=value(t.provider,64).toLowerCase(),sessionId=value(t.sessionId,512);
  check(/^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/.test(provider),'本地 Harness 标识无效');
  check(!/[\u0000-\u001f\u007f]/.test(sessionId),'本地会话 ID 含有控制字符');
  check(legacyUrl===undefined,'本地会话不能保存网页地址');
  return {kind:'local',provider,sessionId};
 }
 throw Error('会话目标类型无效');
}
export function chatIdentity(url:string){return chatUrl(url).split('/').at(-1)!;}
export function targetIdentity(target:ChatTarget){return target.kind==='web'?'web:'+chatIdentity(target.url):'local:'+target.provider+':'+target.sessionId;}
export function parseChats(raw:unknown):Chats{
 const x=raw as Chats;check(x&&x.schema===1&&Number.isSafeInteger(x.revision)&&x.revision>=0&&Array.isArray(x.roles)&&x.roles.length<=200,'对话记录无效');
 const roles=new Set<string>(),versions=new Set<string>(),targets=new Set<string>();
 function ver(v:ChatVersion):ChatVersion{
  check(v&&typeof v==='object','对话版本无效');
  const id=value(v.id,120);check(!versions.has(id),'重复版本');versions.add(id);
  const target=parseTarget(v.target,v.url),key=targetIdentity(target);check(!targets.has(key),'同一个会话不能重复绑定');targets.add(key);
  check(Number.isFinite(Date.parse(v.at)),'时间无效');
  return {id,target,...(target.kind==='web'?{url:target.url}:{}),at:v.at,note:value(v.note,2000,true),handoff:v.handoff===undefined?undefined:value(v.handoff,10000),parent:v.parent===undefined?undefined:value(v.parent,120),promotedFrom:v.promotedFrom===undefined?undefined:{parent:value(v.promotedFrom.parent,120),note:value(v.promotedFrom.note,2000),at:value(v.promotedFrom.at,100)}};
 }
 const parsed=x.roles.map(r=>{
  const id=value(r.id,120);check(!roles.has(id)&&Array.isArray(r.history)&&Array.isArray(r.branches),'重复角色或记录无效');roles.add(id);
  const history=r.history.map(ver),current=r.current?ver(r.current):undefined,branches=r.branches.map(ver),primary=[...history,...(current?[current]:[])];
  check(primary.every((v,i)=>i===0?!v.parent:v.parent===primary[i-1].id),'对话代次链无效');
  check(branches.every(v=>primary.some(p=>p.id===v.parent)),'探索分支缺少来源');
  check(primary.every((v,i)=>!v.promotedFrom||primary.slice(0,i).some(p=>p.id===v.promotedFrom!.parent)&&Number.isFinite(Date.parse(v.promotedFrom.at))),'探索接续来源无效');
  return {id,title:value(r.title,200),scope:value(r.scope,2000,true),current,history,branches};
 });
 const manager=value(x.manager,120,true);check(!manager||roles.has(manager),'总管理角色不存在');
 return {schema:1,revision:x.revision,manager,roles:parsed};
}
export function changeChats(old:Chats,revision:number,cmd:ChatCommand,versionId:string,at:string):Chats{
 check(old.revision===revision,'对话关联已变化，请刷新');const next=structuredClone(old);
 const id=value(cmd.id,120);let r=next.roles.find(x=>x.id===id);
 switch(cmd.kind){
 case 'role':{const title=value(cmd.title,200),scope=value(cmd.scope,2000,true);if(r){r.title=title;r.scope=scope;}else next.roles.push({id,title,scope,history:[],branches:[]});break;}
 case 'manager':check(r,'先登记角色');next.manager=id;break;
 case 'promote':{check(r?.current,'先绑定当前对话');const branch=r.branches.find(v=>v.id===cmd.branchId);check(branch?.parent,'探索分支不存在');const prior=r.current;r.history.push(prior);r.branches=r.branches.filter(v=>v.id!==branch.id);r.current={...branch,at,note:value(cmd.note,2000),handoff:value(cmd.handoff,10000),parent:prior.id,promotedFrom:{parent:branch.parent,note:branch.note,at:branch.at}};break;}
 case 'bind':case 'replace':case 'branch':{
  if(!r&&cmd.kind==='bind'){r={id,title:value(cmd.title,200),scope:'',history:[],branches:[]};next.roles.push(r);}
  check(r,'先登记角色');check(cmd.kind==='bind'?!r.current:!!r.current,'请使用对应的首次绑定或换代操作');
  check(!(cmd.target&&cmd.url!==undefined),'会话目标只能选择一种格式');
  const target=parseTarget(cmd.target,cmd.url),note=value(cmd.note,2000,cmd.kind==='bind');
  const v:ChatVersion={id:versionId,target,...(target.kind==='web'?{url:target.url}:{}),at,note,parent:r.current?.id};
  if(cmd.kind==='replace'){v.handoff=value(cmd.handoff,10000);r.history.push(r.current!);r.current=v;}
  else if(cmd.kind==='branch'){r.branches.push(v);}
  else r.current=v;
  if(cmd.manager===true&&cmd.kind==='bind')next.manager=id;
  break;
 }
 default:throw Error('未知对话操作');
 }
 next.revision++;return parseChats(next);
}
export function routedChat(chats:Chats,role?:string){return chats.roles.find(r=>r.id===(role||chats.manager))?.current;}

/** Portable clipboard text is independent of local chat routing. Open a target only on explicit request. */
export async function deliverContinuation(text:string,target:ChatTarget|undefined,openBound:boolean,io:{copy:(text:string)=>Promise<unknown>;open:(url:string)=>Promise<unknown>}):Promise<'copied'|'web'|'local'>{
 await io.copy(text);
 if(!openBound||!target)return 'copied';
 if(target.kind==='local')return 'local';
 await io.open(target.url);return 'web';
}
