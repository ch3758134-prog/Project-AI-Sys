import {useEffect,useState} from 'react';
import type {Project} from '../shared/types.ts';
import type {RepositoryCommit} from '../shared/repository.ts';

type Observation={eid:string;name:string;branch:string;head:string;commits:RepositoryCommit[];error?:string};
export function ProjectActivity({project,review,openRepositories}:{project:Project;review:(eid:string,sha:string)=>void;openRepositories:()=>void}){
 const [rows,setRows]=useState<Observation[]>([]),[loading,setLoading]=useState(false),[generation,refresh]=useState(0),[at,setAt]=useState('');
 const engines=project.engines.slice(0,6),key=JSON.stringify(engines.map(e=>[e.id,e.name,e.root]));
 useEffect(()=>{
  let live=true;setLoading(true);setRows([]);setAt('');
  void Promise.all(engines.map(async(e):Promise<Observation>=>{
   try{const v=await window.pais.repositoryView(project.id,e.id);const h=v.head?await window.pais.repositoryHistory(project.id,e.id,v.head,0):undefined;return {eid:e.id,name:e.name,branch:v.branch,head:v.head||'',commits:h?.commits.slice(0,3)||[]};}
   catch(error){return {eid:e.id,name:e.name,branch:'',head:'',commits:[],error:String(error).replace(/^Error: Error invoking remote method '[^']+': (?:Error: )?/,'').replace(/^Error: /,'')};}
  })).then(value=>{if(live){setRows(value);setAt(new Date().toLocaleTimeString('zh-CN'));setLoading(false);}});
  return()=>{live=false;};
 },[project.id,key,generation]);
 return <section className="v6-section project-activity"><div className="v6-section-head"><h3>最近 Git 变化</h3><div className="v6-links"><button disabled={loading||!engines.length} onClick={()=>refresh(x=>x+1)}>刷新本地</button><button onClick={openRepositories}>查看项目仓库 ›</button></div></div>
 {at&&engines.length>0&&<small className="picture-muted">本地提交观测 · {at} · 不代表远端实时状态</small>}
 {loading&&engines.length>0&&<p>正在读取本地提交…</p>}
 {!engines.length&&<p className="v6-muted">尚未关联本地工作目录，可直接进入项目仓库查看远端历史。</p>}
 {rows.map(r=><div className="activity-repo" key={r.eid}><div className="activity-repo-head"><strong>{r.name}</strong><small title={r.head}>{r.branch||'分离 HEAD'}{r.head?' · '+r.head.slice(0,10):''}</small></div>{r.error?<small className="inline-error">{r.error}</small>:r.commits.length?r.commits.map(c=><button className="activity-commit" key={c.sha} title={c.sha} onClick={()=>review(r.eid,c.sha)}><span>{c.subject||'（无提交说明）'}</span><small>{c.sha.slice(0,10)} · {c.date?new Date(c.date).toLocaleDateString('zh-CN'):''}</small><span aria-hidden>›</span></button>):<small>尚无提交</small>}</div>)}
 {project.engines.length>engines.length&&<small className="v6-muted">总览显示前 {engines.length} 个工作目录，其他目录见项目仓库。</small>}
 </section>;
}
