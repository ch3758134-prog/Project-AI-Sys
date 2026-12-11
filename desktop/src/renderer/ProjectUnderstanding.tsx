import { useEffect, useRef, useState } from 'react';
import { compareBasis, flattenTopics } from '../shared/project-view.ts';
import type { ViewSource, ViewAction } from '../shared/project-view.ts';
import type { Item, Kind, Workspace } from '../shared/workspace.ts';
import type { Project, RemoteSnapshot, Source } from '../shared/types.ts';
import { Reader } from './Reader';

type Props = {
    project: Project; data: Workspace; snapshot: RemoteSnapshot | null;
    open: (item: Item) => void; settings: () => void; sync: () => void;
    importView: () => void; browseRecords: () => void;
    browseKnowledge: () => void; createRecord: (kind: Kind) => void;
    onError: (s: string) => void;
};
const sections = ['项目全貌', '主题', '推进事项', '资料与依据', '成果与变化'] as const;
type ViewSection = typeof sections[number];

/** 只读取同一仓库、固定版本的文本；其他原件仍通过外部应用打开。 */
function pinnedDocument(url: string, repo: string): { sha: string; path: string } | null {
    try {
        const u = new URL(url);
        if (u.origin !== 'https://github.com' || u.username || u.password) return null;
        const parts = u.pathname.slice(1).split('/').map(decodeURIComponent);
        if (parts.slice(0, 2).join('/').toLowerCase() !== repo.toLowerCase() || parts[2] !== 'blob' || !/^[a-f0-9]{40}$/.test(parts[3] || '')) return null;
        const file = parts.slice(4).join('/');
        if (!/\.(md|markdown|txt)$/i.test(file) || parts.slice(4).some(p => !p || p === '.' || p === '..' || p.includes('/') || p.includes('\\'))) return null;
        return { sha: parts[3], path: file };
    } catch { return null; }
}

