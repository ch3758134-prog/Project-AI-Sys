import fs from 'node:fs/promises';
import {scoped,readSource} from './files.ts';
export type SearchResult={path:string;line:number;text:string};
export type EngineeringSearch={results:SearchResult[];scanned:number;directories:number;unreadable:number;excluded:number;unsupported:number;limits:string[];query:string};
const ignored=new Set(['.git','node_modules','objects','listings','dist','out','vendor','build','.venv']);
const supported=/\.(c|h|cpp|hpp|cc|cxx|s|asm|cs|js|jsx|ts|tsx|json|md|markdown|txt|log|py|xml|uvprojx|html?|css|vue|ya?ml|ini|cmake|csv|dbc|hex)$/i;
export async function searchEngineering(root:string,query:string,bounds={files:4000,dirs:1000,results:300}):Promise<EngineeringSearch>{
 if(typeof query!=='string'||!query.trim()||query.length>160||/[\r\n\0]/.test(query))throw Error('输入单行搜索词（1–160 字符）');
 const q=query.trim().toLocaleLowerCase(),summary:EngineeringSearch={results:[],scanned:0,directories:0,unreadable:0,excluded:0,unsupported:0,limits:[],query:query.trim()};
 const pending=[''];let stopped=false;
 while(pending.length&&!stopped){
  if(summary.directories>=bounds.dirs){summary.limits.push('目录数量上限');break;}
  const relative=pending.pop()!;summary.directories++;
  let entries;try{entries=await fs.readdir(await scoped(root,relative),{withFileTypes:true});}catch{summary.unreadable++;continue;}
  entries.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
  for(const entry of entries){
   const file=relative?relative+'/'+entry.name:entry.name;
   if(entry.isSymbolicLink()||ignored.has(entry.name.toLowerCase())){summary.excluded++;continue;}
   if(entry.isDirectory()){pending.push(file);continue;}
   if(!entry.isFile()||(!supported.test(entry.name)&&!['CMakeLists.txt','Makefile','Kconfig'].includes(entry.name))){summary.unsupported++;continue;}
   if(summary.scanned>=bounds.files){summary.limits.push('文本文件数量上限');stopped=true;break;}
   summary.scanned++;
   let source;try{source=await readSource(root,file);}catch{summary.unreadable++;continue;}
   const lines=source.text.split(/\r\n|\r|\n/);
   for(let i=0;i<lines.length;i++){
    const at=lines[i].toLocaleLowerCase().indexOf(q);if(at<0)continue;
    if(summary.results.length>=bounds.results){summary.limits.push('命中数量上限');stopped=true;break;}
    const start=Math.max(0,at-150),end=Math.min(lines[i].length,at+q.length+150);
    summary.results.push({path:file,line:i+1,text:(start?'…':'')+lines[i].slice(start,end)+(end<lines[i].length?'…':'')});
   }
   if(stopped)break;
  }
 }
 return summary;
}
