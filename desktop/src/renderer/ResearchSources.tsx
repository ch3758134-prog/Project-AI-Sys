import type {ResearchReference} from '../shared/research-references.ts';
export function ResearchSources({references,open}:{references?:ResearchReference[];open?:(r:ResearchReference)=>void}){
 if(!references?.length)return null;
 return <details className="research-sources" open><summary>原文引用（{references.length}）</summary>{references.map((r,i)=><div key={i} className="research-source"><div className="research-source-head"><strong title={r.title}>{r.title}</strong>{open&&<button type="button" onClick={()=>open(r)}>返回原文 ↗</button>}</div><small title={r.revision}>{r.location||'正文'} · {r.revision.length>24?r.revision.slice(0,12):r.revision}</small><blockquote>{r.quote}</blockquote></div>)}</details>;
}
