import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { emptyWorkspace } from '../shared/workspace.ts';
import {recordEntries} from '../shared/search-records.ts';
import {findEntries} from '../shared/knowledge-search.ts';
import { isActualWork, workFinished, refreshProjectSources } from '../shared/project-assets.ts';
import type { SourceRefresh } from '../shared/project-assets.ts';
import type { Workspace } from '../shared/workspace.ts';
import type { Project } from '../shared/types.ts';
import { replay, workValid } from '../shared/management.ts';
import {projectAttention,unadoptedActions} from '../shared/project-picture.ts';
import type { ManagementView } from '../main/management-store.ts';
import type {ProfileUsage} from '../main/profile-usage.ts';
import { lifecycleNames } from './ManagedPanel';
import { WorkspaceView } from './WorkspaceView';
import {BranchChoice,RemoteFileChoice,repositoryName,useBranches} from './ResourcePicker';
import {resetPanePreferences} from './pane-preferences';
import {errorMessage} from './error-message';
import './style.css';
import './workspace-layout.css';

const api = window.pais;
function preference(key: string, fallback = '') { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } }
function remember(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* UI preference only. */ } }

function ProjectForm({ close, add, error, busy }: { close: () => void; add: (name: string, description: string, repo: string, ref: string, index: string) => void; error: string; busy: boolean }) {
    const [name,setName]=useState(''),[description,setDescription]=useState(''),[repo,setRepo]=useState(''),[observedRepo,setObservedRepo]=useState(''),[ref,setRef]=useState(''),[index,setIndex]=useState('');
    const branches=useBranches(observedRepo);
    useEffect(()=>{if(!ref&&branches.result?.preferredBranch)setRef(branches.result.preferredBranch);},[branches.result,ref]);
    return <div className="overlay"><form className="modal" onSubmit={e => { e.preventDefault(); add(name,description,repositoryName(repo),repo?ref:'',repo?index:''); }}><h2>新建项目</h2>{error && <div className="inline-error">{error}</div>}
        <label>项目名称<input autoFocus required maxLength={120} value={name} onChange={e => setName(e.target.value)}/></label><label>简介及总体目标<textarea rows={4} value={description} onChange={e => setDescription(e.target.value)}/></label>
        <details open><summary>关联 GitHub 仓库</summary><label>仓库地址<div className="resource-choice-line"><input placeholder="粘贴仓库链接或 owner/repo" value={repo} onChange={e=>{setRepo(e.target.value);setObservedRepo('');setRef('');setIndex('');}}/><button type="button" disabled={!repo.trim()||branches.busy} onClick={()=>{const v=repositoryName(repo);setRepo(v);setObservedRepo(v);if(v===observedRepo)branches.retry();if(!name.trim())setName(v.split('/').at(-1)||'');}}>读取仓库</button></div></label>{repo&&<>{branches.busy&&<small>正在读取分支…</small>}{branches.error&&<p className="inline-error">{branches.error}</p>}<BranchChoice label="项目分支" value={ref} change={v=>{setRef(v);setIndex('');}} branches={branches.result}/><RemoteFileChoice repo={observedRepo} branch={ref} value={index} change={setIndex} label="项目索引（可选）" purpose="project-index" optional/><small>不选择索引时，直接使用仓库根目录。已有管理资料位于子目录的项目，请选择该目录中的索引。</small><details><summary>手动指定（离线时）</summary><label>项目分支<input value={ref} onChange={e=>setRef(e.target.value)}/></label><label>知识索引位置<input value={index} onChange={e=>setIndex(e.target.value)}/></label></details></>}</details>
        <div className="actions"><button type="button" disabled={busy} onClick={close}>取消</button><button className="primary" disabled={busy||!!repo&&!ref}>创建项目</button></div></form></div>;
}

