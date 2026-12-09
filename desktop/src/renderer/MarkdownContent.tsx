import {useEffect,useMemo,useRef,useState} from 'react';
import Markdown,{defaultUrlTransform} from 'react-markdown';
import {DiagramBlock} from './DiagramBlock';
import {remarkPlugins,rehypePlugins} from '../shared/markdown-plugins.ts';
import type {ReactNode} from 'react';
import type {ReadAsset} from '../main/asset-read.ts';
import {allowedRasterData} from '../shared/document-reading.ts';
import 'katex/dist/katex.min.css';

export type ImageLoader=(href:string)=>Promise<ReadAsset|undefined>;
export function EmbeddedImage({href,alt,load,open}:{href:string;alt:string;load?:ImageLoader;open:(href:string)=>void}){
 const host=useRef<HTMLSpanElement>(null),[visible,setVisible]=useState(false);
 const [url,setUrl]=useState(''),[expanded,setExpanded]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{const el=host.current;if(!el)return;const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setVisible(true);observer.disconnect();}},{rootMargin:'200px'});observer.observe(el);return()=>observer.disconnect();},[]);
 useEffect(()=>{let live=true,blob='';setUrl('');setFailed(false);setExpanded(false);
  if(allowedRasterData(href)){setUrl(href);return;}
  if(!load||!visible)return;
  void load(href).then(asset=>{if(!live)return;if(!asset||asset.kind!=='image'||!('bytes' in asset)){setFailed(true);return;}blob=URL.createObjectURL(new Blob([new Uint8Array(asset.bytes)],{type:asset.mime}));setUrl(blob);}).catch(()=>{if(live)setFailed(true);});
  return()=>{live=false;if(blob)URL.revokeObjectURL(blob);};
 },[href,load,visible]);
 if(!url||failed)return <span ref={host}><button type="button" className="inline-link" title={href} onClick={()=>open(href)}>{alt||'图片附件'} · 打开原件</button></span>;
 return <span ref={host} className="embedded-image"><button type="button" className="image-expand" title={expanded?'缩回图片':'放大图片'} onClick={()=>setExpanded(v=>!v)}><img loading="lazy" src={url} alt={alt} onError={()=>setFailed(true)} className={expanded?'expanded':''}/></button>{alt&&<small>{alt}</small>}</span>;
}
function CodeBlock({children,onError,language}:{children:ReactNode;onError:(s:string)=>void;language:string}){
 const [collapsed,setCollapsed]=useState(false);
 return <div className="code-block technical-code"><div className="code-caption"><span>{language||'代码'}</span><button type="button" onClick={()=>setCollapsed(v=>!v)}>{collapsed?'展开':'折叠'}</button><button type="button" onClick={e=>{const code=e.currentTarget.closest('.code-block')?.querySelector('pre')?.textContent;if(code!==undefined&&code!==null)void window.pais.copyText(code).catch(err=>onError(String(err)));}}>复制</button></div><pre style={{display:collapsed?'none':undefined}}>{children}</pre></div>;
}
export function MarkdownContent({text,open,onError,loadImage}:{text:string;open?:(href:string)=>void;onError?:(s:string)=>void;loadImage?:ImageLoader}){
 const callbacks=useRef({open,onError});callbacks.current={open,onError};
 return useMemo(()=>{const report=(s:string)=>{const handler=callbacks.current.onError;if(handler)handler(s);else window.alert(s);};
 const follow=(href:string)=>{if(callbacks.current.open){callbacks.current.open(href);return;}if(/^https?:\/\//i.test(href))void window.pais.openLink(href).catch(e=>report(String(e)));else report('此链接需要在原件阅读器中打开');};
 return <Markdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins} skipHtml
 urlTransform={(url,key)=>key==='src'&&allowedRasterData(url)?url:defaultUrlTransform(url)}
 components={{
 a:({children,href})=><a href={href||'#'} onClick={e=>{e.preventDefault();if(href)follow(href);}}>{children}</a>,
 img:({alt,src})=><EmbeddedImage href={typeof src==='string'?src:''} alt={alt||''} load={loadImage} open={follow}/>,
 pre:({children,node})=>{const code=node?.children.find(n=>n.type==='element'&&n.tagName==='code');const classes=code?.type==='element'?code.properties.className:undefined;const language=(Array.isArray(classes)?classes:[]).find(v=>typeof v==='string'&&v.startsWith('language-'));if(language==='language-mermaid'&&code?.type==='element'){const source=code.children.map(n=>n.type==='text'?n.value:'').join('').trim();return <div data-source-start={node?.position?.start.line} data-source-end={node?.position?.end.line}><DiagramBlock source={source} onError={report}/></div>;}return <div data-source-start={node?.position?.start.line} data-source-end={node?.position?.end.line}><CodeBlock onError={report} language={typeof language==='string'?language.slice(9):''}>{children}</CodeBlock></div>;},
 table:({children,node})=><div className="technical-table" data-source-start={node?.position?.start.line} data-source-end={node?.position?.end.line}><table>{children}</table></div>
 }}>{text||'暂无正文。'}</Markdown>;},[text,loadImage]);
}
/** Long structured fields in management pages use the same renderer, without a second toolbar. */
export function RichText({text,open}:{text?:string;open?:(href:string)=>void}){return text?<div className="technical-markdown"><MarkdownContent text={text} open={open}/></div>:null;}

