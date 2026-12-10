import type {Project} from '../shared/types.ts';
import type {Picture} from '../shared/project-picture.ts';
import {projectGitObject,assetFormat} from '../shared/asset-format.ts';
import type {ViewSource} from '../shared/project-view.ts';
import {parseLocalEvidence} from '../shared/local-evidence.ts';

export function OutputWorkspace({project,picture,selection,onSelection,openSource,openVersion,review,openEvidence,go,update}:{project:Project;picture:Picture;selection:{query:string;selected:string};onSelection:(selection:{query:string;selected:string})=>void;openSource:(id:string)=>void;openVersion:(repo:string,sha:string,path?:string)=>void;review:(repo:string,branch:string,sha:string)=>void;openEvidence:(url:string)=>void;go:(route:string)=>void;update:()=>void}){
 const view=picture.view?.value,outputs=view?.outputs||[];
 const {query,selected}=selection;
 const normalized=query.trim().toLowerCase();
 const sources=new Map((view?.sources||[]).map(s=>[s.id,s]));
 const shown=outputs.filter(o=>[o.title,o.description,...o.sources.map(id=>{const s=sources.get(id);return s?s.title+' '+(s.url||''):'';})].join(' ').toLowerCase().includes(normalized));
 const active=shown.find(o=>o.id===selected)||shown[0];
 const activeSources=active?.sources.flatMap(id=>{const s=sources.get(id);return s?[s]:[];})||[];
 const domains=picture.domains.filter(d=>activeSources.some(s=>d.sources.some(x=>x.id===s.id||!!x.url&&x.url===s.url||!!x.itemId&&x.itemId===s.itemId)));
 const submissions=[...new Map([...picture.domains.flatMap(d=>d.submissions),...picture.unassigned.filter(w=>w.submission&&w.state!=='cancelled')].map(w=>[w.id,w])).values()];
 function sourceRow(s:ViewSource){
  const object=s.url?projectGitObject(s.url,project):null;
  const preview=object?.kind==='file'&&assetFormat(object.path)!=='external';
  const kind=object?.kind==='file'?(preview?'文件':'文件 · 外部打开'):object?.kind==='directory'?'目录':object?.kind==='commit'?'完整版本':s.itemId?'本地资料':'关联原件';
  return <div className="output-asset" key={s.id}><div className="output-asset-text"><strong>{s.title}</strong><small>{kind}{object?' · '+object.repo+' @ '+object.sha.slice(0,12):''}</small>{object?.path&&<small title={object.path}>{object.path}</small>}</div><div className="v6-links">
   {object?.kind==='file'?<button onClick={()=>preview?openSource(s.id):void window.pais.openLink(s.url!).catch(()=>openSource(s.id))}>{preview?'阅读原件':'打开原件 ↗'}</button>:!object?<button onClick={()=>openSource(s.id)}>打开原件 ›</button>:null}
   {object&&<><button onClick={()=>openVersion(object.repo,object.sha,object.kind==='directory'?object.path:object.kind==='file'?object.path.split('/').slice(0,-1).join('/'):'')}>版本目录</button><button onClick={()=>review(object.repo,'',object.sha)}>提交审查</button></>}
  </div></div>;
 }
 return <div className="v6-content output-workspace"><div className="v6-heading"><h1>主要产出</h1><button onClick={update}>更新产出与认识 ↗</button></div>
 {view&&<p className="v6-muted">{picture.label} · {new Date(view.asOf).toLocaleString('zh-CN')}</p>}
 {outputs.length>0?<div className="output-master-detail"><aside className="output-index"><div className="explorer-search"><input aria-label="筛选主要产出" placeholder="筛选产出或原件" value={query} onChange={e=>onSelection({...selection,query:e.target.value})}/></div>{shown.map(o=><button className={'output-index-row '+(active?.id===o.id?'chosen':'')} key={o.id} onClick={()=>onSelection({...selection,selected:o.id})}><strong>{o.title}</strong><small>{o.sources.length} 项原件</small></button>)}{!shown.length&&<p>没有匹配产出</p>}</aside><section className="output-detail">{active&&<><h2>{active.title}</h2>{active.description&&<p>{active.description}</p>}<h3>原件与版本</h3>{activeSources.map(sourceRow)}{!activeSources.length&&<p className="v6-muted">未登记原件</p>}{domains.length>0&&<><h3>关联项目内容</h3><div className="v6-links">{domains.map(d=><button key={d.route} onClick={()=>go(d.route)}>{d.title} ›</button>)}</div></>}</>}</section></div>:<section className="v6-section"><p>尚未声明主要产出。可通过更新项目认识登记长期成果及其实际原件，不根据任务数量自动生成。</p></section>}
 {submissions.length>0&&<details className="v6-section output-submissions"><summary>工作提交 · {submissions.length} 项</summary><p className="v6-muted">来自实际工作记录，不自动列为长期主要产出。</p>{submissions.map(w=><div className="v6-line output-source" key={w.id}><div><button onClick={()=>go('managed-work:'+w.id)}>{w.title} ›</button><small>{w.submission!.version}</small></div>{(w.submission!.reference.startsWith('https://github.com/')||parseLocalEvidence(w.submission!.reference))&&<button onClick={()=>openEvidence(w.submission!.reference)}>成果原件</button>}</div>)}</details>}</div>;
}
