import mermaid from 'mermaid';
const root=document.getElementById('diagram')!;
const allowed=/^(?:graph|flowchart|sequenceDiagram|classDiagram(?:-v2)?|stateDiagram(?:-v2)?|erDiagram|gantt|journey|pie|mindmap|timeline)\b/i;
mermaid.initialize({startOnLoad:false,securityLevel:'strict',theme:'neutral',maxTextSize:24000,maxEdges:300,suppressErrorRendering:true,flowchart:{htmlLabels:false}});
let running=false;
function notify(message:object){parent.postMessage({kind:'pais-diagram',...message},'*');}
window.addEventListener('message',async e=>{
 if(e.source!==parent||e.data?.kind!=='pais-render-diagram'||running)return;
 const source=e.data.source;
 if(typeof source!=='string'||source.length>24000||!allowed.test(source.trim())||/%%\s*\{|^\s*---|^\s*(?:click|link|classDef|style)\s/im.test(source)){notify({error:'此图表含不支持的类型或自定义配置，可查看原文。'});return;}
 running=true;
 try{
  const {svg}=await mermaid.render('diagram-result',source);
  root.innerHTML=svg;
  root.querySelectorAll('a').forEach(a=>{a.removeAttribute('href');a.removeAttribute('xlink:href');});
  const size=()=>notify({height:Math.max(100,Math.min(1600,Math.ceil(root.getBoundingClientRect().height+24)))});
  size();new ResizeObserver(size).observe(root);
 }catch{root.textContent='';notify({error:'图表语法或渲染失败，可查看原文。'});}
});