export function ProjectUnderstanding({ project, data, snapshot, open, settings, sync, importView, browseRecords, browseKnowledge, createRecord, onError }: Props) {
    const view = data.projectView?.value;
    const prefix = 'understanding.' + project.id + '.';
    function pref(key: string): string { try { return localStorage.getItem(prefix + key) || ''; } catch { return ''; } }
    function keep(key: string, value: string) { try { localStorage.setItem(prefix + key, value); } catch { /* 阅读缓存不是权威数据。 */ } }
    const [section, setSection] = useState<ViewSection>(() => sections.find(s => s === pref('section')) || '项目全貌');
    const [selected, setSelected] = useState(() => pref('topic'));
    const [actionFilter, setActionFilter] = useState<'all' | 'owner'>(() => pref('actionFilter') === 'owner' ? 'owner' : 'all');
    const [query, setQuery] = useState('');
    const [source, setSource] = useState<ViewSource | null>(null);
    const [document, setDocument] = useState<Source | null>(null);
    const [sourceError, setSourceError] = useState('');
    const [retry, setRetry] = useState(0);
    const pane = useRef<HTMLDivElement>(null);
    const topic = view?.topics.find(x => x.id === selected);
    const flat = flattenTopics(view?.topics ?? []);
    useEffect(() => { keep('section', section); keep('topic', selected); keep('actionFilter', actionFilter); }, [project.id, section, selected, actionFilter]);
    useEffect(() => { if (view && selected && !topic) setSelected(''); }, [selected, topic, view]);
    useEffect(() => { if (pane.current) pane.current.scrollTop = 0; }, [section, selected]);
    useEffect(() => {
        let live = true;
        setDocument(null); setSourceError('');
        if (source?.url) {
            const pinned = pinnedDocument(source.url, project.repo);
            if (pinned) void window.pais.document(project.id, pinned.sha, pinned.path).then(d => { if (live) setDocument(d); }).catch(e => { if (live) setSourceError(String(e)); });
        }
        return () => { live = false; };
    }, [source, project.id, project.repo, retry]);

    const observed: Record<string, string> = {};
    if (snapshot?.managementSha) observed[project.managementRef] = snapshot.managementSha;
    for (const e of snapshot?.engines ?? []) if (e.sha) observed[e.branch] = e.sha;
    for (const r of snapshot?.receipts ?? []) {
        const entry = project.receipts.find(x => x.name === r.name);
        if (entry && r.head) observed[entry.branch] = r.head;
    }
    const freshness = view ? compareBasis(view, observed) : null;
    function go(next: ViewSection) {
        if (next === '主题' && !topic) setSelected(flat[0]?.topic.id || '');
        setSection(next); setQuery('');
    }
    function selectTopic(id: string) { setSelected(id); setSection('主题'); setQuery(''); }
    function openExternal(url: string) { void window.pais.openLink(url).catch(e => onError(String(e))); }
    function cached(s: ViewSource) {
        return data.items.find(x => s.itemId ? x.id === s.itemId : s.url && x.source === s.url);
    }
    function openSource(s: ViewSource) {
        const item = cached(s);
        if (item) { setSource(null); open(item); }
        else if (s.url && pinnedDocument(s.url, project.repo)) { setDocument(null); setSourceError(''); setSource(s); }
        else if (s.url) openExternal(s.url);
        else onError('该资料未在当前项目找到');
    }
    function refs(ids: string[]) {
        return <div className="evidence-links">{ids.map(id => {
            const s = view?.sources.find(x => x.id === id);
            return s && <button key={id} title={s.url || s.title} onClick={() => openSource(s)}>{s.title}</button>;
        })}</div>;
    }
    function action(a: ViewAction) {
        return <div className="desk-action" key={a.id}>
            <div className="desk-action-title"><strong>{a.title}</strong><span>{a.actor}</span></div>
            <small>{a.kind} · <button className="desk-link" onClick={() => selectTopic(a.topic)}>{view?.topics.find(t => t.id === a.topic)?.title}</button></small>
            <p>{a.reason}</p>{refs(a.evidence)}
        </div>;
    }
    const work = data.items.filter(x => x.kind === 'work' && !x.sourceKey && x.status !== '已完成');
    const owner = view?.actions.filter(a => a.actor === '负责人') ?? [];
    const needle = query.trim().toLocaleLowerCase();
    function matches(...parts: string[]) { return !needle || parts.join('\n').toLocaleLowerCase().includes(needle); }
    if (!view) return <div className="page understanding-page">
        <div className="page-heading"><div><div className="eyebrow">项目全貌</div><h1>{project.name}</h1><p className="description">{data.description || '尚未确定总体目标'}</p></div><button onClick={settings}>项目设置</button></div>
        <div className="desk-quick">
            <button onClick={() => createRecord('work')}>＋ 新建工作事项</button>
            <button onClick={() => createRecord('knowledge')}>＋ 新建资料或笔记</button>
            <button onClick={() => createRecord('decision')}>＋ 记录决定</button>
            <button onClick={browseKnowledge}>浏览已有资料</button>
        </div>
        <section className="understanding-intro"><h2>项目认识</h2><p>目前没有共享或本地认识归档。现有记录可直接管理和阅读，不需要先导入认识文件。</p><div className="actions"><button onClick={importView}>导入项目认识</button>{project.repo && <button onClick={sync}>获取共享认识</button>}<button onClick={browseRecords}>查看工作记录</button></div></section>
        <section className="understanding-section"><h2>已有记录</h2>{data.items.length ? <div className="plain-records">{data.items.slice().sort((a,b) => b.updated.localeCompare(a.updated)).slice(0, 12).map(x => <button key={x.id} onClick={() => open(x)}>{x.title}<small>{x.status}</small></button>)}</div> : <p className="muted">可先设置目标、记录资料或建立工作事项。</p>}</section>
    </div>;

    return <div className="project-desk">
        <header className="desk-header">
            <div className="desk-title"><h1>{project.name}</h1><div className="actions"><button onClick={importView}>导入认识</button><button onClick={settings}>项目设置</button></div></div>
            <div className="understanding-status"><span>整理于 {new Date(view.asOf).toLocaleString('zh-CN')}</span><span>{data.projectView?.origin === 'archive' ? '来源归档' : data.projectView?.origin === 'local' ? '本地认识' : '共享认识'}</span>{freshness?.changed.length ? <span className="view-warning">来源版本已变化，待复核</span> : freshness?.unknown.length ? <span>部分来源尚未核对</span> : view.basis.length ? <span>已观测来源版本一致</span> : null}</div>
            <nav className="desk-nav" aria-label="项目认识导航">{sections.map(s => <button key={s} className={section === s ? 'active' : ''} aria-current={section === s ? 'page' : undefined} onClick={() => go(s)}>{s}{s === '推进事项' && owner.length > 0 && <small>{owner.length}</small>}</button>)}</nav>
        </header>
        <div className="desk-scroll" ref={pane}>
            {section === '项目全貌' && <div className="desk-content">
                <section className="desk-block"><h2>总体目标</h2><p>{view.goal}</p></section>
                <section className="desk-block"><h2>当前整体认识</h2><p>{view.summary}</p></section>
                <div className="desk-overview-grid">
                    <section className="desk-block"><div className="section-heading"><h2>项目结构</h2><button className="desk-link" onClick={() => go('主题')}>全部主题 ›</button></div>{flat.filter(x => x.depth === 0).map(({topic:t}) => <button className="desk-topic-summary" key={t.id} onClick={() => selectTopic(t.id)}><strong>{t.title}</strong><small>{t.state}</small>{t.gap && <span>{t.gap}</span>}</button>)}{!flat.length && <p className="muted">暂无主题</p>}</section>
                    <section className="desk-block"><div className="section-heading"><h2>需要我参与</h2><button className="desk-link" onClick={() => { setActionFilter('owner'); go('推进事项'); }}>查看全部 ›</button></div>{owner.slice(0, 4).map(action)}{!owner.length && <p className="muted">当前认识未提出负责人行动。</p>}<div className="desk-quick"><button onClick={() => createRecord('work')}>＋ 本地工作</button><button onClick={() => createRecord('decision')}>＋ 记录决定</button></div></section>
                </div>
                <section className="desk-block"><div className="section-heading"><h2>重要成果与变化</h2><button className="desk-link" onClick={() => go('成果与变化')}>查看全部 ›</button></div>{view.changes.slice(0, 3).map((c,i) => <div className="desk-action" key={i}><strong>{c.title}</strong><p>{c.detail}</p></div>)}{!view.changes.length && <p className="muted">本次认识未记录变化。</p>}</section>
            </div>}
            {section === '主题' && <div className="desk-topics">
                <aside className="desk-topic-nav"><div className="desk-search"><input aria-label="查找主题" placeholder="查找主题…" value={query} onChange={e => setQuery(e.target.value)}/></div>{flat.filter(({topic:t}) => matches(t.title,t.goal,t.state,t.understanding,t.gap)).map(({topic:t,depth}) => <button key={t.id} className={'topic-row ' + (t.id === selected ? 'selected' : '')} style={{paddingLeft:12 + Math.min(depth,6)*14}} onClick={() => setSelected(t.id)}><strong>{t.title}</strong><span>{t.state}</span></button>)}{!flat.some(({topic:t}) => matches(t.title,t.goal,t.state,t.understanding,t.gap)) && <p className="muted desk-pad">没有匹配的主题</p>}</aside>
                <article key={selected} className="desk-topic-detail">{topic ? <>
                    <h2>{topic.title}</h2><div className="desk-topic-state">{topic.state}</div>
                    <section className="desk-block"><h3>目标</h3><p>{topic.goal}</p></section>
                    <section className="desk-block"><h3>当前认识与成果</h3><p>{topic.understanding}</p></section>
                    {topic.gap && <section className="desk-block"><h3>现有问题与差距</h3><p>{topic.gap}</p></section>}
                    {view.actions.some(a => a.topic === topic.id) && <section className="desk-block"><h3>推进事项</h3>{view.actions.filter(a => a.topic === topic.id).map(action)}</section>}
                    <section className="desk-block"><h3>相关依据</h3>{refs(topic.evidence)}</section>
                    {topic.related.length > 0 && <section className="desk-block"><h3>相关主题</h3><div className="evidence-links">{topic.related.map(id => <button key={id} onClick={() => selectTopic(id)}>{view.topics.find(t => t.id === id)?.title} ›</button>)}</div></section>}
                </> : <p className="muted">请选择左侧主题。</p>}</article>
            </div>}
            {section === '推进事项' && <div className="desk-content">
                <div className="section-heading"><h2>当前推进方向</h2><button onClick={browseRecords}>全部工作记录 ›</button></div>
                <div className="list-filter"><button className={actionFilter === 'all' ? 'chosen' : ''} onClick={() => setActionFilter('all')}>全部</button><button className={actionFilter === 'owner' ? 'chosen' : ''} onClick={() => setActionFilter('owner')}>需要我参与</button><input placeholder="搜索推进事项" aria-label="搜索推进事项" value={query} onChange={e => setQuery(e.target.value)}/></div>
                {view.actions.filter(a => (actionFilter === 'all' || a.actor === '负责人') && matches(a.title,a.reason,a.kind)).map(action)}
                {!view.actions.some(a => (actionFilter === 'all' || a.actor === '负责人') && matches(a.title,a.reason,a.kind)) && <p className="muted">暂无匹配的推进事项。</p>}
                <section className="desk-block"><div className="section-heading"><h2>本地补充工作</h2><button onClick={() => createRecord('work')}>＋ 新建</button></div><div className="plain-records">{work.map(x => <button key={x.id} onClick={() => open(x)}>{x.title}<small>{x.status}</small></button>)}</div>{!work.length && <p className="muted">暂无本地补充工作。</p>}</section>
            </div>}
            {section === '资料与依据' && <div className="desk-content">
                <div className="section-heading"><h2>项目依据</h2><button onClick={browseKnowledge}>完整知识库 ›</button></div>
                <div className="list-filter"><input aria-label="搜索资料" placeholder="搜索资料名称或来源" value={query} onChange={e => setQuery(e.target.value)}/><span className="grow"/><button onClick={() => createRecord('knowledge')}>＋ 本地资料</button></div>
                {view.sources.filter(s => matches(s.title,s.url || '')).map(s => <div className="desk-source" key={s.id}><div><strong>{s.title}</strong><small>{cached(s) ? '本地可读' : s.url && pinnedDocument(s.url,project.repo) ? '固定版本 · 按需读取' : '原始资料'}</small><small className="desk-source-url">{s.url || '本地记录'}</small></div><button onClick={() => openSource(s)}>阅读</button>{s.url && <button onClick={() => openExternal(s.url!)}>原件 ↗</button>}</div>)}
                {!view.sources.some(s => matches(s.title,s.url || '')) && <p className="muted">没有匹配的资料。</p>}
                <section className="desk-block"><h3>认识依据版本</h3>{view.basis.map(b => <div className="desk-basis" key={b.ref}><strong>{b.ref}</strong><code>{b.sha}</code><span>{freshness?.changed.includes(b.ref) ? '已变化' : freshness?.unknown.includes(b.ref) ? '未核对' : '观测一致'}</span></div>)}</section>
                {snapshot?.errors.length ? <details className="view-basis"><summary>部分来源获取异常（{snapshot.errors.length}）</summary>{snapshot.errors.map((e,i) => <p key={i}>{e}</p>)}</details> : null}
            </div>}
            {section === '成果与变化' && <div className="desk-content"><h2>重要成果与认识变化</h2>{view.changes.map((c,i) => <div className="desk-action" key={i}><strong>{c.title}</strong><p>{c.detail}</p>{refs(c.evidence)}</div>)}{!view.changes.length && <p className="muted">本次认识未记录变化。</p>}</div>}
        </div>
        {source && <div className="overlay"><section className="desk-document-modal" role="dialog" aria-modal="true" aria-label={source.title}>
            <div className="detail-heading"><div><h1>{source.title}</h1><small className="muted">{source.url}</small></div><div className="actions">{source.url && <button onClick={() => openExternal(source.url!)}>原件 ↗</button>}<button onClick={() => setSource(null)}>关闭</button></div></div>
            {document ? <Reader text={document.text} identity={project.id + ':' + source.url} source={source.url} onError={onError}/> : <div className="desk-pad">{sourceError ? <><p>未能读取固定版本文档：{sourceError}</p><button onClick={() => { setSourceError(''); setRetry(n => n+1); }}>重试</button></> : <p>正在读取固定版本资料…</p>}</div>}
        </section></div>}
    </div>;
}
