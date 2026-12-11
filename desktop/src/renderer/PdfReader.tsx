import {ResizeGrip} from './ResizeGrip';
import {usePanePreference,useAvailableWidth} from './pane-preferences';
import {readerPaneBudget} from '../shared/workspace-layout.ts';
import {useCallback,useEffect,useRef,useState} from 'react';
import {getDocument,GlobalWorkerOptions} from 'pdfjs-dist';
import {PdfPageSurface} from './PdfPageSurface';
import {pageWindow,nearestPage} from '../shared/pdf-layout.ts';
import type {PageSize} from '../shared/pdf-layout.ts';
import type {PDFDocumentProxy} from 'pdfjs-dist';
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
export default function PdfReader({bytes,identity,onExcerpt,initialPage,onPageText}:{onPageText?:(page:number,text:string)=>void;bytes:Uint8Array;identity:string;initialPage?:number;onExcerpt?:(quote:string,location:string)=>void}){
 const [doc,setDoc]=useState<PDFDocumentProxy>(),[error,setError]=useState(''),[pageError,setPageError]=useState(''),[page,setPage]=useState(1),[scale,setScale]=useState(1.2);
 const [pageInput,setPageInput]=useState('1'),[fit,setFit]=useState(()=>{try{return localStorage.getItem('pdf.fitWidth')!=='0';}catch{return true;}}),[viewportWidth,setViewportWidth]=useState(0);
 const [outline,setOutline]=useState<OutlineEntry[]>([]),[outlineOpen,setOutlineOpen]=useState(false),[text,setText]=useState(''),[textOpen,setTextOpen]=useState(false);
 const [outlineWidth,setOutlineWidth]=usePanePreference('layout.pdf.outline',200,100,380),[textWidth,setTextWidth]=usePanePreference('layout.pdf.text',250,100,380);
 const body=useAvailableWidth();
 const [query,setQuery]=useState(''),[hits,setHits]=useState<Hit[]>([]),[searching,setSearching]=useState(false),[searched,setSearched]=useState(false),[scanned,setScanned]=useState(0),[searchError,setSearchError]=useState('');
 const [continuous,setContinuous]=useState(()=>{try{return localStorage.getItem('pdf.continuous')!=='0';}catch{return true;}}),[estimate,setEstimate]=useState<PageSize>({width:612,height:792}),[sizes,setSizes]=useState<Record<number,PageSize>>({});
 const pendingPage=useRef<number|undefined>(undefined),scrollFrame=useRef(0),textCache=useRef(new Map<number,string>());
 const scrollHost=useRef<HTMLDivElement>(null),textHost=useRef<HTMLPreElement>(null),findInput=useRef<HTMLInputElement>(null),epoch=useRef(0);
 const key='pdf.position.'+identity;
 const observed=useRef(onPageText);observed.current=onPageText;
 const useContinuous=continuous&&!!doc&&doc.numPages<=5000;
 const activePages=new Set(pageWindow(page,doc?.numPages||0,useContinuous?2:0));
 const measure=useCallback((n:number,size:PageSize)=>{setSizes(old=>old[n]?.width===size.width&&old[n]?.height===size.height?old:{...old,[n]:size});},[]);
 useEffect(()=>{try{localStorage.setItem('pdf.continuous',continuous?'1':'0');}catch{}},[continuous]);
 async function cachedText(d:PDFDocumentProxy,n:number){const cache=textCache.current,previous=cache.get(n);if(previous!==undefined)return previous;const value=await pageText(d,n);if(cache.size>=256)cache.delete(cache.keys().next().value!);if(value.length<=100000)cache.set(n,value);return value;}
 useEffect(()=>{setPageInput(String(page));},[page]);
 useEffect(()=>{if(!doc||!scrollHost.current)return;const el=scrollHost.current;const observe=new ResizeObserver(()=>setViewportWidth(el.clientWidth));observe.observe(el);setViewportWidth(el.clientWidth);return()=>observe.disconnect();},[doc]);
 useEffect(()=>{try{localStorage.setItem('pdf.fitWidth',fit?'1':'0');}catch{}},[fit]);
 useEffect(()=>{
  let live=true;setDoc(undefined);setError('');setOutline([]);setHits([]);setSearched(false);setSearching(false);setSizes({});textCache.current=new Map();
  const base=new URL('./pdf-assets/',document.baseURI);
  const task=getDocument({data:new Uint8Array(bytes),cMapUrl:new URL('cmaps/',base).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',base).href,useWorkerFetch:false,useWasm:false,disableWorkerRendering:true,enableXfa:false,maxImageSize:32000000,stopAtErrors:true});
  void task.promise.then(async d=>{
   if(!live)return;const first=await d.getPage(1);if(!live)return;const base=first.getViewport({scale:1});setEstimate({width:base.width,height:base.height});const start=Math.min(d.numPages,Math.max(1,Math.floor(initialPage||position(key,1))));pendingPage.current=start;setPage(start);setScale(Math.max(.5,Math.min(3,position(key+'.scale',1.2))));setDoc(d);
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
  if(!doc)return;let live=true;setText('');
  void cachedText(doc,page).then(v=>{if(live){if(textOpen)setText(v);observed.current?.(page,v);}}).catch(()=>{if(live)setText('');});return()=>{live=false;};
 },[doc,page,textOpen]);
 useEffect(()=>{if(doc){remember(key,page);remember(key+'.scale',scale);}},[doc,key,page,scale]);
 useEffect(()=>{
  if(!doc||!scrollHost.current||pendingPage.current===undefined)return;
  const target=pendingPage.current;
  const id=requestAnimationFrame(()=>{const root=scrollHost.current;if(!root)return;const el=root.querySelector<HTMLElement>('[data-pdf-page="'+target+'"]');if(el){root.scrollTop+=el.getBoundingClientRect().top-root.getBoundingClientRect().top-12;}else root.scrollTop=0;pendingPage.current=undefined;});
  return()=>cancelAnimationFrame(id);
 },[doc,page,useContinuous,scale,fit,viewportWidth]);
 useEffect(()=>()=>cancelAnimationFrame(scrollFrame.current),[]);
 function trackScroll(){if(!useContinuous||pendingPage.current!==undefined)return;cancelAnimationFrame(scrollFrame.current);scrollFrame.current=requestAnimationFrame(()=>{const root=scrollHost.current;if(!root||pendingPage.current!==undefined)return;const y=root.getBoundingClientRect().top+Math.min(90,root.clientHeight/3);const stack=root.querySelector('.pdf-page-stack');if(!stack)return;const children=stack.children;let lo=0,hi=children.length;while(lo<hi){const mid=(lo+hi)>>>1;if(children[mid].getBoundingClientRect().bottom<y)lo=mid+1;else hi=mid;}const rows=[];for(let i=Math.max(0,lo-1);i<Math.min(children.length,lo+2);i++){const el=children[i] as HTMLElement,rect=el.getBoundingClientRect();rows.push({page:Number(el.dataset.pdfPage),top:rect.top,bottom:rect.bottom});}const n=nearestPage(y,rows);if(n)setPage(n);});}
 function jump(n:number){if(doc&&Number.isFinite(n)){const next=Math.min(doc.numPages,Math.max(1,Math.floor(n)));pendingPage.current=next;setPage(next);setPageInput(String(next));if(next===page){const root=scrollHost.current,el=root?.querySelector<HTMLElement>('[data-pdf-page="'+next+'"]');if(root&&el)root.scrollTop+=el.getBoundingClientRect().top-root.getBoundingClientRect().top-12;pendingPage.current=undefined;}}}
 function commitPage(){if(pageInput.trim()&&/^\d+$/.test(pageInput))jump(Number(pageInput));else setPageInput(String(page));}
 async function find(){
  if(!doc||!query.trim())return;const token=++epoch.current,d=doc,q=query.trim().toLocaleLowerCase();setSearching(true);setSearched(true);setScanned(0);setHits([]);setSearchError('');
  const result:Hit[]=[];
  try{for(let n=1;n<=d.numPages;n++){if(epoch.current!==token)return;const content=await cachedText(d,n);if(epoch.current!==token)return;
   const at=content.toLocaleLowerCase().indexOf(q);if(at>=0){result.push({page:n,text:content.slice(Math.max(0,at-40),at+q.length+80)});setHits([...result]);}setScanned(n);
  }}catch(e){if(epoch.current===token)setSearchError(String(e));}
  finally{if(epoch.current===token)setSearching(false);}
 }
 function quote(){const selection=window.getSelection();if(!selection?.rangeCount||!selection.toString().trim()){setPageError('请选择 PDF 正文或本页提取文字。');return;}const range=selection.getRangeAt(0),element=(n:Node)=>n.nodeType===Node.ELEMENT_NODE?n as Element:n.parentElement;const a=element(range.startContainer)?.closest<HTMLElement>('.textLayer'),b=element(range.endContainer)?.closest<HTMLElement>('.textLayer');let n=page;if(a&&b&&scrollHost.current?.contains(a)&&scrollHost.current.contains(b)){if(a!==b){setPageError('请逐页摘录，以保留准确页码。');return;}n=Number(a.closest<HTMLElement>('[data-pdf-page]')?.dataset.pdfPage)||page;}else if(!textHost.current?.contains(range.startContainer)||!textHost.current.contains(range.endContainer)){setPageError('请选择当前 PDF 的文字。');return;}setPageError('');onExcerpt?.(selection.toString().trim().slice(0,4000),'PDF 第 '+n+' 页');}
 if(error)return <div className="v6-content"><h3>PDF 无法打开</h3><p className="inline-error">{error}</p><p>可使用上方“打开原件”；加密 PDF 暂不支持密码输入。</p></div>;
 if(!doc)return <div className="v6-content">正在解析 PDF…</div>;
 const leftBudget=readerPaneBudget(body.width,outlineWidth,textOpen),rightBudget=readerPaneBudget(body.width,textWidth,outlineOpen||searched);
 return <div className="asset-reader pdf-reader"><div className="toolbar asset-tools">
  <button disabled={page<=1} onClick={()=>jump(page-1)}>上一页</button><input aria-label="页码" inputMode="numeric" value={pageInput} onChange={e=>setPageInput(e.target.value)} onBlur={commitPage} onKeyDown={e=>{if(e.key==='Enter'){commitPage();e.currentTarget.blur();}else if(e.key==='Escape'){setPageInput(String(page));}}}/><span>/ {doc.numPages}</span><button disabled={page>=doc.numPages} onClick={()=>jump(page+1)}>下一页</button>
  <button className={fit?'chosen':''} onClick={()=>{pendingPage.current=page;setFit(v=>!v);}}>适合宽度</button><button disabled={!fit&&scale<=.5} onClick={()=>{pendingPage.current=page;setFit(false);setScale(n=>Math.max(.5,n-.2));}}>−</button><span>{fit?'自适应':Math.round(scale*100)+'%'}</span><button disabled={!fit&&scale>=3} onClick={()=>{pendingPage.current=page;setFit(false);setScale(n=>Math.min(3,n+.2));}}>＋</button>
  <button disabled={doc.numPages>5000} className={useContinuous?'chosen':''} title={doc.numPages>5000?'超长文档使用单页模式':'连续或单页阅读'} onClick={()=>{pendingPage.current=page;setContinuous(v=>!v);}}>{useContinuous?'连续阅读':'单页阅读'}</button><button onClick={()=>setOutlineOpen(v=>!v)}>目录</button>{onExcerpt&&<button onMouseDown={e=>e.preventDefault()} onClick={quote}>摘录笔记</button>}<button onClick={()=>setTextOpen(v=>!v)}>本页文字</button>
  <input ref={findInput} placeholder="搜索全文" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')void find();}}/><button disabled={!query.trim()||searching} onClick={()=>void find()}>查找</button>{searching&&<button onClick={()=>{epoch.current++;setSearching(false);}}>停止</button>}
 </div><div ref={body.ref} className="asset-pdf-body">
 {(outlineOpen||searched)&&<><aside className="asset-outline" style={{width:leftBudget.width}}>{outlineOpen&&<><strong>书签</strong>{outline.length?outline.map((o,i)=><button key={i} style={{paddingLeft:8+o.depth*10}} onClick={()=>jump(o.page)}>{o.title}</button>):<p>没有可定位的书签</p>}</>}{searched&&<><div className="m2-line"><strong>查找 {scanned}/{doc.numPages} 页</strong><button onClick={()=>{epoch.current++;setSearching(false);setSearched(false);}}>关闭</button></div>{searchError&&<p>{searchError}</p>}{hits.map(h=><button key={h.page} onClick={()=>jump(h.page)}>第 {h.page} 页 · {h.text}</button>)}{!searching&&!hits.length&&<p>已扫描范围内没有文字命中；扫描件不包含 OCR。</p>}</>}</aside><ResizeGrip value={leftBudget.width} min={100} max={leftBudget.max} change={setOutlineWidth} label="调整 PDF 目录与检索宽度"/></>}
 <div className="asset-pdf-scroll" ref={scrollHost} onScroll={trackScroll} tabIndex={0} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();findInput.current?.focus();}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();jump(page+(e.key==='ArrowLeft'?-1:1));}}}>{pageError&&<p role="alert" className="inline-error">{pageError}</p>}<div className="pdf-page-stack">{(useContinuous?Array.from({length:doc.numPages},(_,i)=>i+1):[page]).map(n=><PdfPageSurface key={n} doc={doc} page={n} fit={fit} width={viewportWidth} scale={scale} estimate={sizes[n]||estimate} active={activePages.has(n)} measure={measure}/>)}</div></div>
 {textOpen&&<><ResizeGrip value={rightBudget.width} min={100} max={rightBudget.max} change={setTextWidth} reverse label="调整 PDF 文字面板宽度"/><aside className="asset-page-text" style={{width:rightBudget.width}}><div className="toolbar"><strong>第 {page} 页文字</strong>{onExcerpt&&<button onMouseDown={e=>e.preventDefault()} onClick={quote}>摘录笔记</button>}</div><pre ref={textHost}>{text||'此页无可提取文字。'}</pre></aside></>}
 </div></div>;
}
