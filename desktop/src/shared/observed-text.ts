import {parseFixedAssetRoute} from './asset-format.ts';
import {originalTextMatch} from './knowledge-search.ts';
import type {SearchHit} from './knowledge-search.ts';
export type ObservedText={route:string;revision:string;title:string;path:string;text:string;kind:'markdown'|'text'|'code'|'html'|'pdf';page?:number};
export type ObservedIndex={rows:ObservedText[];limited:boolean};
export const emptyObserved:ObservedIndex={rows:[],limited:false};
const identity=(r:ObservedText)=>JSON.stringify([r.route,r.revision,r.page]);
/** A heading can anchor text only inside its still-open HTML section.
 * Keep source-line fallback rather than inventing a link from a closed section,
 * an HTML comment, a script/style block or an unrelated data-id attribute. */
export function htmlOriginalLocation(original:string,at:number,path:string,line:number):string{
 const frames:{section:string;heading:string}[]=[{section:'',heading:''}];
 let opaque='';
 const tags=/<!--[\s\S]*?(?:-->|$)|<\s*(\/?)\s*(section|h[1-6]|script|style|textarea)\b([^>]{0,600})>/gi;
 const actualId=(attrs:string)=>/(?:^|\s)id\s*=\s*(["'])([A-Za-z0-9][A-Za-z0-9_.:-]{0,119})\1/i.exec(attrs)?.[2]||'';
 for(const tag of original.slice(0,at).matchAll(tags)){
  if(tag[0].startsWith('<!--'))continue;
  const kind=tag[2].toLowerCase(),closing=tag[1]==='/';
  if(kind==='script'||kind==='style'||kind==='textarea'){
   if(!closing&&!opaque)opaque=kind;
   else if(closing&&opaque===kind)opaque='';
   continue;
  }
  if(opaque)continue;
  if(kind==='section'){
   if(closing){if(frames.length>1)frames.pop();else frames[0].heading='';}
   else frames.push({section:actualId(tag[3]),heading:''});
  }else if(!closing)frames[frames.length-1].heading=actualId(tag[3]);
 }
 const active=frames[frames.length-1],anchor=active.heading||active.section;
 return anchor?'#'+anchor:(path+' : '+line).slice(0,1000);
}

/** Bounded derived text; never a substitute for the original. */
export function observeText(old:ObservedIndex,input:ObservedText,budget=2000000,capacity=200,perEntry=250000):ObservedIndex{
 if(!input.text.trim()||!input.revision)return old;
 const key=identity(input),text=input.text.slice(0,Math.min(budget,perEntry)),entry={...input,text};
 const existing=old.rows.find(r=>identity(r)===key);
 if(existing?.text===text&&existing.title===entry.title)return text.length<input.text.length&&!old.limited?{...old,limited:true}:old;
 const rows=[...old.rows.filter(r=>identity(r)!==key),entry];
 let total=rows.reduce((n,r)=>n+r.text.length,0),limited=old.limited||text.length<input.text.length;
 while(rows.length>capacity||total>budget){const removed=rows.shift();if(!removed)break;total-=removed.text.length;limited=true;}
 return {rows,limited};
}
export function searchObserved(index:ObservedIndex,query:string,limit=400):{hits:SearchHit[];total:number;limited?:boolean}{
 const q=query.trim();if(!q)return {hits:[],total:0};
 const hits:SearchHit[]=[];let total=0,limited=false;
 for(const row of index.rows){
  let match=originalTextMatch(row.text,q),count=0,inspected=0,previousEnd=0,previousLocation='';
  if(!match)continue;total++;
  // A nearby match can be in another source line or HTML section even when
  // the preceding excerpt already contains its text. Preserve its own locator.
  // Bound candidate inspections as well as output for dense repeated terms.
  while(match&&count<3&&hits.length<limit&&inspected<64){
   const {at,length}=match,line=row.text.slice(0,at).split(/\r\n|\r|\n/).length,start=Math.max(0,at-85),end=Math.min(row.text.length,at+length+140);
   const location=row.kind==='pdf'?'PDF 第 '+row.page+' 页':row.kind==='html'?htmlOriginalLocation(row.text,at,row.path,line):row.path+' : '+line;
   inspected++;
   if(location===previousLocation&&at+length<=previousEnd){
    match=originalTextMatch(row.text,q,at+length);continue;
   }
   hits.push({route:row.route,title:row.title,revision:row.revision,kind:row.kind==='pdf'?'已读 PDF 文字':'已读原件正文',location,match:row.kind==='html'?'HTML 原文':'原件文本',reference:{route:row.route,revision:row.revision,location:(location||'').slice(0,1000),title:row.title.slice(0,200),quote:row.text.slice(start,end).slice(0,4000)},snippet:(start?'…':'')+row.text.slice(start,end)+(end<row.text.length?'…':''),score:3});
   count++;previousEnd=end;previousLocation=location;
   match=originalTextMatch(row.text,q,at+length);
  }
  if(match)limited=true;
 }
 return {hits,total,...(limited||index.limited?{limited:true}:{})};
}

export function parseObservedText(value:unknown):ObservedText{
 if(!value||typeof value!=='object')throw Error('检索索引条目无效');
 const r=value as ObservedText;
 if(typeof r.route!=='string'||r.route.length>2200||typeof r.revision!=='string'||typeof r.title!=='string'||!r.title.trim()||r.title.length>1000||typeof r.path!=='string'||!r.path||r.path.length>2200||typeof r.text!=='string'||r.text.length>250001||!['markdown','text','code','html','pdf'].includes(r.kind))throw Error('检索索引字段无效');
 const local=/^item:[A-Za-z0-9_-]{1,120}$/.test(r.route),engine=/^engine-file:([A-Za-z0-9_-]{1,120}):(.+)$/.exec(r.route),remote=parseFixedAssetRoute(r.route);
 if(!(local||engine||remote)||((local||engine)&&!/^[a-f0-9]{64}$/.test(r.revision))||(remote&&remote.sha!==r.revision))throw Error('检索索引版本无效');
 const encoded=engine?.[2];if(encoded){const path=decodeURIComponent(encoded);if(encodeURIComponent(path)!==encoded||path.split('/').some(s=>!s||s==='.'||s==='..'||s.toLowerCase()==='.git'||/[\\:\x00-\x1f]/.test(s)))throw Error('检索索引路径无效');}
 if(r.kind==='pdf'?(!Number.isSafeInteger(r.page)||r.page!<1||r.page!>1000000):r.page!==undefined)throw Error('检索索引页码无效');
 return {route:r.route,revision:r.revision,title:r.title,path:r.path,text:r.text,kind:r.kind,...(r.page!==undefined?{page:r.page}:{})};
}
export function parseObservedIndex(value:unknown):ObservedIndex{
 if(!value||typeof value!=='object')throw Error('检索索引无效');
 const r=value as ObservedIndex;if(typeof r.limited!=='boolean'||!Array.isArray(r.rows)||r.rows.length>200)throw Error('检索索引容量无效');
 const rows=r.rows.map(parseObservedText);
 if(rows.reduce((n,r)=>n+r.text.length,0)>2000000||rows.some(r=>r.text.length>250000)||new Set(rows.map(identity)).size!==rows.length)throw Error('检索索引容量或身份无效');
 return {rows,limited:r.limited};
}
export function mergeObserved(saved:ObservedIndex,current:ObservedIndex):ObservedIndex{
 return current.rows.reduce((a,r)=>observeText(a,r),{...saved,limited:saved.limited||current.limited});
}
