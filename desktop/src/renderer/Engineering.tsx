import React, { useEffect, useState } from 'react';
import type {EngineeringSearch} from '../main/engineering-search.ts';
import {assetFormat} from '../shared/asset-format.ts';
import { CodeView } from './CodeView';
import type { Project, FileItem, Source, GitState, Comparison, Change, EngineeringSelection } from '../shared/types.ts';
const api = window.pais;
function pref(key: string) { try { return localStorage.getItem(key) || ''; } catch { return ''; } }
function remember(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* 不影响阅读。 */ } }
const short = (v?: string | null) => v?.slice(0, 10) || '—';
const empty = (path: string): Source => ({ path, text: '', encoding: '不存在', eol: '—', size: 0, warnings: [] });
function Tree({pid,eid,rel='',select,selected='',expanded,toggle}:{pid:string;eid:string;rel?:string;select:(file:string)=>void;selected?:string;expanded:string[];toggle:(path:string)=>void}){
 const [items,setItems]=useState<FileItem[]>([]),[error,setError]=useState('');
 useEffect(()=>{let live=true;setError('');setItems([]);void api.tree(pid,eid,rel).then(v=>{if(live)setItems(v);}).catch(e=>{if(live)setError(String(e));});return()=>{live=false;};},[pid,eid,rel]);
 return <div className="tree">{error&&<small className="inline-error">{error}</small>}{items.map(f=><React.Fragment key={f.path}><button className={'tree-row '+(selected===f.path?'selected-file':'')} disabled={f.kind==='link'} title={f.path} onClick={()=>f.kind==='dir'?toggle(f.path):select(f.path)}><span className={f.kind==='dir'?'folder':'file-icon'}>{f.kind==='dir'?(expanded.includes(f.path)?'▾':'▸'):f.kind==='link'?'↗':'·'}</span><span className="tree-file-name">{f.name}</span></button>{f.kind==='dir'&&expanded.includes(f.path)&&<div className="indent"><Tree pid={pid} eid={eid} rel={f.path} select={select} selected={selected} expanded={expanded} toggle={toggle}/></div>}</React.Fragment>)}</div>;
}
function SearchCoverage({result}:{result:EngineeringSearch}){return <div className="search-coverage"><span>文本检索 · {result.scanned} 文件 / {result.directories} 目录</span>{!!(result.unreadable||result.excluded||result.unsupported)&&<small>不可读取 {result.unreadable} · 排除 {result.excluded} · 非文本范围 {result.unsupported}</small>}{!!result.limits.length&&<small className="search-limit">{result.limits.join('、')}，结果不完整</small>}</div>;}
function rememberedFolders(pid:string,eid:string):string[]{try{const v=JSON.parse(pref('engineering.'+pid+'.'+eid+'.folders')||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,1000):[];}catch{return [];}}
function FileTree({pid,eid,selected='',select,revision=0}:{pid:string;eid:string;selected?:string;select:(file:string)=>void;revision?:number}){
 const [expanded,setExpanded]=useState(()=>rememberedFolders(pid,eid));
 useEffect(()=>{if(selected){const parts=selected.split('/');setExpanded(v=>[...new Set([...v,...parts.slice(0,-1).map((_,i)=>parts.slice(0,i+1).join('/'))])]);}},[selected]);
 useEffect(()=>{remember('engineering.'+pid+'.'+eid+'.folders',JSON.stringify(expanded.slice(0,1000)));},[pid,eid,expanded]);
 return <Tree key={revision} pid={pid} eid={eid} selected={selected} select={select} expanded={expanded} toggle={p=>setExpanded(v=>v.includes(p)?v.filter(x=>x!==p):[...v,p])}/>;
}
/** Reading keeps the actual engineering tree available in the primary sidebar. */
export function EngineeringExplorer({project,engineId,selected,open,settings,onError,chooseEngine}:{project:Project;engineId:string;chooseEngine:(id:string)=>void;selected?:string;open:(eid:string,file:string,line?:number)=>void;settings:()=>void;onError:(s:string)=>void}){
 const eid=engineId;const [revision,setRevision]=useState(0),[query,setQuery]=useState(''),[hits,setHits]=useState<EngineeringSearch|null>(null),[busy,setBusy]=useState(false);
 const request=React.useRef(0);
 useEffect(()=>{request.current++;setHits(null);setBusy(false);},[eid]);
 const engine=project.engines.find(e=>e.id===eid);
 function select(file:string,line?:number){if(assetFormat(file)==='external'){void api.revealEngineeringAsset(project.id,eid,file).catch(e=>onError(String(e)));return;}open(eid,file,line);}
 async function search(){if(!engine||!query.trim())return;const token=++request.current;setBusy(true);setHits(null);try{const rows=await api.search(project.id,eid,query);if(token===request.current)setHits(rows);}catch(e){if(token===request.current)onError(String(e));}finally{if(token===request.current)setBusy(false);}}
 return <div className="reading-explorer"><div className="explorer-controls"><select aria-label="当前工程" value={eid} onChange={e=>chooseEngine(e.target.value)}><option value="" disabled>选择工程</option>{project.engines.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select><button title="工程管理" onClick={settings}>⚙</button><button title="刷新文件树" disabled={!engine} onClick={()=>setRevision(v=>v+1)}>↻</button></div>
 {engine&&<><div className="explorer-search"><input aria-label="工程全文搜索" placeholder="搜索工程文本" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')void search();}}/><button disabled={busy||!query.trim()} onClick={()=>void search()}>{busy?'检索中…':'查找'}</button></div>{hits!==null&&<div className="explorer-hits"><div className="explorer-controls"><strong>{hits.results.length} 项</strong><button onClick={()=>setHits(null)}>关闭结果</button></div><SearchCoverage result={hits}/>{hits.results.map((h,i)=><button key={i} title={h.path+':'+h.line} onClick={()=>select(h.path,h.line)}><strong>{h.path.split('/').at(-1)}:{h.line}</strong><small>{h.text}</small></button>)}</div>}<div className="explorer-tree"><FileTree key={eid} pid={project.id} eid={eid} revision={revision} selected={eid===engineId?selected:undefined} select={select}/></div></>}
 {!engine&&<button onClick={settings}>关联本地工程</button>}<div className="explorer-footer"><button disabled={!engine} onClick={()=>void api.open(project.id,eid,false).catch(e=>onError(String(e)))}>打开目录</button><button disabled={!engine?.entry} onClick={()=>void api.open(project.id,eid,true).catch(e=>onError(String(e)))}>打开 IDE</button></div></div>;
}

type Tab = { id: string; engine: string; source: Source; before?: Source; line?: number };
export function EngineeringView({ project, changed, onError,openAsset,recordVerification,engineId,chooseEngine,externalExplorer=false }: { project: Project;engineId:string;chooseEngine:(id:string)=>void;externalExplorer?:boolean; changed: (p: Project[]) => void; onError: (s: string) => void;openAsset?:(eid:string,file:string,line?:number)=>void;recordVerification?:(eid:string,state:GitState|undefined)=>void }) {
    const pid = project.id;
    const eid=engineId,setEid=chooseEngine;const [mode, setMode] = useState<'files' | 'git'>('files');
    const [tabs, setTabs] = useState<Tab[]>([]), [active, setActive] = useState(''), [busy, setBusy] = useState(false);
    const [gs, setGs] = useState<GitState>(), [gitError, setGitError] = useState(''), [cmp, setCmp] = useState<Comparison>();
    const [query, setQuery] = useState(''), [hits, setHits] = useState<EngineeringSearch|null>(null), [treeRevision, setTreeRevision] = useState(0);
    const [form, setForm] = useState<EngineeringSelection|null>(null), [editing,setEditing]=useState(false), [formError,setFormError]=useState(''),[remoteChoices,setRemoteChoices]=useState<string[]>([]), [name, setName] = useState(''), [branch, setBranch] = useState(''), [entry, setEntry] = useState('');
    const m = project.engines.find(x => x.id === eid), tab = tabs.find(x => x.id === active && x.engine === eid);
    useEffect(() => { remember('engineering.' + pid + '.engine', eid); }, [pid, eid]);
    async function run(f: () => Promise<void>) { setBusy(true);setFormError(''); try { await f(); } catch (e) { if(form)setFormError(String(e));else onError(String(e)); } finally { setBusy(false); } }
    useEffect(() => {
        setGs(undefined); setCmp(undefined); setHits(null); setGitError('');
        let live = true;
        if (eid) api.gitState(pid, eid).then(s => { if (live) setGs(s); }).catch(e => { if (live) setGitError(String(e)); });
        return () => { live = false; };
    }, [pid,eid,m?.candidateBranch,m?.repo]);
    function show(source: Source, before?: Source, line?: number, target = 'working') {
        const id = eid + ':' + target + ':' + source.path, next = { id, engine: eid, source, before, line };
        setTabs(v => v.some(x => x.id === id) ? v.map(x => x.id === id ? next : x) : [...v, next]); setActive(id);
    }
    function read(file: string, line?: number) { if(openAsset&&assetFormat(file)!=='external'){openAsset(eid,file,line);return;}void run(async () => { show(await api.read(pid, eid, file, 'working'), undefined, line); setMode('files'); }); }
    async function compare(target: 'working' | 'candidate') { setCmp(await api.changes(pid, eid, target)); setGs(await api.gitState(pid, eid)); }
    function inspect(c: Change) { void run(async () => {
        if (!cmp) return;
        const actual = await api.gitState(pid, eid); if (actual.head !== cmp.base || (cmp.target !== 'working' && actual.candidate !== cmp.target)) throw new Error('比较版本已改变，请重新比较');
        const before = c.status === 'A' || c.status === '?' ? empty(c.path) : await api.read(pid, eid, c.oldPath ?? c.path, 'head');
        const after = c.status === 'D' ? empty(c.path) : await api.read(pid, eid, c.path, cmp.target === 'working' ? 'working' : 'candidate');
        show(after, before, undefined, cmp.base + ':' + cmp.target);
    }); }
    function add(n='',file='',remoteBranch='',existingId?:string){void run(async()=>{
        const picked=await api.chooseEngineering(pid,existingId);if(!picked)return;
        const existing=project.engines.find(e=>e.id===existingId);
        setEditing(!!existing);setRemoteChoices([]);setName(existing?.name||n||picked.name);
        setEntry(existing?.entry||(picked.entries.includes(file)?file:picked.entries.length===1?picked.entries[0]:''));
        setBranch(existing?.candidateBranch||(picked.repo&&picked.repo.toLowerCase()===project.repo.toLowerCase()?remoteBranch:''));
        setForm(picked);
    });}
    const choices=form?[...new Set([...form.branches,...remoteChoices,...(form.repo&&form.repo.toLowerCase()===project.repo.toLowerCase()?project.remoteEngines.map(e=>e.branch):[]),...(branch?[branch]:[])])].sort():[];
    const entries=form?[...new Set([...form.entries,...(entry?[entry]:[])])]:[];
    return <div className="engineering">
        <div className="toolbar">{!externalExplorer&&<select value={eid} disabled={busy} onChange={e => { const id = e.target.value; setEid(id); setActive(tabs.find(x => x.engine === id)?.id || ''); }}><option value="" disabled>选择工程</option>{project.engines.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select>}<button disabled={busy} onClick={() => add()}>＋ 添加工程</button>{m&&<button disabled={busy} onClick={()=>add('','','',m.id)}>工程设置</button>}{!externalExplorer&&<><button disabled={!m || busy} onClick={() => void run(() => api.open(pid, eid, false))}>打开目录</button><button disabled={!m?.entry || busy} onClick={() => void run(() => api.open(pid, eid, true))}>打开 IDE</button></>}<span className="grow"/>{m&&recordVerification&&<button disabled={busy} onClick={()=>void run(async()=>{let actual:GitState|undefined;try{actual=await api.gitState(pid,eid);}catch{/* ordinary local directory */}recordVerification(eid,actual);})}>记录验证</button>}{m && <><button className={mode === 'files' ? 'chosen' : ''} onClick={() => setMode('files')}>源码</button><button className={mode === 'git' ? 'chosen' : ''} onClick={() => setMode('git')}>变更与历史</button></>}</div>
        {!m ? <div className="page"><h1>工程工作空间</h1><p className="muted">将实际工程和资料目录加入项目，不会移动、复制或初始化 Git。</p>{project.remoteEngines.map(e => <div className="asset-row" key={e.branch}><div><strong>{e.name}</strong><div className="muted">{e.branch} / {e.entry}</div></div><button onClick={() => add(e.name,e.entry,e.branch)}>关联本地目录</button></div>)}<button className="primary" onClick={() => add()}>添加本地工程</button></div> : <div className="engineering-body">{(!externalExplorer||mode==='git')&&<aside className="engineering-tree"><div className="section-title">{mode === 'files' ? '工程文件' : '变更文件'}<button onClick={() => setTreeRevision(v => v + 1)}>刷新</button></div>{mode === 'files' ? <FileTree key={eid} pid={pid} eid={eid} revision={treeRevision} select={read}/> : cmp?.changes.map(c => <button key={c.path} className="tree-row" onClick={() => inspect(c)}><b className={'status-' + c.status}>{c.status}</b> {c.path}</button>)}<div className="section-title"><button disabled={busy} onClick={() => {if(window.confirm('移除此工程关联？本地文件不会删除。'))void run(async () => { const p = await api.removeAssociation(pid, eid); changed(p); setEid(p.find(x => x.id === pid)?.engines[0]?.id || ''); });}}>移除关联</button></div></aside>}<div className="engineering-main">
        {mode === 'files' ? !externalExplorer&&<div className="toolbar"><input placeholder="搜索工程文本" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && query.trim()) void run(async () => setHits(await api.search(pid, eid, query))); }}/><button disabled={!query.trim() || busy} onClick={() => void run(async () => setHits(await api.search(pid, eid, query)))}>搜索</button><span className="grow"/><button disabled={!tab || busy} onClick={() => { if (tab) read(tab.source.path, tab.line); }}>重读文件</button></div> : <><div className="toolbar"><button disabled={busy} onClick={() => void run(async () => { setGs(await api.gitState(pid, eid)); setGitError(''); setCmp(undefined); })}>刷新版本</button><button disabled={busy || !gs} onClick={() => void run(() => compare('working'))}>本地变化</button><button disabled={busy || !gs || !m.candidateBranch} onClick={() => void run(async () => { setGs(await api.fetch(pid, eid)); setCmp(undefined); })}>获取候选</button><button disabled={busy || !gs?.candidate} onClick={() => void run(() => compare('candidate'))}>比较候选</button><button disabled={busy||!gs?.candidate} onClick={()=>void run(async()=>{const prepared=await api.prepareCandidate(pid,eid,gs!.candidate!);if(prepared){changed(prepared.projects);setEid(prepared.engineeringId);setMode('files');setCmp(undefined);setActive('');}})}>准备验证工程</button></div>{gs ? <div className="git-summary">HEAD {short(gs.head)}　{gs.branch}　{gs.dirty ? '有修改' : '干净'}　候选 {short(gs.candidate)}　{gs.comparison}</div> : <div className="strip muted">未读取到 Git 版本。{gitError}</div>}{cmp && <div className="toolbar"><span>{cmp.reason}</span><span className="grow"/><button disabled={busy || !cmp.canApply} onClick={() => void run(async () => { setGs(await api.apply(pid, eid, cmp.base, cmp.target)); await compare('working'); setTreeRevision(v => v + 1); })}>应用候选</button></div>}</>}
        {!externalExplorer&&hits && mode === 'files' && <div className="hits"><div className="section-title">搜索结果 {hits.results.length}<button onClick={() => setHits(null)}>关闭</button></div><SearchCoverage result={hits}/>{hits.results.map((h, i) => <button key={i} onClick={() => read(h.path, h.line)}>{h.path}:{h.line}　{h.text}</button>)}</div>}
        <div className="tabbar">{tabs.filter(x => x.engine === eid).map(x => <div key={x.id} className={'reader-tab ' + (active === x.id ? 'active' : '')}><button title={x.source.path} onClick={() => { setActive(x.id); setMode(x.before ? 'git' : 'files'); }}>{x.source.path.split('/').at(-1)}{x.before ? ' · 差异' : ''}</button><button title="关闭" onClick={() => { setTabs(v => v.filter(y => y.id !== x.id)); if (active === x.id) setActive(''); }}>×</button></div>)}</div>
        {tab && (mode === 'git' ? !!tab.before : !tab.before) ? <><div className="filebar">{tab.source.path}<span className="grow"/>{tab.source.encoding}　{tab.source.eol}　{tab.source.size} B</div>{tab.source.warnings.length > 0 && <div className="strip warning">{tab.source.warnings.join('；')}</div>}<CodeView source={tab.source} before={tab.before} line={tab.line} identity={pid + ':' + tab.id}/></> : mode === 'git' ? <div className="page"><h2>实际 Git 历史</h2><pre className="history">{gs?.history || '未读取版本'}</pre><h2>工作区状态</h2><pre className="history">{gs?.changes || '无已读取的变化'}</pre></div> : <div className="page engineering-summary"><h1>{m.name}</h1><dl><dt>本地目录</dt><dd title={m.root}>{m.root}</dd><dt>IDE 入口</dt><dd>{m.entry||'未选择'}</dd>{m.repo&&<><dt>仓库</dt><dd>{m.repo}</dd></>}{gs&&<><dt>当前版本</dt><dd>{gs.branch} · {short(gs.head)} · {gs.dirty?'有本地修改':'无本地修改'}</dd></>}{m.candidateBranch&&<><dt>候选分支</dt><dd>{m.candidateBranch}</dd></>}</dl><p>从左侧工程文件树打开文件，或查看变更与历史。</p><button onClick={()=>add('','','',eid)}>工程设置</button><button onClick={()=>{if(window.confirm('移除此工程关联？本地文件不会删除。'))void run(async()=>{const p=await api.removeAssociation(pid,eid);changed(p);setEid(p.find(x=>x.id===pid)?.engines[0]?.id||'');});}}>移除关联</button></div>}
        </div></div>}
        {form&&<div className="overlay"><form className="modal" onSubmit={e=>{e.preventDefault();void run(async()=>{const saved=await api.saveEngineering(pid,form.token,name,branch,entry);changed(saved.projects);setEid(saved.engineeringId);setForm(null);setActive('');setMode('files');});}}>
          <h2>{editing?'工程设置':'添加工程'}</h2>{formError&&<p className="inline-error">{formError}</p>}
          <label>本地目录<div className="v6-line"><span style={{overflowWrap:'anywhere'}} title={form.root}>{form.root}</span>{!editing&&<button type="button" disabled={busy} onClick={()=>add(name,'',branch)}>更换目录</button>}</div></label>
          <label>工程名称<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label>
          <label>IDE 工程文件<div className="v6-line"><select style={{minWidth:0,flex:1}} value={entry} onChange={e=>setEntry(e.target.value)}><option value="">仅打开目录</option>{entries.map(f=><option key={f} value={f}>{f}</option>)}</select><button type="button" disabled={busy} onClick={()=>void run(async()=>{const file=await api.chooseEngineeringEntry(pid,form.token);if(file!==null)setEntry(file);})}>浏览…</button></div></label>
          {form.repo&&<><div className="v6-muted">{form.repo}{form.branch?' · '+form.branch:''}</div><details open={!!branch||undefined}><summary>候选版本设置</summary><button type="button" disabled={busy} onClick={()=>void run(async()=>setRemoteChoices((await api.remoteBranches(form.repo)).branches))}>读取远端分支</button><label>远端候选分支<select value={branch} onChange={e=>setBranch(e.target.value)}><option value="">不关联候选分支</option>{choices.map(b=><option key={b} value={b}>{b}</option>)}</select></label></details></>}
          <div className="actions"><button type="button" disabled={busy} onClick={()=>setForm(null)}>取消</button><button className="primary" disabled={busy||!name.trim()}>{editing?'保存':'添加工程'}</button></div>
        </form></div>}
    </div>;
}
