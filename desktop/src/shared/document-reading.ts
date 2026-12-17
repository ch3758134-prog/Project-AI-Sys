/** Stable heading anchors and relative resources for original document reading. */
export function headingAnchors(titles:readonly string[]):string[]{
 const used=new Set<string>();
 return titles.map(title=>{
  const base=title.trim().toLowerCase().replace(/[^\p{L}\p{N}\p{M}\s_-]/gu,'').replace(/\s+/g,'-')||'section';
  let id=base,i=1;while(used.has(id))id=base+'-'+i++;used.add(id);return id;
 });
}
/** A source-line HTML citation cannot be inferred from rendered text nodes. Show the real raw HTML at its original line; ordinary anchored HTML keeps the human reading view. */
export function readerInitialMode(html:boolean,plain:boolean,line?:number):'read'|'raw'{
 return html&&!plain&&Number.isSafeInteger(line)&&Number(line)>0?'raw':'read';
}
/** Only relative document paths, never drive paths, URLs or a path outside the declared root. */
export function relativeResource(document:string,href:string):{path:string;hash:string}|null{
 if(typeof href!=='string'||href.length>2048||!href||/^[a-z][a-z0-9+.-]*:|^[\\/]|[\\\x00-\x1f]/i.test(href))return null;
 try{
  const hashAt=href.indexOf('#'),hash=hashAt<0?'':decodeURIComponent(href.slice(hashAt+1)),part=hashAt<0?href:href.slice(0,hashAt);
  if(!part||part.includes('?'))return null;
  const segments=document.split('/').slice(0,-1);
  for(const raw of part.split('/')){
   const s=decodeURIComponent(raw);
   if(!s||s==='.')continue;
   if(s==='..'){if(!segments.length)return null;segments.pop();continue;}
   if(s.toLowerCase()==='.git'||/[\\/:\x00-\x1f]/.test(s))return null;
   segments.push(s);
  }
  if(!segments.length||segments.some(s=>!s||s==='.'||s==='..'||s.toLowerCase()==='.git'||/[\\/:\x00-\x1f]/.test(s)))return null;
  return {path:segments.join('/'),hash};
 }catch{return null;}
}
export function allowedRasterData(url:string):boolean{
 return url.length<=8*1024*1024&&/^data:image\/(?:png|jpeg|gif|webp|bmp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(url);
}

/** Keep a loaded original tied to the exact document or comparison version, even before effects run. */
export function activeOriginal<T>(identity:string,loaded?:{identity:string;value:T}):T|undefined{
 return loaded?.identity===identity?loaded.value:undefined;
}
