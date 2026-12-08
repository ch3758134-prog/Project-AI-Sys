import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { emptyWorkspace } from '../shared/workspace.ts';
import { isActualWork, workFinished } from '../shared/project-assets.ts';
import type { Workspace } from '../shared/workspace.ts';
import type { Project } from '../shared/types.ts';
import { replay, workValid } from '../shared/management.ts';
import type { ManagementView } from '../main/management-store.ts';
import { lifecycleNames } from './ManagedPanel';
import { WorkspaceView } from './WorkspaceView';
import './style.css';

const api = window.pais;
function preference(key: string, fallback = '') { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } }
function remember(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* UI preference only. */ } }

function ProjectForm({ close, add, error, busy }: { close: () => void; add: (name: string, description: string, repo: string, ref: string, index: string) => void; error: string; busy: boolean }) {
    const [name, setName] = useState(''), [description, setDescription] = useState(''), [repo, setRepo] = useState(''), [ref, setRef] = useState('main'), [index, setIndex] = useState('docs/INDEX.md');
    return <div className="overlay"><form className="modal" onSubmit={e => { e.preventDefault(); add(name, description, repo, repo ? ref : '', repo ? index : ''); }}><h2>新建项目</h2>{error && <div className="inline-error">{error}</div>}
        <label>项目名称<input autoFocus required maxLength={120} value={name} onChange={e => setName(e.target.value)}/></label><label>简介及总体目标<textarea rows={4} value={description} onChange={e => setDescription(e.target.value)}/></label>
        <details><summary>关联远端仓库（可选）</summary><label>GitHub owner/repo<input value={repo} onChange={e => setRepo(e.target.value)}/></label>{repo && <><label>管理资料所在分支<input required value={ref} onChange={e => setRef(e.target.value)}/></label><label>知识索引相对路径<input required value={index} onChange={e => setIndex(e.target.value)}/></label></>}</details>
        <div className="actions"><button type="button" disabled={busy} onClick={close}>取消</button><button className="primary" disabled={busy}>创建项目</button></div></form></div>;
}

