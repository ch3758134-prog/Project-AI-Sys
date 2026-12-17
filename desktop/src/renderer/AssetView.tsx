import {lazy,Suspense,useEffect,useMemo,useState,useRef} from 'react';
import type {ReactNode} from 'react';
import type {ReadAsset} from '../main/asset-read.ts';
import type {Source} from '../shared/types.ts';
import {Reader} from './Reader';
import type {ImageLoader} from './MarkdownContent';
import {relativeResource,activeOriginal} from '../shared/document-reading.ts';
import {assetFormat} from '../shared/asset-format.ts';
import {useCallback} from 'react';
import {CodeView} from './CodeView';
import {CsvReader} from './CsvReader';
const PdfReader=lazy(()=>import('./PdfReader'));

type Excerpt=(quote:string,location:string,revision:string)=>void;
export type ObservedAsset=(value:{revision:string;path:string;kind:'markdown'|'text'|'code'|'html'|'pdf';text:string;page?:number})=>void;
type Props={onObserved?:ObservedAsset;loadImage?:ImageLoader;onRelative?:(href:string)=>boolean;tools?:ReactNode;identity:string;name:string;source?:string;load:(reverify?:boolean)=>Promise<ReadAsset>;onError:(message:string)=>void;follow:(url:string)=>boolean;excerpt?:Excerpt;openOriginal?:()=>void;fallback?:string;initialLine?:number;initialPage?:number;initialHeading?:string;before?:{identity:string;load:()=>Promise<ReadAsset>}};

/** Inert, offline static preview. It retains inline style and vector drawings,
 * but no script, form, external resource or privileged navigation is allowed. */
