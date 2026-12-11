import {parseFixedAssetRoute} from './asset-format.ts';
/** Private local research citations, distinct from formal work. */
export type ResearchReference={route:string;revision:string;location:string;quote:string;title:string};
export function parseResearchReferences(raw:unknown):ResearchReference[]{
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>100)throw Error('研究引用数量无效');
 const keys=new Set<string>();
 return raw.map(v=>{
  if(!v||typeof v!=='object')throw Error('研究引用无效');
  const {route,revision,location,quote,title}=v;
  if(typeof route!=='string'||route.length>2200||typeof revision!=='string'||typeof location!=='string'||location.length>1000||typeof quote!=='string'||!quote.trim()||quote.length>4000||typeof title!=='string'||!title.trim()||title.length>200||[route,revision,location,quote,title].some(x=>x.includes('\0')))throw Error('研究引用字段无效');
  const local=/^item:([A-Za-z0-9_-]{1,120})$/.exec(route),engine=/^engine-file:([A-Za-z0-9_-]{1,120}):(.+)$/.exec(route),remote=parseFixedAssetRoute(route);
  if(!local&&!engine&&!remote)throw Error('研究引用不是实际原件');
  const sha=/^[a-f0-9]{64}$/.test(revision),stamp=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(revision)&&Number.isFinite(Date.parse(revision))&&new Date(revision).toISOString()===revision;
  if(local&&!sha&&!stamp||engine&&!sha||remote&&revision!==remote.sha)throw Error('研究引用缺少确切版本');
  const encoded=engine?.[2];
  if(encoded){let path:string;try{path=decodeURIComponent(encoded);}catch{throw Error('研究引用路径无效');}
   if(encodeURIComponent(path)!==encoded||path.split('/').some(s=>!s||s==='.'||s==='..'||s.toLowerCase()==='.git'||/[\\:\x00-\x1f]/.test(s)))throw Error('研究引用路径无效');
  }
  const key=JSON.stringify([route,revision,location,quote]);if(keys.has(key))throw Error('重复研究引用');keys.add(key);
  return {route,revision,location,quote,title};
 });
}
export function notesReferencing<T extends {id:string;references?:ResearchReference[]}>(items:readonly T[],route:string):T[]{return items.filter(i=>i.references?.some(r=>r.route===route));}
export function appendReferences(old:ResearchReference[],added:ResearchReference[]):ResearchReference[]{
 const key=(r:ResearchReference)=>JSON.stringify([r.route,r.revision,r.location,r.quote]);
 return parseResearchReferences([...new Map([...old,...added].map(r=>[key(r),r])).values()]);
}
