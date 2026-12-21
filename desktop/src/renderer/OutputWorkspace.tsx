import {useState,useEffect} from 'react';
import {useUnsavedClose} from './pane-preferences';
import {AdaptiveSplit} from './AdaptiveSplit';
import type {OutputCommand} from '../shared/output-edit.ts';
import type {Project} from '../shared/types.ts';
import type {Picture} from '../shared/project-picture.ts';
import {GitOutputPicker} from './GitOutputPicker';
import {projectGitObject,assetFormat} from '../shared/asset-format.ts';
import type {ProjectView,ViewSource} from '../shared/project-view.ts';
import {parseLocalEvidence} from '../shared/local-evidence.ts';
import {submissionLabels} from '../shared/result-history.ts';
import {errorMessage} from './error-message';

export function OutputWorkspace({onEditingChange,project,picture,selection,onSelection,openSource,openVersion,review,openEvidence,go,update,save}:{onEditingChange?:(open:boolean)=>void;project:Project;picture:Picture;selection:{query:string;selected:string};onSelection:(selection:{query:string;selected:string})=>void;openSource:(id:string)=>void;openVersion:(repo:string,sha:string,path?:string)=>void;review:(repo:string,branch:string,sha:string)=>void;openEvidence:(url:string)=>void;go:(route:string)=>void;update:()=>void;save:(command:OutputCommand,expected:ProjectView|null)=>Promise<boolean>}){
 const view=picture.view?.value,outputs=view?.outputs||[];
 const {query,selected}=selection;
 const [draft,setDraft]=useState<Extract<OutputCommand,{kind:'put'}>>(),[sourceQuery,setSourceQuery]=useState(''),[saving,setSaving]=useState(false),[error,setError]=useState('');
 const [editBase,setEditBase]=useState<ProjectView|null>(null);
 const editable=(!project.repo||!view||picture.view?.origin==='remote')&&(!!view||!!project.repo);
 useUnsavedClose(!!draft||saving);
 useEffect(()=>{onEditingChange?.(!!draft||saving);return()=>onEditingChange?.(false);},[!!draft,saving,onEditingChange]);
 function dismiss(){if(!saving&&window.confirm('放弃尚未保存的产出编辑？'))setDraft(undefined);}
 function begin(o?:typeof outputs[number]){setEditBase(view??null);setError('');setSourceQuery('');setDraft({kind:'put',id:o?.id,title:o?.title||'',description:o?.description||'',sources:[...(o?.sources||[])],newSources:[]});}
 async function submit(command:OutputCommand){setSaving(true);setError('');try{if(await save(command,command.kind==='put'?editBase:view??null))setDraft(undefined);}catch(e){setError(errorMessage(e));}finally{setSaving(false);}}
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
  function openOriginal(){
   if(!object){openSource(s.id);return;}
   if(object.kind==='file'){if(preview)openSource(s.id);else void window.pais.openLink(s.url!).catch(()=>openSource(s.id));return;}
   openVersion(object.repo,object.sha,object.kind==='directory'?object.path:'');
  }
  return <div className="output-asset" key={s.id}><div className="output-asset-text"><button className="picture-link output-open-title" onClick={openOriginal} title={object?.path||s.url||s.title}>{s.title} ›</button><small>{kind}{object?' · '+object.sha.slice(0,12):''}</small>{object?.path&&<small title={object.path}>{object.path}</small>}</div><div className="v6-links">
   {object?.kind==='file'&&<button onClick={()=>openVersion(object.repo,object.sha,object.path.split('/').slice(0,-1).join('/'))}>版本目录</button>}
   {object&&<button onClick={()=>review(object.repo,'',object.sha)}>提交审查</button>}
  </div></div>;
 }
 return <div className="v6-content output-workspace"><div className="v6-heading"><h1>主要产出</h1><details className="output-maintenance"><summary>产出维护</summary><div className="v6-links">{editable&&<button disabled={saving} onClick={()=>begin()}>＋ 登记产出</button>}<button onClick={update}>更新项目认识 ↗</button></div></details></div>
 {error&&!draft&&<p className="inline-error">{error}</p>}{view&&<details className="picture-origin"><summary>产出登记依据 · {new Date(view.asOf).toLocaleDateString('zh-CN')}</summary><p>{picture.label}；此登记不是验收记录。</p></details>}
 {outputs.length>0?<AdaptiveSplit className="output-master-detail" leftClass="output-index" rightClass="output-detail" storageKey={project.id+'.output'} label="调整产出列表宽度" initial={240} left={<><div className="explorer-search"><input aria-label="筛选主要产出" placeholder="筛选产出或原件" value={query} onChange={e=>onSelection({...selection,query:e.target.value})}/></div>{shown.map(o=><button className={'output-index-row '+(active?.id===o.id?'chosen':'')} key={o.id} onClick={()=>onSelection({...selection,selected:o.id})}><strong>{o.title}</strong><small>{o.sources.length} 项原件</small></button>)}{!shown.length&&<p>没有匹配产出</p>}</>} right={active&&<><div className="v6-section-head"><h2>{active.title}</h2>{editable&&<div className="v6-links"><button disabled={saving} onClick={()=>begin(active)}>编辑</button><button disabled={saving} onClick={()=>{if(project.repo||window.confirm('移除主要产出登记？不会删除原件或 Git 历史。'))void submit({kind:'remove',id:active.id});}}>移除</button></div>}</div>{active.description&&<p>{active.description}</p>}<h3>原件与版本</h3>{activeSources.map(sourceRow)}{!activeSources.length&&<p className="v6-muted">未登记原件</p>}{domains.length>0&&<><h3>关联项目内容</h3><div className="v6-links">{domains.map(d=><button key={d.route} onClick={()=>go(d.route)}>{d.title} ›</button>)}</div></>}</>}/>:<section className="v6-section"><p>尚未登记主要产出。</p><div className="v6-links"><button onClick={()=>go('contents')}>查看项目内容 ›</button><button onClick={()=>go('resources')}>阅读实际资料 ›</button></div></section>}
 {submissions.length>0&&<details className="v6-section output-submissions" open={!outputs.length||undefined}><summary>各工作最近提交 · {submissions.length} 项</summary><p className="v6-muted">来自实际工作记录，不自动列为长期主要产出。<button onClick={()=>go('results')}>完整成果版本历史 ›</button></p>{submissions.map(w=><div className="v6-line output-source" key={w.id}><div><button onClick={()=>go('managed-work:'+w.id)}>{w.title} ›</button><small>{w.submission!.version} · {submissionLabels[picture.submissionStates?.[w.id]||'historical']}</small></div>{(w.submission!.reference.startsWith('https://github.com/')||parseLocalEvidence(w.submission!.reference))&&<button onClick={()=>openEvidence(w.submission!.reference)}>成果原件</button>}</div>)}</details>}{draft&&<div className="overlay"><form className="modal output-edit-modal" onSubmit={e=>{e.preventDefault();void submit(draft);}}><header className="output-edit-header"><h2>{draft.id?'编辑主要产出':'新建主要产出'}</h2><button type="button" aria-label="关闭编辑" disabled={saving} onClick={dismiss}>×</button></header><div className="output-edit-body"><label>名称<input required maxLength={200} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label><label>说明（可选）<textarea rows={2} maxLength={4000} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})}/></label><h3 className="output-edit-section-title">关联原件</h3>{!!view?.sources.length&&<><label>已有资料<input placeholder="搜索已有资料" value={sourceQuery} onChange={e=>setSourceQuery(e.target.value)}/></label><div className="output-source-picker">{(view?.sources||[]).filter(s=>draft.sources.includes(s.id)||(s.title+' '+(s.url||'')).toLowerCase().includes(sourceQuery.toLowerCase())).map(s=><label key={s.id}><input type="checkbox" checked={draft.sources.includes(s.id)} onChange={e=>setDraft({...draft,sources:e.target.checked?[...draft.sources,s.id]:draft.sources.filter(x=>x!==s.id)})}/><span title={s.url}>{s.title}</span></label>)}</div></>}{draft.newSources.map((s,i)=><div key={i} className="output-new-source"><input required placeholder="原件名称" value={s.title} onChange={e=>setDraft({...draft,newSources:draft.newSources.map((v,j)=>j===i?{...v,title:e.target.value}:v)})}/><input required placeholder="GitHub 固定提交文件、目录或提交链接" value={s.url} onChange={e=>setDraft({...draft,newSources:draft.newSources.map((v,j)=>j===i?{...v,url:e.target.value}:v)})}/><button type="button" onClick={()=>setDraft({...draft,newSources:draft.newSources.filter((_,j)=>j!==i)})}>移除</button></div>)}<div className="output-add-actions"><GitOutputPicker project={project} disabled={saving||draft.newSources.length>=20} add={source=>setDraft(old=>old&&old.newSources.length<20&&!old.newSources.some(s=>s.url===source.url)?{...old,newSources:[...old.newSources,source]}:old)}/><button type="button" disabled={saving||draft.newSources.length>=20} onClick={()=>setDraft({...draft,newSources:[...draft.newSources,{title:'',url:''}]})}>粘贴固定版本链接</button></div>{!view&&<small className="output-first-note">首次保存将建立成果登记文件。</small>}{error&&<p className="inline-error">{error}</p>}</div><div className="actions output-edit-footer"><button type="button" disabled={saving} onClick={dismiss}>取消</button><button className="primary" disabled={saving||!draft.title.trim()||!draft.sources.length&&!draft.newSources.length}>{saving?'保存中…':project.repo?'提交到 GitHub':'保存'}</button></div></form></div>}</div>;
}
