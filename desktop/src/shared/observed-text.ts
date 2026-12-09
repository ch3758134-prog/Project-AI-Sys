import type {SearchHit} from './knowledge-search.ts';
export type ObservedText={route:string;revision:string;title:string;path:string;text:string;kind:'markdown'|'text'|'code'|'html'|'pdf';page?:number};
export type ObservedIndex={rows:ObservedText[];limited:boolean};
export const emptyObserved:ObservedIndex={rows:[],limited:false};
const identity=(r:ObservedText)=>JSON.stringify([r.route,r.revision,r.page]);
/** Derived, session-local text only. No additional copies on disk or network reads. */
export function observeText(old:ObservedIndex,input:ObservedText,budget=2000000,capacity=200,perEntry=250000):ObservedIndex{
 if(!input.text.trim()||!input.revision)return old;
 const key=identity(input),text=input.text.slice(0,Math.min(budget,perEntry)),entry={...input,text};
 const existing=old.rows.find(r=>identity(r)===key);
 if(existing?.text===text&&existing.title===entry.title)return old;
 const rows=[...old.rows.filter(r=>identity(r)!==key),entry];
 let total=rows.reduce((n,r)=>n+r.text.length,0),limited=old.limited||text.length<input.text.length;
 while(rows.length>capacity||total>budget){const removed=rows.shift();if(!removed)break;total-=removed.text.length;limited=true;}
 return {rows,limited};
}
export function searchObserved(index:ObservedIndex,query:string,limit=400):{hits:SearchHit[];total:number}{
 const q=query.trim().toLocaleLowerCase();if(!q)return {hits:[],total:0};
 const hits:SearchHit[]=[];let total=0;
 for(const row of index.rows){
  const at=row.text.toLocaleLowerCase().indexOf(q);if(at<0)continue;total++;
  if(hits.length>=limit)continue;
  const line=row.text.slice(0,at).split(/\r\n|\r|\n/).length,start=Math.max(0,at-85),end=Math.min(row.text.length,at+q.length+140);
  const location=row.kind==='pdf'?'PDF 第 '+row.page+' 页':row.kind==='html'?undefined:row.path+' : '+line;
  hits.push({route:row.route,title:row.title,revision:row.revision,kind:row.kind==='pdf'?'已读 PDF 文字':'已读原件正文',location,match:row.kind==='html'?'HTML 原文':'原件文本',snippet:(start?'…':'')+row.text.slice(start,end)+(end<row.text.length?'…':''),score:3});
 }
 return {hits,total};
}
