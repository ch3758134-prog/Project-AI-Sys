import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { compareBasis, flattenTopics } from '../shared/project-view.ts';
import type { ViewSource } from '../shared/project-view.ts';
import type { Item, Workspace } from '../shared/workspace.ts';
import type { Project, RemoteSnapshot } from '../shared/types.ts';

type Props = {
    project: Project; data: Workspace; snapshot: RemoteSnapshot | null;
    open: (item: Item) => void; settings: () => void; sync: () => void;
    importView: () => void; browseRecords: () => void; onError: (s: string) => void;
};
/** 认识与原始记录分开；主题、行动、证据之间可连续导航。 */
export function ProjectUnderstanding({ project, data, snapshot, open, settings, sync, importView, browseRecords, onError }: Props) {
    const view = data.projectView?.value;
    const prefix = 'understanding.' + project.id + '.';
    const pane = useRef<HTMLDivElement>(null);
    function pref(key: string): string { try { return localStorage.getItem(prefix + key) || ''; } catch { return ''; } }
    function keep(key: string, value: string) { try { localStorage.setItem(prefix + key, value); } catch { /* 阅读位置不影响真实资料。 */ } }
    const [selected, setSelected] = useState(() => pref('topic')), [actionFilter, setActionFilter] = useState<'all' | 'owner'>('all');
    useLayoutEffect(() => { if (pane.current) pane.current.scrollTop = Number(pref('scroll')) || 0; }, [project.id]);
    useEffect(() => { keep('topic', selected); }, [project.id, selected]);
    const topic = view?.topics.find(x => x.id === selected);
    useEffect(() => { if (view && selected && !topic) setSelected(''); }, [selected, topic, view]);
    const observed: Record<string, string> = {};
    if (snapshot?.managementSha) observed[project.managementRef] = snapshot.managementSha;
    for (const e of snapshot?.engines ?? []) if (e.sha) observed[e.branch] = e.sha;
    for (const r of snapshot?.receipts ?? []) {
        const source = project.receipts.find(x => x.name === r.name);
        if (source && r.head) observed[source.branch] = r.head;
    }
    const freshness = view ? compareBasis(view, observed) : null;
    function openSource(source: ViewSource) {
        const item = data.items.find(x => source.itemId ? x.id === source.itemId : source.url && x.source === source.url);
        if (item) open(item);
        else if (source.url) void window.pais.openLink(source.url).catch(e => onError(String(e)));
        else onError('该资料未在当前工作空间找到');
    }
    function refs(ids: string[]) {
        return <div className="evidence-links">{ids.map(id => { const s = view?.sources.find(x => x.id === id); return s && <button key={id} title={s.url || s.title} onClick={() => openSource(s)}>{s.title}<span aria-hidden="true"> ↗</span></button>; })}</div>;
    }
    const work = data.items.filter(x => x.kind === 'work' && !x.sourceKey && x.status !== '已完成');
    if (!view) return <div className="page understanding-page" ref={pane} onScroll={e => keep('scroll', String(e.currentTarget.scrollTop))}>
        <div className="page-heading"><div><div className="eyebrow">项目全貌</div><h1>{project.name}</h1><p className="description">{data.description || '尚未确定总体目标'}</p></div><button onClick={settings}>项目设置</button></div>
        <section className="understanding-intro"><h2>尚未形成项目认识</h2><p>现有资料仍然保留。项目认识应由研发负责人根据目标、实际成果、证据和待解决问题整理，而不是根据文件数或任务状态自动生成。</p><div className="actions"><button className="primary" onClick={importView}>导入项目认识</button>{project.repo && <button onClick={sync}>获取共享项目认识</button>}<button onClick={browseRecords}>查看现有工作记录</button></div></section>
        <section className="understanding-section"><h2>已有本地记录</h2>{data.items.length ? <div className="plain-records">{data.items.slice(0, 16).map(x => <button key={x.id} onClick={() => open(x)}>{x.title}<small>{x.status}</small></button>)}</div> : <p className="muted">当前没有记录。可以先在项目设置填写目标，在计划与研发、知识中添加实际资料。</p>}</section>
    </div>;
    return <div className="page understanding-page" ref={pane} onScroll={e => keep('scroll', String(e.currentTarget.scrollTop))}>
        <div className="page-heading"><div><div className="eyebrow">项目全貌</div><h1>{project.name}</h1><p className="description">{view.goal}</p></div><div className="actions"><button onClick={importView}>导入认识</button><button onClick={settings}>项目设置</button></div></div>
        <div className="understanding-status"><span>认识整理于 {new Date(view.asOf).toLocaleString('zh-CN')}</span><span>{data.projectView?.origin === 'archive' ? '已归档的来源快照' : data.projectView?.origin === 'local' ? '本地导入' : '共享项目认识'}</span>{freshness?.changed.length ? <span className="view-warning">来源版本变化：{freshness.changed.join('、')}，需重新审查认识</span> : freshness?.unknown.length ? <span>部分来源尚未联网核对</span> : view.basis.length ? <span>已观测来源版本一致</span> : <span>本地资料认识</span>}</div>
        <section className="understanding-intro"><h2>当前整体认识</h2><p>{view.summary}</p><details className="view-basis"><summary>查看认识依据与版本</summary>{view.basis.map(b => <div key={b.ref}>{b.ref} <code>{b.sha}</code></div>)}{refs(view.sources.map(s => s.id))}</details></section>
        <section className="understanding-section"><div className="section-heading"><h2>项目结构与实际进展</h2><button className="text-button" onClick={browseRecords}>原始工作记录 ›</button></div>
        <div className="topic-workspace"><div className="topic-list"><button className={'topic-row ' + (!selected ? 'selected' : '')} onClick={() => setSelected('')}><strong>项目全局</strong><span>当前推进方向</span></button>{flattenTopics(view.topics).map(({topic:t,depth}) => <button className={'topic-row ' + (selected === t.id ? 'selected' : '')} key={t.id} style={{paddingLeft:12 + Math.min(depth,6)*14}} onClick={() => setSelected(t.id)}><strong>{t.title}</strong><span>{t.state}</span></button>)}</div>
        <div className="topic-content">{topic ? <><h3>{topic.title}</h3><p className="topic-goal">{topic.goal}</p><h4>当前认识与成果</h4><p>{topic.understanding}</p>{topic.gap && <><h4>现有差距与问题</h4><p>{topic.gap}</p></>}<h4>相关依据</h4>{refs(topic.evidence)}{topic.related.length > 0 && <><h4>相关主题</h4><div className="evidence-links">{topic.related.map(id => <button key={id} onClick={() => setSelected(id)}>{view.topics.find(x => x.id === id)?.title} ›</button>)}</div></>}{view.actions.some(a => a.topic === topic.id) && <><h4>下一步</h4>{view.actions.filter(a => a.topic === topic.id).map(a => <div key={a.id} className="topic-next"><strong>{a.title}</strong><p>{a.reason}</p>{refs(a.evidence)}</div>)}</>}</> : <><div className="section-heading"><h3>当前推进方向</h3><div className="actions"><button className={actionFilter === 'all' ? 'primary' : ''} onClick={() => setActionFilter('all')}>全部</button><button className={actionFilter === 'owner' ? 'primary' : ''} onClick={() => setActionFilter('owner')}>需要我参与</button></div></div>
        {view.actions.filter(x => actionFilter === 'all' || x.actor === '负责人').map(a => <div className="progress-action" key={a.id}><div><button className="action-title" onClick={() => setSelected(a.topic)}>{a.title} ›</button><small>{view.topics.find(x => x.id === a.topic)?.title} · {a.kind} · {a.actor}</small><p>{a.reason}</p>{refs(a.evidence)}</div></div>)}{!view.actions.some(x => actionFilter === 'all' || x.actor === '负责人') && <p className="muted">当前认识未列出此类行动，不代表全部工作已完成。</p>}{!view.topics.length && <p className="muted">认识尚未分解为主题。</p>}</>}</div></div></section>
        {work.length > 0 && <section className="understanding-section"><h2>本地补充工作</h2><div className="plain-records">{work.map(x => <button key={x.id} onClick={() => open(x)}>{x.title}<small>{x.status}</small></button>)}</div></section>}
        <section className="understanding-section"><h2>重要成果与认识变化</h2>{view.changes.map((c,i) => <div key={i} className="progress-action"><div><strong>{c.title}</strong><p>{c.detail}</p>{refs(c.evidence)}</div></div>)}{!view.changes.length && <p className="muted">本次认识未记录变化。</p>}</section>
        {snapshot?.errors.length ? <details className="view-basis"><summary>部分来源获取异常（{snapshot.errors.length}）</summary>{snapshot.errors.map((e,i) => <p key={i}>{e}</p>)}</details> : null}
    </div>;
}
