import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { EngineeringView } from './Engineering';
import { RecordEditor, ItemList, ItemDetail } from './Management';
import { emptyWorkspace, labels, newItem } from '../shared/workspace.ts';
import type { Item, ItemInput, Kind, Workspace } from '../shared/workspace.ts';
import type { Project, RemoteSnapshot } from '../shared/types.ts';
import { ProjectUnderstanding } from './ProjectUnderstanding';
import './style.css';

const api = window.pais;
const navigation = ['总览', '计划与研发', '知识', '工程', '验证', '交付'] as const;
type Section = typeof navigation[number];
const planKinds: Kind[] = ['milestone', 'area', 'work', 'decision'];
function preference(key: string, fallback = '') { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } }
function remember(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* 缓存不可用时仍可操作。 */ } }
function sectionFor(kind: Kind): Section { return kind === 'knowledge' ? '知识' : kind === 'validation' ? '验证' : kind === 'delivery' ? '交付' : '计划与研发'; }
function Icon({ section }: { section: Section }) {
    const paths: Record<Section, ReactNode> = {
        '总览': <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
        '计划与研发': <><rect x="5" y="3" width="14" height="18" rx="2"/><path d="m8 8 1 1 2-2m-3 6 1 1 2-2m2-4h3m-3 5h3m-8 5h8"/></>,
        '知识': <><path d="M12 6c-3-3-6-3-10-2v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-4-1-7-1-10 2v15"/></>,
        '工程': <><path d="M3 7h6l2-3h10v16H3z"/><path d="m9 11-3 3 3 3m6-6 3 3-3 3"/></>,
        '验证': <><path d="M9 3h6M10 3v7l-6 9c-.6 1 .4 2 1.5 2h13c1.1 0 2.1-1 1.5-2l-6-9V3M7 15h10"/></>,
        '交付': <><path d="m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/></>,
    };
    return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[section]}</svg>;
}

function ProjectForm({ close, add, error, busy }: { close: () => void; add: (name: string, description: string, repo: string, ref: string, index: string) => void; error: string; busy: boolean }) {
    const [name, setName] = useState(''), [description, setDescription] = useState(''), [repo, setRepo] = useState(''), [ref, setRef] = useState('main'), [index, setIndex] = useState('docs/INDEX.md');
    return <div className="overlay"><form className="modal" onSubmit={e => { e.preventDefault(); add(name, description, repo, repo ? ref : '', repo ? index : ''); }}><h2>新建项目</h2>{error && <div className="inline-error">{error}</div>}
        <label>项目名称<input autoFocus required maxLength={120} value={name} onChange={e => setName(e.target.value)}/></label><label>简介及总体目标<textarea rows={4} value={description} onChange={e => setDescription(e.target.value)}/></label>
        <details><summary>关联远端仓库（可选）</summary><label>GitHub owner/repo<input value={repo} onChange={e => setRepo(e.target.value)}/></label>{repo && <><label>管理资料所在分支<input required value={ref} onChange={e => setRef(e.target.value)}/></label><label>知识索引相对路径<input required value={index} onChange={e => setIndex(e.target.value)}/></label></>}</details>
        <div className="actions"><button type="button" disabled={busy} onClick={close}>取消</button><button className="primary" disabled={busy}>创建项目</button></div></form></div>;
}

