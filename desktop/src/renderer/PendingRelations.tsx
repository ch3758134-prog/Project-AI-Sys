import {useState} from 'react';
import type {Workspace} from '../shared/workspace.ts';
import type {State} from '../shared/management.ts';
import type {PendingResolution} from '../shared/pending-context.ts';
export function PendingRelations({data,state,locked,busy,resolve,refresh}:{data:Workspace;state?:State;locked:boolean;busy:boolean;resolve:(c:PendingResolution)=>Promise<void>;refresh:()=>Promise<void>}){
 const [targets,setTargets]=useState<Record<string,string>>({});
 const pending=data.pendingWorkLinks||[];
 if(!pending.length)return null;
 return <details className="m2-block"><summary>待恢复资料（{pending.length}）</summary>
 <div className="v6-links"><button disabled={busy} onClick={()=>void refresh()}>核对原工作</button></div>
 {locked&&<p className="m2-caption">原工作提交结果未确认，核对后才能重新关联。</p>}
 {[...new Set(pending.map(l=>l.workId))].map(id=>{
   const group=pending.filter(l=>l.workId===id),original=state?.works.find(w=>w.id===id),choices=state?.works.filter(w=>w.state!=='cancelled'&&(!original||original.id===w.id))||[];
   const target=original?.id||targets[id]||'';
   return <section key={id} className="context-relations"><strong>{original?.title||'尚未建立的工作资料'} · {group.length} 项</strong>
   {group.map(l=><details key={l.route}><summary>{l.route}{l.location?' · '+l.location:''}</summary>{l.revision&&<small>版本 {l.revision}</small>}{l.quote&&<p>{l.quote}</p>}</details>)}
   <div className="v6-links">{!original&&<select value={target} aria-label="选择目标工作" disabled={busy||locked} onChange={e=>setTargets(v=>({...v,[id]:e.target.value}))}><option value="">选择已有工作</option>{choices.map(w=><option key={w.id} value={w.id}>{w.title}</option>)}</select>}
   <button disabled={busy||locked||!choices.some(w=>w.id===target)} onClick={()=>void resolve({kind:'attach',workId:id,target})}>恢复关联</button>
   <button disabled={busy||locked} onClick={()=>void resolve({kind:'note',workId:id})}>保留为资料</button></div></section>;
 })}
 </details>;
}
