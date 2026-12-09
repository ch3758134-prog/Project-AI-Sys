import {memo,useEffect,useRef,useState} from 'react';
import {AnnotationMode,TextLayer} from 'pdfjs-dist';
import type {PDFDocumentProxy,RenderTask} from 'pdfjs-dist';
import type {PageSize} from '../shared/pdf-layout.ts';
import {pageScale} from '../shared/pdf-layout.ts';
import 'pdfjs-dist/web/pdf_viewer.css';

export const PdfPageSurface=memo(function PdfPageSurface({doc,page,fit,width,scale,estimate,active,measure}:{doc:PDFDocumentProxy;page:number;fit:boolean;width:number;scale:number;estimate:PageSize;active:boolean;measure:(page:number,size:PageSize)=>void}){
 const host=useRef<HTMLDivElement>(null),[error,setError]=useState(''),[textError,setTextError]=useState('');
 const [actual,setActual]=useState<PageSize>();
 const size=actual||estimate,s=pageScale(size,fit,width,scale);
 useEffect(()=>{
  if(!active||!host.current)return;let live=true,task:RenderTask|undefined,layer:TextLayer|undefined;
  const container=host.current,canvas=document.createElement('canvas'),text=document.createElement('div');
  text.className='textLayer';container.replaceChildren(canvas,text);setError('');setTextError('');
  void doc.getPage(page).then(async p=>{
   if(!live)return;
   const base=p.getViewport({scale:1}),size={width:base.width,height:base.height};
   setActual(size);measure(page,size);
   const zoom=pageScale(size,fit,width,scale),viewport=p.getViewport({scale:zoom});
   canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
   canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';
   container.style.setProperty('--scale-factor',String(zoom));
   container.style.setProperty('--total-scale-factor',String(zoom*p.userUnit));
   container.style.setProperty('--user-unit',String(p.userUnit));
   task=p.render({canvas,viewport,annotationMode:AnnotationMode.ENABLE});
   await task.promise;
   if(!live)return;
   try{layer=new TextLayer({textContentSource:p.streamTextContent(),container:text,viewport});await layer.render();}
   catch(e){if(live)setTextError(String(e));}
  }).catch(e=>{if(live)setError(String(e));});
  return()=>{live=false;task?.cancel();layer?.cancel();canvas.width=0;canvas.height=0;container.replaceChildren();};
 },[doc,page,active,fit,fit?width:0,scale,measure]);
 return <div className="pdf-sheet" data-pdf-page={page} style={{width:size.width*s,height:size.height*s}}><div className="pdf-sheet-content" ref={host}/>{!active&&<span className="pdf-page-placeholder">第 {page} 页</span>}{active&&error&&<p className="inline-error">{error}</p>}{active&&textError&&<span className="pdf-text-warning" title={textError}>文字层不可用，可使用提取文字</span>}</div>;
});
