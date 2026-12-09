import {useEffect,useRef,useState} from 'react';
import {getDocument,GlobalWorkerOptions,AnnotationMode} from 'pdfjs-dist';
import type {PDFDocumentProxy,RenderTask} from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc=workerUrl;
type OutlineEntry={title:string;depth:number;page:number};
type Hit={page:number;text:string};
function position(key:string,fallback:number){try{const n=Number(localStorage.getItem(key));return Number.isFinite(n)&&n>0?n:fallback;}catch{return fallback;}}
function remember(key:string,value:number){try{localStorage.setItem(key,String(value));}catch{/* reading still works */}}
async function pageText(doc:PDFDocumentProxy,page:number){
 const content=await (await doc.getPage(page)).getTextContent();
 return content.items.map(item=>'str' in item?item.str+(item.hasEOL?'\n':' '):'').join('').trim();
}
export default function PdfReader({bytes,identity,onExcerpt,initialPage}:{bytes:Uint8Array;identity:string;initialPage?:number;onExcerpt?:(quote:string,location:string)=>void}){
 const [doc,setDoc]=useState<PDFDocumentProxy>(),[error,setError]=useState(''),[pageError,setPageError]=useState(''),[page,setPage]=useState(1),[scale,setScale]=useState(1.2);
 const [pageInput,setPageInput]=useState('1'),[fit,setFit]=useState(()=>{try{return localStorage.getItem('pdf.fitWidth')!=='0';}catch{return true;}}),[viewportWidth,setViewportWidth]=useState(0);
 const [outline,setOutline]=useState<OutlineEntry[]>([]),[outlineOpen,setOutlineOpen]=useState(false),[text,setText]=useState(''),[textOpen,setTextOpen]=useState(false);
 const [query,setQuery]=useState(''),[hits,setHits]=useState<Hit[]>([]),[searching,setSearching]=useState(false),[searched,setSearched]=useState(false),[scanned,setScanned]=useState(0),[searchError,setSearchError]=useState('');
 const host=useRef<HTMLDivElement>(null),scrollHost=useRef<HTMLDivElement>(null),textHost=useRef<HTMLPreElement>(null),findInput=useRef<HTMLInputElement>(null),epoch=useRef(0);
 const key='pdf.position.'+identity;
 useEffect(()=>{setPageInput(String(page));},[page]);
 useEffect(()=>{if(!doc||!scrollHost.current)return;const el=scrollHost.current;const observe=new ResizeObserver(()=>setViewportWidth(el.clientWidth));observe.observe(el);setViewportWidth(el.clientWidth);return()=>observe.disconnect();},[doc]);
 useEffect(()=>{try{localStorage.setItem('pdf.fitWidth',fit?'1':'0');}catch{}},[fit]);
 useEffect(()=>{
  let live=true;setDoc(undefined);setError('');setOutline([]);setHits([]);setSearched(false);setSearching(false);
  const base=new URL('./pdf-assets/',document.baseURI);
  const task=getDocument({data:new Uint8Array(bytes),cMapUrl:new URL('cmaps/',base).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',base).href,useWorkerFetch:false,useWasm:false,disableWorkerRendering:true,enableXfa:false,maxImageSize:32000000,stopAtErrors:true});
  void task.promise.then(async d=>{
   if(!live)return;setDoc(d);setPage(Math.min(d.numPages,Math.max(1,Math.floor(initialPage||position(key,1)))));setScale(Math.max(.5,Math.min(3,position(key+'.scale',1.2))));
   try{
    const entries:OutlineEntry[]=[];
    async function walk(nodes:NonNullable<Awaited<ReturnType<PDFDocumentProxy['getOutline']>>>,depth:number){
     if(!live||depth>20)return;
     for(const n of nodes){if(!live||entries.length>=2000)return;
      try{const dest=typeof n.dest==='string'?await d.getDestination(n.dest):n.dest;const first=dest?.[0];
       if(typeof first==='number')entries.push({title:n.title,depth,page:first+1});
       else if(first&&typeof first==='object')entries.push({title:n.title,depth,page:(await d.getPageIndex(first))+1});
      }catch{/* invalid or external bookmark */}
      if(n.items?.length)await walk(n.items,depth+1);
     }
    }
    await walk(await d.getOutline()||[],0);if(live)setOutline(entries);
   }catch{/* PDF may have no usable bookmarks */}
  }).catch(e=>{if(live)setError(String(e));});
  return()=>{live=false;epoch.current++;void task.destroy().catch(()=>{});};
 },[bytes,identity,key]);
 useEffect(()=>{
  if(!doc||!host.current)return;let live=true,task:RenderTask|undefined;
  const container=host.current,canvas=document.createElement('canvas');container.replaceChildren(canvas);setPageError('');setText('');
  void doc.getPage(page).then(async p=>{
   if(!live)return;const base=p.getViewport({scale:1});const wanted=fit&&viewportWidth>40?(viewportWidth-32)/base.width:scale;const actual=Math.min(Math.max(.25,Math.min(3,wanted)),Math.sqrt(18000000/(base.width*base.height)));const viewport=p.getViewport({scale:actual});canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';
   task=p.render({canvas,viewport,annotationMode:AnnotationMode.ENABLE});await task.promise;
   if(live){remember(key,page);remember(key+'.scale',scale);}
  }).catch(e=>{if(live)setPageError(String(e));});
  void pageText(doc,page).then(v=>{if(live)setText(v);}).catch(()=>{if(live)setText('');});
  return()=>{live=false;task?.cancel();canvas.remove();};
 },[doc,page,scale,key,fit,fit?viewportWidth:0]);
 useEffect(()=>{if(scrollHost.current)scrollHost.current.scrollTop=0;},[page,identity]);
 function jump(n:number){if(doc&&Number.isFinite(n)){const next=Math.min(doc.numPages,Math.max(1,Math.floor(n)));setPage(next);setPageInput(String(next));}}
 function commitPage(){if(pageInput.trim()&&/^\d+$/.test(pageInput))jump(Number(pageInput));else setPageInput(String(page));}
 async function find(){
  if(!doc||!query.trim())return;const token=++epoch.current,d=doc,q=query.trim().toLocaleLowerCase();setSearching(true);setSearched(true);setScanned(0);setHits([]);setSearchError('');
  const result:Hit[]=[];
  try{for(let n=1;n<=d.numPages;n++){if(epoch.current!==token)return;const content=await pageText(d,n);if(epoch.current!==token)return;
   const at=content.toLocaleLowerCase().indexOf(q);if(at>=0){result.push({page:n,text:content.slice(Math.max(0,at-40),at+q.length+80)});setHits([...result]);}setScanned(n);
  }}catch(e){if(epoch.current===token)setSearchError(String(e));}
  finally{if(epoch.current===token)setSearching(false);}
 }
 function quote(){const selection=window.getSelection(),h=textHost.current;if(!selection||!h||!selection.anchorNode||!selection.focusNode||!h.contains(selection.anchorNode)||!h.contains(selection.focusNode)||!selection.toString().trim()){setPageError('请先在本页提取文字中选择要引用的文字');return;}onExcerpt?.(selection.toString().slice(0,4000),'PDF 第 '+page+' 页');}
 if(error)return <div className="v6-content"><h3>PDF 无法打开</h3><p className="inline-error">{error}</p><p>可使用上方“打开原件”；加密 PDF 暂不支持密码输入。</p></div>;
 if(!doc)return <div className="v6-content">正在解析 PDF…</div>;
 return <div className="asset-reader pdf-reader"><div className="toolbar asset-tools">
  <button disabled={page<=1} onClick={()=>jump(page-1)}>上一页</button><input aria-label="页码" inputMode="numeric" value={pageInput} onChange={e=>setPageInput(e.target.value)} onBlur={commitPage} onKeyDown={e=>{if(e.key==='Enter'){commitPage();e.currentTarget.blur();}else if(e.key==='Escape'){setPageInput(String(page));}}}/><span>/ {doc.numPages}</span><button disabled={page>=doc.numPages} onClick={()=>jump(page+1)}>下一页</button>
  <button className={fit?'chosen':''} onClick={()=>setFit(v=>!v)}>适合宽度</button><button onClick={()=>{setFit(false);setScale(n=>Math.max(.5,n-.2));}}>−</button><span>{fit?'自适应':Math.round(scale*100)+'%'}</span><button onClick={()=>{setFit(false);setScale(n=>Math.min(3,n+.2));}}>＋</button>
  <button onClick={()=>setOutlineOpen(v=>!v)}>目录</button><button onClick={()=>setTextOpen(v=>!v)}>本页文字</button>
  <input ref={findInput} placeholder="搜索全文" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')void find();}}/><button disabled={!query.trim()||searching} onClick={()=>void find()}>查找</button>{searching&&<button onClick={()=>{epoch.current++;setSearching(false);}}>停止</button>}
 </div><div className="asset-pdf-body">
 {(outlineOpen||searched)&&<aside className="asset-outline">{outlineOpen&&<><strong>书签</strong>{outline.length?outline.map((o,i)=><button key={i} style={{paddingLeft:8+o.depth*10}} onClick={()=>jump(o.page)}>{o.title}</button>):<p>没有可定位的书签</p>}</>}{searched&&<><div className="m2-line"><strong>查找 {scanned}/{doc.numPages} 页</strong><button onClick={()=>{epoch.current++;setSearching(false);setSearched(false);}}>关闭</button></div>{searchError&&<p>{searchError}</p>}{hits.map(h=><button key={h.page} onClick={()=>jump(h.page)}>第 {h.page} 页 · {h.text}</button>)}{!searching&&!hits.length&&<p>已扫描范围内没有文字命中；扫描件不包含 OCR。</p>}</>}</aside>}
 <div className="asset-pdf-scroll" ref={scrollHost} tabIndex={0} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();findInput.current?.focus();}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();jump(page+(e.key==='ArrowLeft'?-1:1));}}}>{pageError&&<p role="alert" className="inline-error">{pageError}</p>}<div className="asset-page" ref={host}/></div>
 {textOpen&&<aside className="asset-page-text"><div className="toolbar"><strong>第 {page} 页文字</strong>{onExcerpt&&<button onMouseDown={e=>e.preventDefault()} onClick={quote}>选区跟进</button>}</div><pre ref={textHost}>{text||'此页无可提取文字。'}</pre></aside>}
 </div></div>;
}
