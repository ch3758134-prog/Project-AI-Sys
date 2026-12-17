import {parseFixedAssetRoute} from './asset-format.ts';
import type {Workspace} from './workspace.ts';
import type {State} from './management.ts';

/** Local object relations only. Formal work state always belongs to the M2 journal. */
export type WorkLink={workId:string;route:string;revision?:string;location?:string;quote?:string};
export type LinkCommand={kind:'attach';link:WorkLink}|{kind:'detach';workId:string;route:string};
const id=/^[A-Za-z0-9][A-Za-z0-9_.-]{0,119}$/;
function field(value:unknown,max:number,required=false):string|undefined{
 if(value===undefined&&!required)return undefined;
 if(typeof value!=='string'||value.length>max||required&&!value.trim()||/[\x00]/.test(value))throw Error('关联信息无效');
 return value;
}
export function objectRoute(route:unknown):string{
 const r=field(route,2200,true)!;
 if(/^(area|topic|item|source|suggestion):[A-Za-z0-9][A-Za-z0-9_.-]{0,119}$/.test(r))return r;
 if(parseFixedAssetRoute(r))return r;
 const m=/^engine-file:([A-Za-z0-9][A-Za-z0-9_.-]{0,119}):(.+)$/.exec(r);
 if(m){let name:string;try{name=decodeURIComponent(m[2]);}catch{throw Error('资料路径编码无效');}
  if(name.split('/').some(x=>!x||x==='.'||x==='..'||x.toLowerCase()==='.git'||/[\\:\x00-\x1f]/.test(x))||encodeURIComponent(name)!==m[2])throw Error('资料路径无效');
  return r;
 }
 throw Error('关联对象类型无效');
}
export function parseWorkLinks(raw:unknown):WorkLink[]{
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>10000)throw Error('本地工作关联格式无效');
 const keys=new Set<string>();
 return raw.map(x=>{
  if(!x||typeof x!=='object'||typeof x.workId!=='string'||!id.test(x.workId))throw Error('正式工作身份无效');
  const route=objectRoute(x.route),key=x.workId+'\n'+route;
  if(keys.has(key))throw Error('重复的工作关联');keys.add(key);
  return {workId:x.workId,route,...(x.revision===undefined?{}:{revision:field(x.revision,300)}),...(x.location===undefined?{}:{location:field(x.location,1000)}),...(x.quote===undefined?{}:{quote:field(x.quote,4000)})};
 });
}
export function hasObject(data:Workspace,route:string,repo:string,engineIds:readonly string[]=[],repositories:readonly string[]=[]):boolean{
 if(route.startsWith('area:'))return data.items.some(x=>x.kind==='area'&&'area:'+x.id===route);
 if(route.startsWith('topic:'))return !!data.structure?.value.nodes.some(x=>'topic:'+x.id===route)||!!data.projectView?.value.topics.some(x=>'topic:'+x.id===route);
 if(route.startsWith('item:'))return data.items.some(x=>'item:'+x.id===route);
 if(route.startsWith('source:file:'))return !!repo;
 if(route.startsWith('source:repo:')){const fixed=parseFixedAssetRoute(route);return !!fixed&&repositories.some(r=>r.toLowerCase()===fixed.repo);}
 if(route.startsWith('engine-file:'))return engineIds.includes(route.split(':')[1]);
 if(route.startsWith('suggestion:'))return !!data.projectView?.value.actions.some(x=>'suggestion:'+x.id===route);
 return !!data.projectView?.value.sources.some(x=>'source:'+x.id===route);
}
export function changeWorkLinks(data:Workspace,state:State,repo:string,command:LinkCommand,engineIds:readonly string[]=[],repositories:readonly string[]=[]):WorkLink[]{
 const old=parseWorkLinks(data.workLinks);
 if(!command||!['attach','detach'].includes(command.kind))throw Error('无效关联操作');
 if(command.kind==='detach'){
  const route=objectRoute(command.route);
  if(typeof command.workId!=='string'||!id.test(command.workId))throw Error('工作身份无效');
  return old.filter(x=>x.workId!==command.workId||x.route!==route);
 }
 const link=parseWorkLinks([command.link])[0];
 if(!state.works.some(w=>w.id===link.workId))throw Error('正式工作不存在');
 if(!hasObject(data,link.route,repo,engineIds,repositories))throw Error('关联对象不存在');
 const previous=old.find(x=>x.workId===link.workId&&x.route===link.route);
 if(previous){if(link.quote&&previous.quote&&(link.quote!==previous.quote||link.revision!==previous.revision||link.location!==previous.location))throw Error('已有其他原文引用，保留原引用；请建立独立笔记后关联');return parseWorkLinks(old.map(x=>x===previous?{...previous,...link,...(!link.quote&&previous.quote?{revision:previous.revision,location:previous.location,quote:previous.quote}:{})}:x));}
 return parseWorkLinks([...old,link]);
}
export function linksAt(data:Workspace,route:string){return (data.workLinks||[]).filter(l=>l.route===route);}
export function linksFor(data:Workspace,workId:string){return (data.workLinks||[]).filter(l=>l.workId===workId);}

/** Persist private context before the formal event is written. Never infer identity from title. */
export function stageWorkLinks(data:Workspace,workId:string,links:Omit<WorkLink,'workId'>[],repo:string,engineIds:readonly string[]=[],repositories:readonly string[]=[]):WorkLink[]{
 const pending=parseWorkLinks(data.pendingWorkLinks);
 if(!Array.isArray(links)||links.length>100)throw Error('工作关联数量无效');
 const next=parseWorkLinks(links.map(l=>({...l,workId})));
 if(next.some(l=>!hasObject(data,l.route,repo,engineIds,repositories)))throw Error('关联对象已变化，请重新选择');
 if(pending.some(l=>l.workId===workId))throw Error('关联事件已存在');
 return parseWorkLinks([...pending,...next]);
}
/** Promote an entire event group atomically, or preserve it for recovery. */
export function recoverWorkLinks(data:Workspace,state:State,repo:string,engineIds:readonly string[]=[],repositories:readonly string[]=[]):{workLinks:WorkLink[];pendingWorkLinks:WorkLink[];changed:boolean}{
 let workLinks=parseWorkLinks(data.workLinks);
 const pending=parseWorkLinks(data.pendingWorkLinks),remaining:WorkLink[]=[];
 for(const workId of new Set(pending.map(l=>l.workId))){
  const group=pending.filter(l=>l.workId===workId);
  if(!state.works.some(w=>w.id===workId&&w.state!=='cancelled')){remaining.push(...group);continue;}
  try{
   let next=workLinks;
   for(const link of group){
    const previous=next.find(x=>x.workId===link.workId&&x.route===link.route);
    if(previous&&JSON.stringify(previous)!==JSON.stringify(link))throw Error('已有不同版本的关联，保留待核对资料');
    next=changeWorkLinks({...data,workLinks:next},state,repo,{kind:'attach',link},engineIds,repositories);
   }
   workLinks=next;
  }catch{remaining.push(...group);}
 }
 return {workLinks,pendingWorkLinks:remaining,changed:remaining.length!==pending.length};
}