function staticHtml(text:string):string{
 const t=document.createElement('template');t.innerHTML=text;
 t.content.querySelectorAll('script,meta,base,link,iframe,frame,frameset,object,embed,applet,form,input,textarea,select,button,audio,video,source,track,foreignObject,animate,animateMotion,animateTransform,set,template').forEach(e=>e.remove());
 for(const el of t.content.querySelectorAll('*')){
  for(const attr of [...el.attributes]){
   const n=attr.name.toLowerCase(),v=attr.value.trim();
   if(n.startsWith('on')||['srcdoc','srcset','target','action','formaction','ping','background','poster','download'].includes(n)){el.removeAttribute(attr.name);continue;}
   if(n==='href'||n==='xlink:href'){if(!v.startsWith('#'))el.removeAttribute(attr.name);continue;}
   if(n==='src'&&!/^data:image\/(?:png|jpeg|gif|webp|bmp);base64,/i.test(v))el.removeAttribute(attr.name);
  }
 }
 return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'none\'; style-src \'unsafe-inline\'; img-src data:; font-src data:; connect-src \'none\'; frame-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'"><style>body{margin:16px;overflow-wrap:anywhere}img{max-width:100%;height:auto}</style></head><body>'+t.innerHTML+'</body></html>';
}
function HtmlReader({text,identity,source,onError,follow,excerpt,initialHeading,initialLine,rawSource,loadImage,onRelative}:{loadImage?:ImageLoader;onRelative?:(href:string)=>boolean;text:string;identity:string;source?:string;onError:(s:string)=>void;follow:(s:string)=>boolean;excerpt?:(q:string,h:string)=>void;initialHeading?:string;initialLine?:number;rawSource?:Source}){
 const [original,setOriginal]=useState(false);
 const html=useMemo(()=>original?staticHtml(text):'',[original,text]);
 return <div className="asset-reader"><div className="toolbar asset-tools"><button className={!original?'chosen':''} onClick={()=>setOriginal(false)}>正文阅读</button><button className={original?'chosen':''} onClick={()=>setOriginal(true)}>原版排版</button>{original&&<small>离线静态预览 · 不执行脚本或加载外部资源</small>}</div>
 {original?<iframe title="HTML 原版静态预览" className="asset-html-frame" sandbox="" referrerPolicy="no-referrer" srcDoc={html}/>:<Reader text={text} identity={identity} source={source} html onError={onError} onDocument={follow} onExcerpt={excerpt} initialHeading={initialHeading} initialLine={initialLine} rawSource={rawSource} loadImage={loadImage} onRelative={onRelative}/>}</div>;
}
function ImageReader({bytes,mime,name}:{bytes:Uint8Array;mime:string;name:string}){
 const [url,setUrl]=useState(''),[zoom,setZoom]=useState(100);
 useEffect(()=>{const blob=new Blob([new Uint8Array(bytes)],{type:mime}),value=URL.createObjectURL(blob);setUrl(value);return()=>URL.revokeObjectURL(value);},[bytes,mime]);
 return <div className="asset-reader"><div className="toolbar asset-tools"><button onClick={()=>setZoom(z=>Math.max(25,z-25))}>−</button><span>{zoom}%</span><button onClick={()=>setZoom(z=>Math.min(400,z+25))}>＋</button><button onClick={()=>setZoom(100)}>适合窗口</button></div><div className="asset-image-scroll">{url&&<img alt={name} src={url} style={{width:zoom===100?'auto':zoom+'%',maxWidth:zoom===100?'100%':'none'}}/>}</div></div>;
}
export function LocalAssetView({pid,itemId,identity,name,onError,follow,excerpt,openOriginal,engine,initialRevision,onVersion,initialLine,initialPage,initialHeading,onRelative,onObserved}:{onObserved?:ObservedAsset;onRelative?:(href:string)=>boolean;pid:string;itemId:string;identity:string;name:string;onError:(s:string)=>void;follow:(s:string)=>boolean;excerpt?:Excerpt;openOriginal?:()=>void;engine?:{id:string;path:string};initialRevision?:string;onVersion?:(revision:string)=>void;initialLine?:number;initialPage?:number;initialHeading?:string}){
 const [version,setVersion]=useState(initialRevision||''),[versions,setVersions]=useState<string[]>([]);
 async function refresh(){try{setVersions(engine?await window.pais.engineeringVersions(pid,engine.id,engine.path):await window.pais.attachmentVersions(pid,itemId));}catch(e){onError(String(e));}}
 useEffect(()=>{void refresh();},[pid,itemId,engine?.id,engine?.path]);
 const loadImage=useCallback<ImageLoader>(async href=>{if(version)return undefined;if(engine){const relative=relativeResource(engine.path,href);if(!relative||assetFormat(relative.path)!=='image')return undefined;return window.pais.readEngineeringAsset(pid,engine.id,relative.path);}return window.pais.readAttachmentImage(pid,itemId,href);},[pid,itemId,engine?.id,engine?.path,version]);
 const tools=<select aria-label="本地资料版本" title="当前原件与已保存版本" value={version} onChange={e=>{const v=e.target.value;setVersion(v);onVersion?.(v);}}><option value="">当前原件</option>{versions.map(v=><option key={v} value={v}>历史 · {v.slice(0,12)}</option>)}{version&&!versions.includes(version)&&<option value={version}>历史 · {version.slice(0,12)}</option>}</select>;
 return <AssetView onObserved={onObserved} key={version} identity={identity+':'+(version||'current')} name={name} tools={tools} loadImage={version?undefined:loadImage} onRelative={version?undefined:onRelative} load={async()=>{const result=engine?await window.pais.readEngineeringAsset(pid,engine.id,engine.path,version||undefined):await window.pais.readAttachment(pid,itemId,version||undefined);await refresh();return result;}} onError={onError} follow={follow} excerpt={excerpt} openOriginal={openOriginal} initialLine={initialLine} initialPage={initialPage} initialHeading={initialHeading}/>;
}
export function AssetView({onObserved,loadImage,onRelative,tools,identity,name,source,load,onError,follow,excerpt,openOriginal,fallback,initialLine,initialPage,initialHeading,before}:Props){
 const [oldLoaded,setOldLoaded]=useState<{identity:string;value:ReadAsset}>(),[compareIssue,setCompareIssue]=useState<{identity:string;value:string}>();
 const old=before?activeOriginal(before.identity,oldLoaded):undefined;
 const compareError=before?activeOriginal(before.identity,compareIssue)||'':'';
 useEffect(()=>{let live=true;setOldLoaded(undefined);setCompareIssue(undefined);const prior=before;if(prior)void prior.load().then(v=>{if(live)setOldLoaded({identity:prior.identity,value:v});}).catch(e=>{if(live)setCompareIssue({identity:prior.identity,value:String(e)});});return()=>{live=false;};},[before?.identity]);
 const [loaded,setLoaded]=useState<{identity:string;value:ReadAsset}>(),[issue,setIssue]=useState<{identity:string;value:string}>(),[retry,setRetry]=useState(0),lastIdentity=useRef(identity);
 const asset=activeOriginal(identity,loaded),error=activeOriginal(identity,issue)||'';
 useEffect(()=>{let live=true;const changed=lastIdentity.current!==identity;if(changed){setLoaded(undefined);lastIdentity.current=identity;}setIssue(undefined);
  void load(!changed&&retry>0).then(value=>{if(live){setLoaded({identity,value});if('source' in value&&value.proof!=='legacy-cache')onObserved?.({revision:value.revision,path:value.source.path,kind:value.kind,text:value.source.text});}}).catch(e=>{if(live)setIssue({identity,value:String(e)});});return()=>{live=false;};},[identity,retry]);
 if(!asset){
  const detail=error.replace(/^Error:\s*Error invoking remote method '[^']+':\s*(?:Error:\s*)?/,'').replace(/^Error:\s*/,'');
  const saved=fallback!==undefined&&fallback.length>0;
  return <div className="asset-reader"><div className="asset-version"><strong title={name}>{name.split('/').at(-1)||name}</strong>{tools}<span className="asset-revision">{saved?'已保存正文':error?'原件未取得':'正在读取原件…'}</span>{error&&<button onClick={()=>setRetry(n=>n+1)}>重试</button>}{openOriginal&&<button onClick={openOriginal}>打开原件</button>}</div>
   {error?<details className="asset-read-notice"><summary>{saved?'原件未取得，正在阅读已保存正文':'无法读取原件'} · 查看原因</summary><p>{detail}</p></details>:saved?<div className="asset-read-notice">正在核对原件，已保存正文可正常阅读。</div>:null}
   {saved?<Reader identity={identity+':saved'} text={fallback!} source={source} onError={onError} onDocument={follow} initialHeading={initialHeading} initialLine={initialLine}/>:<div className="v6-content">{error?'本机尚无可读正文。可重试或打开原件。':'正在读取原件…'}</div>}
  </div>;
 }
 const key=identity+':'+asset.revision,quote=excerpt&&asset.proof!=='legacy-cache'?(q:string,h:string)=>excerpt(q,h,asset.revision):undefined;
 const label=asset.kind==='code'?'源码':asset.kind==='pdf'?'PDF':asset.kind==='image'?'图片':asset.kind==='html'?'HTML':'文档';
 function renderAsset(asset:ReadAsset){
  if(before){
   if(compareError)return <p className="inline-error">{compareError}</p>;
   if(!old)return <p className="v6-muted">正在读取比较版本…</p>;
   if(['code','markdown','text'].includes(asset.kind)&&asset.kind===old.kind&&'source' in asset&&'source' in old){
    return <><div className="asset-version"><span>旧版 {old.revision.slice(0,12)} → 当前 {asset.revision.slice(0,12)}</span></div><CodeView before={old.source} source={asset.source} identity={key+':'+old.revision}/></>;
   }
   return <p>仅同一文本原件的明确版本支持差异对照。</p>;
  }
  if('bytes' in asset){
   if(asset.kind==='pdf'){
    return <Suspense fallback={<div className="v6-content">正在加载 PDF 阅读器…</div>}><PdfReader key={key} bytes={asset.bytes} identity={key} initialPage={initialPage} onExcerpt={quote} onPageText={(page,text)=>asset.proof!=='legacy-cache'&&onObserved?.({revision:asset.revision,path:asset.path,kind:'pdf',page,text})}/></Suspense>;
   }
   return <ImageReader key={key} bytes={asset.bytes} mime={asset.mime} name={name}/>;
  }
  if(asset.kind==='code'&&/\.csv$/i.test(asset.source.path||name))return <CsvReader key={key} source={asset.source} identity={key} line={initialLine} onExcerpt={quote}/>;
  if(asset.kind==='code'||asset.kind==='text')return <CodeView source={asset.source} identity={key} line={initialLine} onExcerpt={quote}/>;
  if(asset.kind==='html')return <HtmlReader key={key} text={asset.source.text} identity={key} source={source} onError={onError} follow={follow} excerpt={quote} initialHeading={initialHeading} initialLine={initialLine} rawSource={asset.source} loadImage={loadImage} onRelative={onRelative}/>;
  return <Reader key={key} text={asset.source.text} identity={key} source={source} onError={onError} onDocument={follow} onExcerpt={quote} initialHeading={initialHeading} initialLine={initialLine} rawSource={asset.source} loadImage={loadImage} onRelative={onRelative}/>;
 }
 return <div className="asset-reader">
  <div className="asset-version">
   <strong title={name}>{name.split('/').at(-1)||name}</strong>
   {tools}<span className="asset-revision" title={asset.revision}>{label} · {asset.revision.slice(0,8)}{asset.proof==='verified'?' · 固定Git字节已核验':''}</span>
   <button onClick={()=>setRetry(n=>n+1)} title={asset.proof==='legacy-cache'?'在线核对旧版缓存与固定Git原件是否一致':'重新打开原件'}>{asset.proof==='legacy-cache'?'核验旧版':'↻'}</button>
   {openOriginal&&<button onClick={openOriginal}>{tools&&asset.kind==='code'?'定位文件':'打开原件'}</button>}
  </div>
  {asset.warning&&<p className="asset-read-notice">{asset.warning}</p>}
  {error&&<p className="asset-read-notice">本次核验未完成：{error.replace(/^Error:\s*/,'')}。已保留旧版正文及其原证明状态。</p>}
  {(asset.proof==='legacy-cache'||old?.proof==='legacy-cache')&&<p className="asset-read-notice">旧版离线缓存：正文可阅读，但未保留与固定Git原件一致的字节证据；不可据此建立新的确切研究引用，请核对原件。</p>}
  {renderAsset(asset)}
 </div>;
}