function App() {
    const [density,setDensity]=useState<'compact'|'standard'>(()=>preference('layout.density')==='standard'?'standard':'compact');
    function changeDensity(next:'compact'|'standard'){setDensity(next);remember('layout.density',next);}
    const [projects, setProjects] = useState<Project[]>([]), [workspaces, setWorkspaces] = useState<Record<string, Workspace>>({}), [pid, setPid] = useState(''), [visited, setVisited] = useState<string[]>([]);
    const [loadErrors,setLoadErrors]=useState<Record<string,string>>({});
    const [managements,setManagements]=useState<Record<string,ManagementView>>({});
    function updateManagement(id:string,v:ManagementView){setManagements(m=>({...m,[id]:v}));if(v.localLinks)setWorkspaces(old=>old[id]?{...old,[id]:{...old[id],workLinks:v.localLinks,pendingWorkLinks:v.localPendingLinks}}:old);}
    function currentManagement(id:string){const j=managements[id]?.journal;return j?replay(j):undefined;}
    function archived(id:string){const m=currentManagement(id);return m?m.lifecycle==='archived':!!workspaces[id]?.archived;}
    const [ready, setReady] = useState(false), [notice, setNotice] = useState(''), [form, setForm] = useState(false), [formError, setFormError] = useState(''), [busy, setBusy] = useState(false);
    const [refreshing,setRefreshing]=useState(false);
    const [copyDialog,setCopyDialog]=useState(false),[copyBusy,setCopyBusy]=useState(false),[usage,setUsage]=useState<ProfileUsage>(),[usageError,setUsageError]=useState('');
    async function openData(){
        setCopyDialog(true);setUsage(undefined);setUsageError('');
        try{setUsage(await api.profileUsage());}catch(e){setUsageError(String(e));}
    }
    const sizeText=(bytes:number)=>bytes>=1024*1024*1024?(bytes/1024/1024/1024).toFixed(2)+' GB':bytes>=1024*1024?(bytes/1024/1024).toFixed(1)+' MB':bytes>=1024?(bytes/1024).toFixed(1)+' KB':bytes+' B';
    const usageNames={management:'项目管理记录',records:'历史正文',assets:'历史原件',documents:'文档缓存',chats:'对话关联',legacy:'旧版资料'};
    const retainedCacheBytes=(value:ProfileUsage)=>value.groups.filter(g=>g.kind==='assets'||g.kind==='documents').reduce((n,g)=>n+g.bytes,0);
    async function copyData(restore:boolean){
        if(copyBusy)return;
        setCopyBusy(true);
        try{
            const r=await (restore?api.restoreProfile():api.backupProfile());
            if(r){setCopyDialog(false);setNotice((restore?'恢复副本已生成，当前数据未修改。独立启动参数：--pais-data-dir=':'备份已生成：')+r.path+'（'+r.files+' 个文件）');}
        }catch(e){setNotice(String(e));}finally{setCopyBusy(false);}
    }
    const [sourceRefreshes,setSourceRefreshes]=useState<Record<string,SourceRefresh>>({});
    async function refreshAll(){
        if(refreshing)return;setRefreshing(true);const errors:string[]=[];
        try{
            for(const p of projects.filter(p=>p.repo&&!archived(p.id))){
                const r=await refreshProjectSources(api,p.id);
                if(r.workspace)update(r.workspace);
                if(r.management)updateManagement(p.id,r.management);
                setSourceRefreshes(old=>({...old,[p.id]:r.sources}));
                if(r.managementError)errors.push(p.name+' · 管理：'+r.managementError);
                if(r.sources.notices.length)errors.push(p.name+' · 资料：'+r.sources.notices.join('；'));
            }
            if(errors.length)setNotice(errors.join('；'));
        }finally{setRefreshing(false);}
    }
    const [globalSearch,setGlobalSearch]=useState(false),[globalQuery,setGlobalQuery]=useState('');
    const [query, setQuery] = useState(''), [showArchived, setShowArchived] = useState(false);
    const [requests,setRequests]=useState<Record<string,{route:string;sequence:number}>>({});
    function jump(id:string,route:string){setRequests(v=>({...v,[id]:{route,sequence:(v[id]?.sequence||0)+1}}));enter(id);}
    function enter(id: string) { setPid(id); setVisited(v => v.includes(id) ? v : [...v, id]); remember('last.project', id); }
    function update(w: Workspace) { setWorkspaces(v => ({ ...v, [w.projectId]: w })); }
    useEffect(() => { void (async () => { try { const ps = await api.projects(); const ws: Record<string, Workspace> = {}, ms:Record<string,ManagementView>={}; const failures:Record<string,string>={}; for (const p of ps) { try{ws[p.id] = await api.workspace(p.id);}catch(e){failures[p.id]=String(e);} try{ms[p.id]=await api.managementRead(p.id,false);if(ws[p.id]&&ms[p.id].localLinks)ws[p.id]={...ws[p.id],workLinks:ms[p.id].localLinks,pendingWorkLinks:ms[p.id].localPendingLinks};}catch(e){ms[p.id]={state:'failed',error:String(e)};} } setProjects(ps); setWorkspaces(ws); setManagements(ms); setLoadErrors(failures); const isArchived=(id:string)=>ms[id]?.journal?replay(ms[id].journal!).lifecycle==='archived':!!ws[id]?.archived; const last = preference('last.project'); if (last && ps.some(p => p.id === last && !isArchived(p.id))) enter(last); else if (ps.length === 1 && !isArchived(ps[0].id)) enter(ps[0].id); } catch(e) { setNotice(String(e)); } finally { setReady(true); } })(); }, []);
    async function add(name: string, description: string, repo: string, ref: string, index: string) { setBusy(true); setFormError(''); try { const ps = await api.addProject(name, repo.trim(), ref.trim(), index.trim()); const p = ps.at(-1)!; setProjects(ps); const w = await api.updateWorkspace(p.id, description, false); update(w); setForm(false); enter(p.id); } catch(e) { setFormError(String(e)); } finally { setBusy(false); } }
    const project = projects.find(p => p.id === pid);
    const attention=projects.flatMap(p=>{
      if(loadErrors[p.id])return [];
      const m=currentManagement(p.id),w=workspaces[p.id],v=w?.projectView;
      if(w?.archived||m&&['ended','archived'].includes(m.lifecycle)||!m&&w?.localPlan&&['ended','paused','archived'].includes(w.localPlan.lifecycle))return [];
      const suggestions=v&&v.origin!=='archive'&&v.value.repo===p.repo&&v.value.managementRef===p.managementRef&&(p.repo||v.value.project===p.name)?unadoptedActions(v.value.actions,w!,m):[];
      const x=projectAttention(m,suggestions,workValid);
      return [...x.decisions.map(d=>({pid:p.id,project:p.name,title:d.title,state:'负责人决定',route:'managed-decision:'+d.id})),
        ...x.ownerWorks.map(q=>({pid:p.id,project:p.name,title:q.title,state:q.state==='blocked'?'本人工作 · 等待':'本人工作',route:'managed-work:'+q.id})),
        ...x.ownerSuggestions.map(q=>({pid:p.id,project:p.name,title:q.title,state:'建议 · 待核对',route:'suggestion:'+q.id})),
        ...(!m?(w?.items||[]).filter(i=>isActualWork(i)&&!i.sourceKey&&!workFinished(i)&&i.assignee==='本人').map(i=>({pid:p.id,project:p.name,title:i.title,state:i.status,route:'item:'+i.id})):[]),
        ...(managements[p.id]?.pending?[{pid:p.id,project:p.name,title:'共享操作待核对',state:'需处理',route:'home'}]:[])];
    });
    const engineeringAttention=projects.flatMap(p=>{
      if(loadErrors[p.id]||workspaces[p.id]?.archived)return [];
      const m=currentManagement(p.id);
      if(m)return projectAttention(m,[],workValid).engineeringChecks.map(q=>({pid:p.id,project:p.name,title:q.title,state:q.state==='blocked'?'等待':q.state==='accepted'?'接受需复核':'待研发检查',route:'managed-work:'+q.id}));
      const w=workspaces[p.id];if(!w||w.localPlan&&['ended','paused','archived'].includes(w.localPlan.lifecycle))return [];
      return w.items.filter(i=>isActualWork(i)&&!i.sourceKey&&!workFinished(i)&&i.assignee!=='本人'&&['待审查','待验证'].includes(i.status)).map(i=>({pid:p.id,project:p.name,title:i.title,state:i.status,route:'item:'+i.id}));
    });
    const globalGroups=globalSearch&&globalQuery.trim()?projects.filter(p=>!loadErrors[p.id]).map(p=>({p,result:findEntries(recordEntries(workspaces[p.id],currentManagement(p.id),p.repo,p.index),globalQuery,200)})):[];const globalTotal=globalGroups.reduce((n,g)=>n+g.result.total,0);const globalHits=globalGroups.flatMap(({p,result})=>result.hits.map(h=>({...h,pid:p.id,project:p.name}))).sort((a,b)=>a.score-b.score||a.title.localeCompare(b.title,'zh-CN')).slice(0,200);
    return <div className="app" data-density={density}><header className="app-header"><div className="brand"><div className="mark">P</div><span>Project-AI-Sys</span></div><button className="home-button" onClick={() => { setPid(''); remember('last.project', ''); }}>工作台</button>{project && <select aria-label="切换项目" value={pid} onChange={e => enter(e.target.value)}>{projects.filter(p => !archived(p.id) || p.id === pid).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}<span className="grow"/><details className="app-layout-menu"><summary>布局</summary><div><button className={density==='compact'?'chosen':''} onClick={()=>changeDensity('compact')}>紧凑布局</button><button className={density==='standard'?'chosen':''} onClick={()=>changeDensity('standard')}>标准布局</button><button onClick={e=>{resetPanePreferences(pid);e.currentTarget.closest('details')?.removeAttribute('open');}}>{pid?'恢复当前项目及阅读面板尺寸':'恢复阅读面板尺寸'}</button></div></details><button onClick={()=>void openData()}>项目数据</button><button onClick={()=>{setGlobalQuery('');setGlobalSearch(true);}}>全局搜索</button>{pid&&<button onClick={() => { setFormError(''); setForm(true); }}>＋ 新建项目</button>}</header>
    {notice && <div role="alert" className="notice">{notice}<button title="关闭提示" onClick={() => setNotice('')}>×</button></div>}
    {!pid && <div className="project-center"><div className="page-heading"><div><h1>我的工作台</h1><p className="m2-caption">共享项目分别显示最近取得的管理记录和资料；刷新不修改远端或源码</p></div><div className="v6-links"><button disabled={refreshing} onClick={()=>void refreshAll()}>{refreshing?'正在刷新…':'刷新所有共享项目'}</button><button className="primary" onClick={() => { setFormError(''); setForm(true); }}>＋ 新建项目</button></div></div>{attention.length>0&&<section className="v6-attention"><h2>需要你参与</h2>{attention.map(x=><button className="v6-line" key={x.pid+':'+x.route+':'+x.title} onClick={()=>jump(x.pid,x.route)}><span>{x.title}<small>　{x.project}</small></span><small>{x.state}</small></button>)}</section>}<h2 className="v6-project-title">项目</h2><div className="list-filter"><button className={!showArchived ? 'chosen' : ''} onClick={() => setShowArchived(false)}>未归档</button><button className={showArchived ? 'chosen' : ''} onClick={() => setShowArchived(true)}>已归档</button><span className="grow"/><input placeholder="搜索项目" value={query} onChange={e => setQuery(e.target.value)}/></div><div className="project-list">{projects.filter(p => archived(p.id) === showArchived && (p.name + ' ' + (workspaces[p.id]?.description || '')).toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(p => { const w = workspaces[p.id],m=currentManagement(p.id),v=w?.projectView;const view=v&&v.value.repo===p.repo&&v.value.managementRef===p.managementRef&&(p.repo||v.value.project===p.name)?v:undefined;const pending=attention.filter(x=>x.pid===p.id).length; return <button className="project-row" key={p.id} onClick={() => enter(p.id)}><div className="project-symbol">{p.name.slice(0, 1).toUpperCase()}</div><div><strong>{p.name}</strong><p>{m?.definition?.purpose || w?.localPlan?.value.purpose || w?.plan?.value?.purpose || w?.description || w?.projectView?.value.goal || (p.repo ? p.repo : '本地项目')}</p>{view?.value.summary&&<small className="project-current-summary" title={view.value.summary}>{view.origin==='archive'?'历史认识：':view.origin==='local'?'本地认识：':'最近整理：'}{view.value.summary.slice(0,240)}{view.value.summary.length>240?'…':''}</small>}{p.repo&&<small className="m2-caption" title={managements[p.id]?.error||undefined} aria-label={managements[p.id]?.error?'刷新失败：'+managements[p.id]!.error:undefined}>{managements[p.id]?.state==='failed'?'刷新失败 · ':''}{managements[p.id]?.observedAt?'管理记录取得于 '+new Date(managements[p.id].observedAt!).toLocaleString('zh-CN'):'尚未取得管理记录'}{sourceRefreshes[p.id]?' · '+(sourceRefreshes[p.id].failed?'资料刷新失败，保留旧资料':sourceRefreshes[p.id].notices.length?'资料部分取得':'资料已取得')+' '+new Date(sourceRefreshes[p.id].at).toLocaleString('zh-CN'):''}</small>}</div><span className="muted">{loadErrors[p.id]?'工作区读取失败 · ':''}{m?lifecycleNames[m.lifecycle]:w?.localPlan?({draft:'草拟',active:'开展中',paused:'暂停',ended:w.localPlan.outcome==='completed'?'已完成':'已终止',archived:'已归档'}[w.localPlan.lifecycle]):''}{pending>0&&(m||w?.localPlan)?' · ':''}{pending>0?pending+' 项参与事项':''}</span><span>进入 ›</span></button>; })}</div>{engineeringAttention.length>0&&<details className="v6-attention picture-origin"><summary>研发检查与等待（{engineeringAttention.length}）</summary>{engineeringAttention.map(x=><button className="v6-line" key={x.pid+":"+x.route} onClick={()=>jump(x.pid,x.route)}><span>{x.title}<small>　{x.project}</small></span><small>{x.state}</small></button>)}</details>}{ready && !projects.length && <div className="empty-block">创建你的第一个项目。</div>}{!ready && <p>正在读取本地项目…</p>}</div>}
    {pid&&loadErrors[pid]&&<div className="project-center"><h1>{project?.name}</h1><p role="alert" className="inline-error">工作区读取失败，原文件已保留。{loadErrors[pid]}</p><p>其他项目仍可使用；请先备份数据并核对错误，不要重建此项目覆盖原文件。</p><button onClick={()=>{setPid('');remember('last.project','');}}>返回工作台</button></div>}
    {globalSearch&&<div className="overlay"><div className="modal search-dialog"><div className="v6-heading"><h2>全部项目搜索</h2><button onClick={()=>setGlobalSearch(false)}>×</button></div><input autoFocus placeholder="搜索已读取的工作、目标、决定及资料正文" value={globalQuery} onChange={e=>setGlobalQuery(e.target.value)}/><small>已加载项目记录，不搜索工程或未读取原件。{globalTotal} 项{globalTotal>200?'（显示前 200 项）':''}。</small><div className="search-results">{globalHits.map(r=><button key={r.pid+':'+r.route} onClick={()=>{setGlobalSearch(false);jump(r.pid,r.route);}}>{r.title}<small>{r.project} · {r.kind} · {r.match}</small><span className="global-match">{r.snippet}</span></button>)}</div></div></div>}
    {visited.map(id => { const p = projects.find(x => x.id === id); return p&&!loadErrors[id] ? <WorkspaceView key={id} project={p} data={workspaces[id] || emptyWorkspace(id)} management={managements[id]||{state:'missing'}} managementChanged={v=>updateManagement(id,v)} changed={update} updateProjects={setProjects} onError={message=>setNotice(errorMessage(message))} visible={id === pid} requested={requests[id]} externalRefresh={sourceRefreshes[id]}/> : null; })}
    <footer><span>{project?.name || '项目中心'}</span><span className="grow"/><span>Desktop 0.15</span></footer>
    {copyDialog&&<div className="overlay"><div className="modal"><h2>项目数据</h2>{usage?<><p><strong>{sizeText(usage.bytes)}</strong> · {usage.files} 个资料文件</p>{usage.groups.filter(g=>g.files).map(g=><div className="m2-line" key={g.kind}><span>{usageNames[g.kind]}</span><small>{sizeText(g.bytes)} · {g.files} 文件</small></div>)}<small title={usage.root}>{usage.root}</small>{retainedCacheBytes(usage)>0&&<p className="m2-caption" role="note">固定版本原件与文档缓存共 {sizeText(retainedCacheBytes(usage))}。阅读新版本会增加缓存。系统暂不自动清理这些缓存，以保留离线阅读和历史引用。备份会包含这些缓存，后续评估清理或归档前可先在此建立副本。</p>}</>:<p className="m2-caption">{usageError||'正在统计本机资料…'}</p>}<p>备份本机项目管理记录、对话关联及已缓存的历史原件。不包含浏览器数据或外部工程原件。请妥善保存私有资料。</p><p>恢复到新的独立目录，不覆盖当前数据。需要时通过独立启动参数检查副本。</p><div className="actions"><button disabled={copyBusy} onClick={()=>setCopyDialog(false)}>关闭</button><button disabled={copyBusy} onClick={()=>void copyData(true)}>恢复副本</button><button className="primary" disabled={copyBusy} onClick={()=>void copyData(false)}>{copyBusy?'处理中…':'备份数据'}</button></div></div></div>}
    {form && <ProjectForm error={formError} busy={busy} close={() => setForm(false)} add={(...args) => void add(...args)}/>}
    </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
