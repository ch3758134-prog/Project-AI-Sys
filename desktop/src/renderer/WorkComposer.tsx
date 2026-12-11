import {useState} from 'react';
import {useUnsavedClose} from './pane-preferences';
import type {FormEvent} from 'react';
import type {Command,State} from '../shared/management.ts';
import type {WorkLink} from '../shared/work-context.ts';
import type {ManagementView} from '../main/management-store.ts';
import type {Project} from '../shared/types.ts';
import type {Workspace} from '../shared/workspace.ts';

export type WorkDraft={title:string;requirements:string;links:Omit<WorkLink,'workId'>[];source?:string;issue?:number;revision:number;token?:string};
type Props={draft:WorkDraft;project:Project;state:State;data:Workspace;save:(draft:WorkDraft,command:Extract<Command,{kind:'work'}>,start?:boolean)=>Promise<'saved'|'pending'|'cancelled'>;close:()=>void;view:ManagementView;objectTitle:(route:string)=>string};
/** The only creation form for formal work. Local relation notes stay local. */
export function WorkComposer({draft,project,state,data,save,close,view,objectTitle}:Props){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[req,setReq]=useState(draft.requirements);
 const [dirty,setDirty]=useState(false),[dependencyQuery,setDependencyQuery]=useState('');
 useUnsavedClose(dirty||busy||!!draft.requirements.trim());
 function dismiss(){if(!busy&&(!dirty||window.confirm('放弃尚未保存的工作要求？')))close();}
 const stale=(view.journal?.entries.length||0)!==draft.revision||view.token!==draft.token;
 const issueOptions=data.items.filter(i=>i.kind==='work'&&i.sourceKey?.startsWith(project.repo+':issue:')&&!state.works.some(w=>w.issue===Number(i.sourceKey!.split(':').at(-1))));
 function commandFrom(form:HTMLFormElement):Extract<Command,{kind:'work'}>{
  const f=new FormData(form),get=(k:string)=>String(f.get(k)||'').trim(),issue=get('issue');
  const requirement=[get('requirements'),f.has('shareSource')&&draft.source?'原件：'+draft.source:''].filter(Boolean).join('\n\n');
  return {kind:'work',title:get('title'),goalId:get('goal'),requirements:requirement,expected:get('expected'),completion:get('completion'),dependsOn:f.getAll('depends').map(String),...(issue?{issue:Number(issue)}:{})};
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(stale||busy||view.pending||view.state!=='available')return;
  const command=commandFrom(e.currentTarget);setBusy(true);setError('');
  try{const start=!project.repo&&state.lifecycle==='active'&&(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='start';const result=await save(draft,command,start);if(result!=='cancelled')close();}catch(e){setError(String(e));}finally{setBusy(false);}
 }
 async function copy(form:HTMLFormElement){if(!form.reportValidity()||stale||view.pending)return;try{const command=commandFrom(form);await window.pais.copyText('接续项目 '+project.name+'；仓库 '+project.repo+'；管理分支 '+project.managementRef+'；索引 '+project.index+'。先回读实际管理记录及授权，仅在预期修订 '+draft.revision+'、blob '+(draft.token||'未知')+' 匹配时处理合法命令。不伪造批准或成果。\n'+JSON.stringify(command,null,2));setError('请求已复制，尚未写入共享管理记录。关闭窗口后进入总管理对话发送。');}catch(e){setError(String(e));}}
 return <div className="overlay"><form className="modal record-editor work-composer" onChange={()=>setDirty(true)} onSubmit={submit}>
 <div className="editor-header"><h2>新建工作</h2><button type="button" disabled={busy} onClick={dismiss}>×</button></div>
 {stale&&<p className="inline-error">管理记录已更新，关闭后重新发起，以免使用旧目标或授权。</p>}{error&&<p className="inline-error">{error}</p>}
 <div className="work-composer-body"><section className="work-composer-main"><div className="form-grid"><label>名称<input autoFocus name="title" required maxLength={200} defaultValue={draft.title}/></label>
 <label>所属目标<select name="goal" defaultValue={state.focus[0]||state.goals[0]?.id||''} required>{state.goals.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</select></label></div>
 <label>工作要求<textarea name="requirements" rows={8} required maxLength={15000} value={req} onChange={e=>setReq(e.target.value)}/></label>
 <div className="form-grid"><label>预期成果<textarea name="expected" rows={5} required maxLength={10000}/></label>
 <label>完成标准<textarea name="completion" rows={5} required maxLength={10000}/></label></div></section><aside className="work-composer-context"><h3>关联与前置工作</h3>
 {!!draft.links.length&&<details open><summary>关联当前对象</summary>{draft.links.map(l=><div key={l.route}><strong title={l.route}>{objectTitle(l.route)}</strong><small>{l.revision?' · '+l.revision.slice(0,12):''}{l.location?' · '+l.location:''}</small>{l.quote&&<p className="context-quote">{l.quote}</p>}</div>)}
 {draft.links.some(l=>l.quote)&&<button type="button" onClick={()=>{setDirty(true);setReq(v=>[v,...draft.links.filter(l=>l.quote).map(l=>[l.location,l.quote].filter(Boolean).join('\n'))].filter(Boolean).join('\n\n').slice(0,15000));}}>将引文加入工作要求{project.repo?'（会随工作共享）':''}</button>}
 {project.repo&&draft.source&&<label className="check-row"><input type="checkbox" name="shareSource" defaultChecked/>在工作要求中共享已固定版本的 GitHub 原件链接</label>}</details>}
 {project.repo&&issueOptions.length>0&&<label>原始 Issue（可选）<select name="issue" defaultValue={draft.issue||''}><option value="">不关联</option>{issueOptions.map(i=><option key={i.id} value={i.sourceKey!.split(':').at(-1)}>{i.title}</option>)}</select></label>}
 {state.works.length>0&&<details><summary>前置工作（可选）</summary><input placeholder="查找工作" value={dependencyQuery} onChange={e=>setDependencyQuery(e.target.value)}/><div className="dependency-options">{state.works.map(w=><label className="check-row" key={w.id} style={{display:w.title.toLocaleLowerCase().includes(dependencyQuery.trim().toLocaleLowerCase())?undefined:'none'}}><input type="checkbox" name="depends" value={w.id}/>{w.title}</label>)}</div></details>}
 {project.repo&&<small className="muted">确认后向当前管理分支提交正式工作，原文选区默认仅保存在本机。尚未取得写入确认时不可重复创建。</small>}
 </aside></div><div className="editor-footer"><small>{dirty?'未提交修改':''}</small><div className="actions"><button type="button" onClick={dismiss} disabled={busy}>取消</button>{project.repo&&<button type="button" disabled={busy||stale||!!view.pending} onClick={e=>{const f=e.currentTarget.form;if(f)void copy(f);}}>复制网页协作请求</button>}<button type="submit" className="primary" disabled={busy||stale||!!view.pending||view.state!=='available'}>{busy?'正在提交…':'建立工作'}</button>{!project.repo&&state.lifecycle==='active'&&<button type="submit" value="start" disabled={busy||stale||!!view.pending||view.state!=='available'}>建立并开始（本人）</button>}</div></div>
 </form></div>;
}
