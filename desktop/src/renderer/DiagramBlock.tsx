import {useEffect,useRef,useState} from 'react';
export function DiagramBlock({source,onError}:{source:string;onError:(s:string)=>void}){
 const frame=useRef<HTMLIFrameElement>(null),block=useRef<HTMLDivElement>(null),[visible,setVisible]=useState(false),[height,setHeight]=useState(180),[error,setError]=useState(''),[showSource,setShowSource]=useState(false),[ready,setReady]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{const el=block.current;if(!el)return;const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setVisible(true);observer.disconnect();}},{rootMargin:'200px'});observer.observe(el);return()=>observer.disconnect();},[]);
 useEffect(()=>{setError('');setReady(false);setHeight(180);},[source,attempt]);
 useEffect(()=>{
  function receive(e:MessageEvent){if(e.source!==frame.current?.contentWindow||e.data?.kind!=='pais-diagram')return;
   if(typeof e.data.error==='string'){setError(e.data.error.slice(0,300));setReady(true);}
   else if(typeof e.data.height==='number'&&Number.isFinite(e.data.height)){setError('');setHeight(Math.max(100,Math.min(1600,e.data.height)));setReady(true);}
  }
  window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);
 },[]);
 useEffect(()=>{if(!visible||ready||showSource)return;const timer=setTimeout(()=>{setError('图表尚未完成渲染，可重试或查看原文。');},15000);return()=>clearTimeout(timer);},[visible,ready,source,attempt,showSource]);
 return <div className="diagram-block" ref={block}><div className="code-caption"><span>Mermaid 图表</span>{error&&<button type="button" onClick={()=>{setShowSource(false);setAttempt(v=>v+1);}}>重试</button>}<button type="button" onClick={()=>setShowSource(v=>!v)}>{showSource?'显示图表':'查看原文'}</button><button type="button" onClick={()=>void window.pais.copyText(source).catch(e=>onError(String(e)))}>复制源码</button></div>
 {error&&<p className="diagram-error">{error}</p>}{showSource&&<pre>{source}</pre>}
 {visible&&source.length<=24000?<iframe key={source+':'+attempt} ref={frame} title="Mermaid 图表（隔离阅读）" sandbox="allow-scripts" referrerPolicy="no-referrer" src="./diagram.html" style={{height,display:showSource||error?'none':undefined}} onLoad={()=>frame.current?.contentWindow?.postMessage({kind:'pais-render-diagram',source},'*')}/>:<div className="diagram-placeholder">{source.length>24000?'图表过大，请查看原文':'滚动到此处加载图表'}</div>}
 </div>;
}