function WorkspaceView({ project, data, changed, updateProjects, onError, visible }: { project: Project; data: Workspace; changed: (w: Workspace) => void; updateProjects: (p: Project[]) => void; onError: (s: string) => void; visible: boolean }) {
    const pid = project.id, key = 'project.' + pid + '.';
    const initialSection = navigation.find(x => x === preference(key + 'section')) || '总览';
    const [section, setSection] = useState<Section>(initialSection), [plan, setPlan] = useState<Kind>('work');
    const [tabs, setTabs] = useState<string[]>(() => preference(key + 'tabs').split(',').filter(Boolean)), [active, setActive] = useState(() => preference(key + 'active'));
    const [history, setHistory] = useState<{ section: Section; id: string }[]>([{ section: initialSection, id: preference(key + 'active') }]), [cursor, setCursor] = useState(0);
    const [collapsed, setCollapsed] = useState(false), [editor, setEditor] = useState<ItemInput | null>(null), [editorError, setEditorError] = useState(''), [busy, setBusy] = useState(false);
    const [setting, setSetting] = useState(false), [description, setDescription] = useState(data.description), [archived, setArchived] = useState(data.archived);
    const [snapshot, setSnapshot] = useState<RemoteSnapshot | null>(null), [syncing, setSyncing] = useState(false);
    const syncGuard = useRef(false);
    const [search, setSearch] = useState(false), [query, setQuery] = useState('');
    const item = data.items.find(x => x.id === active), kind = section === '知识' ? 'knowledge' : section === '验证' ? 'validation' : section === '交付' ? 'delivery' : plan;
    useEffect(() => { remember(key + 'section', section); remember(key + 'tabs', tabs.join(',')); remember(key + 'active', active); }, [key, section, tabs, active]);
    useEffect(() => {
        let live = true;
        if (project.repo) void (async () => {
            try {
                const cached = await api.snapshot(pid, false);
                if (!live) return;
                setSnapshot(cached);
                // 从旧版本保留的真实快照首次导入，不要求用户再次关联项目。
                if (cached && (!data.items.some(x => x.sourceKey) || cached.projectView)) { const w = await api.importWorkspace(pid); if (live) changed(w); }
                if (!cached) await sync();
            } catch (e) { if (live) onError(String(e)); }
        })();
        return () => { live = false; };
    }, [pid, project.repo]);
    useEffect(() => { if (!visible) return; const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [visible]);
    function navigate(s: Section, id = '') { setSection(s); setActive(id); const next = [...history.slice(0, cursor + 1), { section: s, id }].slice(-100); setHistory(next); setCursor(next.length - 1); }
    function back(delta: number) { const i = cursor + delta; if (i < 0 || i >= history.length) return; setCursor(i); setSection(history[i].section); setActive(history[i].id); }
    function open(x: Item) { setTabs(v => v.includes(x.id) ? v : [...v, x.id]); if (planKinds.includes(x.kind)) setPlan(x.kind); navigate(sectionFor(x.kind), x.id); setSearch(false); }
    function create(k: Kind, linked?: string) { setEditorError(''); setEditor({ ...newItem(k), links: linked ? [linked] : [] }); }
    async function run(f: () => Promise<void>) { setBusy(true); try { await f(); } catch (e) { onError(String(e)); } finally { setBusy(false); } }
    async function save(input: ItemInput) { setBusy(true); setEditorError(''); try { const w = await api.saveItem(pid, input); changed(w); const x = input.id ? w.items.find(v => v.id === input.id) : w.items.at(-1); setEditor(null); if (x) open(x); } catch(e) { setEditorError(String(e)); } finally { setBusy(false); } }
    async function sync() { if (syncGuard.current || !project.repo) return; syncGuard.current = true; setSyncing(true); try { const s = await api.snapshot(pid, true); setSnapshot(s); const w = await api.importWorkspace(pid); changed(w); } catch(e) { onError('同步失败，保留本地资料：' + String(e)); } finally { syncGuard.current = false; setSyncing(false); } }
    const result = query.trim() ? data.items.filter(x => (x.title + '\n' + x.body).toLocaleLowerCase().includes(query.toLocaleLowerCase())).slice(0, 100) : [];
    return <div className="workspace-shell" style={{ display: visible ? 'flex' : 'none' }}>
        <aside className={'main-nav ' + (collapsed ? 'collapsed' : '')}><div className="nav-title"><span>项目工作空间</span><button title="折叠导航" onClick={() => setCollapsed(!collapsed)}>{collapsed ? '»' : '«'}</button></div>{navigation.map(s => <button key={s} className={'nav-entry ' + (section === s ? 'active' : '')} title={s} onClick={() => navigate(s)}><Icon section={s}/><span>{s}</span></button>)}<div className="nav-recent"><div className="section-title">最近打开</div>{tabs.slice(-6).map(id => data.items.find(x => x.id === id)).filter((x): x is Item => !!x).map(x => <button key={x.id} title={x.title} onClick={() => open(x)}>{x.title}</button>)}</div><div className="grow"/><button className="nav-entry" onClick={() => { setDescription(data.description); setArchived(data.archived); setSetting(true); }}><span className="settings-icon">⚙</span><span>项目设置</span></button></aside>
        <main className="workspace-main"><div className="contextbar"><button title="返回" disabled={cursor <= 0} onClick={() => back(-1)}>‹</button><button title="前进" disabled={cursor >= history.length - 1} onClick={() => back(1)}>›</button><span className="breadcrumb">{project.name} / {section}{item && ' / ' + item.title}</span><span className="grow"/><button onClick={() => setSearch(true)}>搜索 Ctrl+K</button>{project.repo && <button disabled={syncing} onClick={() => void sync()} title={snapshot ? new Date(snapshot.at).toLocaleString('zh-CN') : '未同步'}>{syncing ? '正在同步…' : '↻ 同步资料'}</button>}</div>
        {tabs.length > 0 && <div className="tabbar">{tabs.map(id => data.items.find(x => x.id === id)).filter((x): x is Item => !!x).map(x => <div className={'reader-tab ' + (x.id === active ? 'active' : '')} key={x.id}><button title={x.title} onClick={() => open(x)}>{x.title}</button><button title="关闭标签" onClick={() => { setTabs(v => v.filter(id => id !== x.id)); if (x.id === active) setActive(''); }}>×</button></div>)}</div>}
        {section === '计划与研发' && !item && <div className="subnav">{planKinds.map(k => <button className={plan === k ? 'active' : ''} key={k} onClick={() => setPlan(k)}>{labels[k]}</button>)}</div>}
        <div className="content-body" style={{ display: section === '工程' ? 'none' : 'flex' }}>
            {item ? <ItemDetail item={item} data={data} open={open} edit={() => { setEditorError(''); setEditor({ ...item }); }} remove={() => { if (window.confirm('删除这条本地记录？原始工程文件不会受到影响。')) void run(async () => { changed(await api.deleteItem(pid, item.id)); setTabs(v => v.filter(id => id !== item.id)); setActive(''); }); }} createLinked={k => create(k, item.id)} close={() => setActive('')} onError={onError}/> : section === '总览' ? <ProjectUnderstanding project={project} data={data} snapshot={snapshot} open={open} settings={() => { setDescription(data.description); setArchived(data.archived); setSetting(true); }} sync={() => void sync()} importView={() => void run(async () => { changed(await api.importProjectView(pid)); })} browseRecords={() => { setPlan('work'); navigate('计划与研发'); }} browseKnowledge={() => navigate('知识')} createRecord={create} onError={onError}/> : <ItemList kind={kind} data={data} open={open} create={create} importText={() => void run(async () => { changed(await api.importLocalText(pid)); })}/>}
        </div>
        <div className="content-body" style={{ display: section === '工程' ? 'flex' : 'none' }}><EngineeringView project={project} changed={updateProjects} onError={onError}/></div>
        </main>
        {editor && <RecordEditor key={editor.id || editor.kind} initial={editor} data={data} error={editorError} busy={busy} save={input => void save(input)} close={() => setEditor(null)}/>}
        {setting && <div className="overlay"><form className="modal" onSubmit={e => { e.preventDefault(); void run(async () => { changed(await api.updateWorkspace(pid, description, archived)); setSetting(false); }); }}><h2>项目设置</h2><strong>{project.name}</strong><label>项目简介和总体目标<textarea rows={6} value={description} onChange={e => setDescription(e.target.value)}/></label><label className="check-row"><input type="checkbox" checked={archived} onChange={e => setArchived(e.target.checked)}/>归档该项目（保留全部数据）</label><p className="muted">{project.repo ? '远端来源：' + project.repo + ' / ' + project.managementRef : '纯本地项目'}</p><div className="actions"><button type="button" onClick={() => setSetting(false)}>取消</button><button className="primary" disabled={busy}>保存设置</button></div></form></div>}
        {search && <div className="overlay"><div className="modal search-dialog"><div className="section-heading"><h2>项目搜索</h2><button onClick={() => setSearch(false)}>×</button></div><input autoFocus placeholder="输入任务、设计、决策或文档中的词语" value={query} onChange={e => setQuery(e.target.value)}/><div className="search-results">{result.map(x => <button key={x.id} onClick={() => open(x)}><strong>{x.title}</strong><small>{labels[x.kind]}　{(x.body || '').slice(0, 100)}</small></button>)}{query && !result.length && <p className="muted">没有匹配的本地记录</p>}</div></div></div>}
    </div>;
}
function App() {
    const [projects, setProjects] = useState<Project[]>([]), [workspaces, setWorkspaces] = useState<Record<string, Workspace>>({}), [pid, setPid] = useState(''), [visited, setVisited] = useState<string[]>([]);
    const [ready, setReady] = useState(false), [notice, setNotice] = useState(''), [form, setForm] = useState(false), [formError, setFormError] = useState(''), [busy, setBusy] = useState(false);
    const [query, setQuery] = useState(''), [showArchived, setShowArchived] = useState(false);
    function enter(id: string) { setPid(id); setVisited(v => v.includes(id) ? v : [...v, id]); remember('last.project', id); }
    function update(w: Workspace) { setWorkspaces(v => ({ ...v, [w.projectId]: w })); }
    useEffect(() => { void (async () => { try { const ps = await api.projects(); const ws: Record<string, Workspace> = {}; for (const p of ps) { ws[p.id] = await api.workspace(p.id); } setProjects(ps); setWorkspaces(ws); const last = preference('last.project'); if (last && ps.some(p => p.id === last && !ws[p.id].archived)) enter(last); else if (ps.length === 1 && !ws[ps[0].id].archived) enter(ps[0].id); } catch(e) { setNotice(String(e)); } finally { setReady(true); } })(); }, []);
    async function add(name: string, description: string, repo: string, ref: string, index: string) { setBusy(true); setFormError(''); try { const ps = await api.addProject(name, repo.trim(), ref.trim(), index.trim()); const p = ps.at(-1)!; setProjects(ps); const w = await api.updateWorkspace(p.id, description, false); update(w); setForm(false); enter(p.id); } catch(e) { setFormError(String(e)); } finally { setBusy(false); } }
    const project = projects.find(p => p.id === pid);
    return <div className="app"><header className="app-header"><div className="brand"><div className="mark">P</div><span>Project-AI-Sys</span><small>研发工作台</small></div><button className="home-button" onClick={() => { setPid(''); remember('last.project', ''); }}>所有项目</button>{project && <select aria-label="切换项目" value={pid} onChange={e => enter(e.target.value)}>{projects.filter(p => !workspaces[p.id]?.archived || p.id === pid).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}<span className="grow"/><button onClick={() => { setFormError(''); setForm(true); }}>＋ 新建项目</button></header>
    {notice && <div role="alert" className="notice">{notice}<button title="关闭提示" onClick={() => setNotice('')}>×</button></div>}
    {!pid && <div className="project-center"><div className="page-heading"><div><div className="eyebrow">个人工作空间</div><h1>我的项目</h1><p className="muted">管理实际研发项目和知识、工程、验证成果。</p></div><button className="primary" onClick={() => { setFormError(''); setForm(true); }}>＋ 新建项目</button></div><div className="list-filter"><button className={!showArchived ? 'chosen' : ''} onClick={() => setShowArchived(false)}>进行中</button><button className={showArchived ? 'chosen' : ''} onClick={() => setShowArchived(true)}>已归档</button><span className="grow"/><input placeholder="搜索项目" value={query} onChange={e => setQuery(e.target.value)}/></div><div className="project-list">{projects.filter(p => !!workspaces[p.id]?.archived === showArchived && (p.name + ' ' + (workspaces[p.id]?.description || '')).toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(p => { const w = workspaces[p.id]; return <button className="project-row" key={p.id} onClick={() => enter(p.id)}><div className="project-symbol">{p.name.slice(0, 1).toUpperCase()}</div><div><strong>{p.name}</strong><p>{w?.projectView?.value.goal || w?.description || (p.repo ? p.repo : '本地研发项目')}</p></div><span className="muted">{w?.projectView ? '已有项目认识' : w?.items.find(x => x.kind === 'milestone' && x.status === '进行中')?.title || '未整理项目认识'}</span><span>进入 ›</span></button>; })}</div>{ready && !projects.length && <div className="empty-block">创建你的第一个研发项目。</div>}{!ready && <p>正在读取本地项目…</p>}</div>}
    {visited.map(id => { const p = projects.find(x => x.id === id); return p ? <WorkspaceView key={id} project={p} data={workspaces[id] || emptyWorkspace(id)} changed={update} updateProjects={setProjects} onError={setNotice} visible={id === pid}/> : null; })}
    <footer><span>{project?.name || '项目中心'}</span><span className="grow"/><span>本地工作区 · 人工正式版本</span><span>Desktop 0.4 候选</span></footer>
    {form && <ProjectForm error={formError} busy={busy} close={() => setForm(false)} add={(...args) => void add(...args)}/>}
    </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