function App() {
    const [projects, setProjects] = useState<Project[]>([]), [workspaces, setWorkspaces] = useState<Record<string, Workspace>>({}), [pid, setPid] = useState(''), [visited, setVisited] = useState<string[]>([]);
    const [managements,setManagements]=useState<Record<string,ManagementView>>({});
    function updateManagement(id:string,v:ManagementView){setManagements(m=>({...m,[id]:v}));}
    function currentManagement(id:string){const j=managements[id]?.journal;return j?replay(j):undefined;}
    function archived(id:string){const m=currentManagement(id);return m?m.lifecycle==='archived':!!workspaces[id]?.archived;}
    const [ready, setReady] = useState(false), [notice, setNotice] = useState(''), [form, setForm] = useState(false), [formError, setFormError] = useState(''), [busy, setBusy] = useState(false);
    const [query, setQuery] = useState(''), [showArchived, setShowArchived] = useState(false);
    const [requests,setRequests]=useState<Record<string,{route:string;sequence:number}>>({});
    function jump(id:string,route:string){setRequests(v=>({...v,[id]:{route,sequence:(v[id]?.sequence||0)+1}}));enter(id);}
    function enter(id: string) { setPid(id); setVisited(v => v.includes(id) ? v : [...v, id]); remember('last.project', id); }
    function update(w: Workspace) { setWorkspaces(v => ({ ...v, [w.projectId]: w })); }
    useEffect(() => { void (async () => { try { const ps = await api.projects(); const ws: Record<string, Workspace> = {}, ms:Record<string,ManagementView>={}; for (const p of ps) { ws[p.id] = await api.workspace(p.id); try{ms[p.id]=await api.managementRead(p.id,false);}catch(e){ms[p.id]={state:'failed',error:String(e)};} } setProjects(ps); setWorkspaces(ws); setManagements(ms); const isArchived=(id:string)=>ms[id]?.journal?replay(ms[id].journal!).lifecycle==='archived':ws[id].archived; const last = preference('last.project'); if (last && ps.some(p => p.id === last && !isArchived(p.id))) enter(last); else if (ps.length === 1 && !isArchived(ps[0].id)) enter(ps[0].id); } catch(e) { setNotice(String(e)); } finally { setReady(true); } })(); }, []);
    async function add(name: string, description: string, repo: string, ref: string, index: string) { setBusy(true); setFormError(''); try { const ps = await api.addProject(name, repo.trim(), ref.trim(), index.trim()); const p = ps.at(-1)!; setProjects(ps); const w = await api.updateWorkspace(p.id, description, false); update(w); setForm(false); enter(p.id); } catch(e) { setFormError(String(e)); } finally { setBusy(false); } }
    const project = projects.find(p => p.id === pid);
    const attention=projects.flatMap(p=>{const m=currentManagement(p.id);if(m){if(['ended','archived','paused'].includes(m.lifecycle))return [];return [...m.decisions.filter(d=>d.state==='pending').map(d=>({pid:p.id,project:p.name,title:d.title,state:'待决定',route:'results'})),...m.works.filter(w=>['submitted','review'].includes(w.state)).map(w=>({pid:p.id,project:p.name,title:w.title,state:'待检查',route:'works'}))];}const w=workspaces[p.id];if(!w||w.archived||w.localPlan&&['ended','paused'].includes(w.localPlan.lifecycle))return [];return [...w.items.filter(i=>isActualWork(i)&&!i.sourceKey&&!workFinished(i)&&(['待审查','待验证'].includes(i.status)||i.assignee==='本人')).map(i=>({pid:p.id,project:p.name,title:i.title,state:i.status,route:'item:'+i.id})),...(w.projectView?.origin==='archive'?[]:w.projectView?.value.actions||[]).filter(a=>a.actor==='负责人'&&!w.items.some(i=>i.suggestionId===a.id)).map(a=>({pid:p.id,project:p.name,title:a.title,state:'共享建议',route:'suggestion:'+a.id}))];});
    return <div className="app"><header className="app-header"><div className="brand"><div className="mark">P</div><span>Project-AI-Sys</span></div><button className="home-button" onClick={() => { setPid(''); remember('last.project', ''); }}>工作台</button>{project && <select aria-label="切换项目" value={pid} onChange={e => enter(e.target.value)}>{projects.filter(p => !archived(p.id) || p.id === pid).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}<span className="grow"/><button onClick={() => { setFormError(''); setForm(true); }}>＋ 新建项目</button></header>
    {notice && <div role="alert" className="notice">{notice}<button title="关闭提示" onClick={() => setNotice('')}>×</button></div>}
    {!pid && <div className="project-center"><div className="page-heading"><div><h1>我的工作台</h1></div><button className="primary" onClick={() => { setFormError(''); setForm(true); }}>＋ 新建项目</button></div>{attention.length>0&&<section className="v6-attention"><h2>需要我处理</h2>{attention.map(x=><button className="v6-line" key={x.pid+':'+x.route+':'+x.title} onClick={()=>jump(x.pid,x.route)}><span>{x.title}<small>　{x.project}</small></span><small>{x.state}</small></button>)}</section>}<h2 className="v6-project-title">项目</h2><div className="list-filter"><button className={!showArchived ? 'chosen' : ''} onClick={() => setShowArchived(false)}>未归档</button><button className={showArchived ? 'chosen' : ''} onClick={() => setShowArchived(true)}>已归档</button><span className="grow"/><input placeholder="搜索项目" value={query} onChange={e => setQuery(e.target.value)}/></div><div className="project-list">{projects.filter(p => archived(p.id) === showArchived && (p.name + ' ' + (workspaces[p.id]?.description || '')).toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(p => { const w = workspaces[p.id],m=currentManagement(p.id); return <button className="project-row" key={p.id} onClick={() => enter(p.id)}><div className="project-symbol">{p.name.slice(0, 1).toUpperCase()}</div><div><strong>{p.name}</strong><p>{m?.definition?.purpose || w?.localPlan?.value.purpose || w?.plan?.value?.purpose || w?.description || w?.projectView?.value.goal || (p.repo ? p.repo : '本地项目')}</p></div><span className="muted">{m?lifecycleNames[m.lifecycle]+' · ':w?.localPlan?({draft:'草拟',active:'开展中',paused:'暂停',ended:w.localPlan.outcome==='completed'?'已完成':'已终止',archived:'已归档'}[w.localPlan.lifecycle])+' · ':''}{m?m.works.filter(x=>x.state!=='cancelled'&&!workValid(m,x)).length+' 项未结束或需复核':(w?.items.filter(x=>isActualWork(x)&&!workFinished(x)).length || 0) + ' 项原始未关闭工作'}</span><span>进入 ›</span></button>; })}</div>{ready && !projects.length && <div className="empty-block">创建你的第一个项目。</div>}{!ready && <p>正在读取本地项目…</p>}</div>}
    {visited.map(id => { const p = projects.find(x => x.id === id); return p ? <WorkspaceView key={id} project={p} data={workspaces[id] || emptyWorkspace(id)} management={managements[id]||{state:'missing'}} managementChanged={v=>updateManagement(id,v)} changed={update} updateProjects={setProjects} onError={setNotice} visible={id === pid} requested={requests[id]}/> : null; })}
    <footer><span>{project?.name || '项目中心'}</span><span className="grow"/><span>Desktop 0.9 M2 候选</span></footer>
    {form && <ProjectForm error={formError} busy={busy} close={() => setForm(false)} add={(...args) => void add(...args)}/>}
    </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
