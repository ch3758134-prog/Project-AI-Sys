import type {Project} from '../shared/types.ts';
import type {Picture} from '../shared/project-picture.ts';
import {projectPinnedAsset} from '../shared/asset-format.ts';
export function OutputWorkspace({project,picture,openSource,openVersion,update}:{project:Project;picture:Picture;openSource:(id:string)=>void;openVersion:(repo:string,sha:string)=>void;update:()=>void}){
 const view=picture.view?.value,outputs=view?.outputs||[];
 return <div className="v6-content output-workspace"><div className="v6-heading"><h1>主要产出</h1><button onClick={update}>更新产出与认识 ↗</button></div>
 {view&&<p className="v6-muted">{picture.label} · {new Date(view.asOf).toLocaleString('zh-CN')}</p>}
 {!outputs.length&&<p>尚未声明主要产出。可以保持空白，也可以在项目认识中关联已经形成的真实成果。</p>}
 {outputs.map(o=><section className="v6-section" key={o.id}><h3>{o.title}</h3>{o.description&&<p>{o.description}</p>}
 {o.sources.map(id=>{const s=view?.sources.find(x=>x.id===id);if(!s)return null;const pin=s.url?projectPinnedAsset(s.url,project):null;return <div className="v6-line output-source" key={id}><div><button onClick={()=>openSource(id)}>{s.title} ›</button>{pin&&<small title={pin.sha}>{pin.repo} · {pin.sha.slice(0,12)} · {pin.path}</small>}</div>{pin&&<button onClick={()=>openVersion(pin.repo,pin.sha)}>版本目录</button>}</div>;})}
 </section>)}</div>;
}
