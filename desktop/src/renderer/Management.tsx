import { useEffect, useState } from 'react';
import { kinds, labels, newItem, statuses } from '../shared/workspace.ts';
import type { Item, ItemInput, Kind, Workspace } from '../shared/workspace.ts';
import type { Project, RemoteSnapshot } from '../shared/types.ts';
import { Reader } from './Reader';

export function Overview({ project, data, snapshot, open, create, settings, sync }: {
    project: Project; data: Workspace; snapshot: RemoteSnapshot | null; open: (item: Item) => void; create: (kind: Kind) => void; settings: () => void; sync: () => void;
}) {
    const stages = data.items.filter(x => x.kind === 'milestone');
    const active = stages.find(x => x.status === '进行中');
    const work = data.items.filter(x => x.kind === 'work' && x.status !== '已完成');
    const attention = data.items.filter(x => x.kind === 'decision' && x.status === '待决定' || x.kind === 'work' && ['待审查', '待验证'].includes(x.status) || x.kind === 'validation' && x.status === '失败');
    const latest = data.items.filter(x => x.kind === 'knowledge').slice().sort((a,b) => b.updated.localeCompare(a.updated)).slice(0, 5);
    const next = work.filter(x => x.status !== '远端记录');
    return <div className="page overview">
        <div className="page-heading"><div><div className="eyebrow">项目总览</div><h1>{project.name}</h1><p className="description">{data.description || '尚未填写项目简介与总体目标'}</p></div><button onClick={settings}>项目设置</button></div>
        <section className="goal"><div className="section-heading"><h2>当前目标</h2><button className="text-button" onClick={() => create('milestone')}>＋ 新增阶段</button></div>{active ? <button className="goal-content" onClick={() => open(active)}><strong>{active.title}</strong><span>{active.body.slice(0, 180)}</span></button> : <p className="muted">尚未设定进行中的阶段。{stages.length ? '选择阶段以编辑其目标和状态。' : '添加研发阶段，明确本阶段交付目标。'}</p>}
        {stages.length > 0 && <div className="roadmap">{stages.map((x,i) => <button key={x.id} className={'roadmap-step ' + (x.status === '进行中' ? 'current' : '')} onClick={() => open(x)}><span className="stage-number">{String(i+1).padStart(2,'0')}</span><strong>{x.title}</strong><span className="muted">{x.status}</span></button>)}</div>}</section>
        <div className="overview-columns"><section><div className="section-heading"><h2>研发工作</h2><button className="text-button" onClick={() => create('work')}>＋ 新建事项</button></div>{work.length ? <div className="data-table"><div className="table-header"><span>工作事项</span><span>状态</span><span>下一步</span></div>{work.slice(0, 30).map(x => <button className="table-row" key={x.id} onClick={() => open(x)}><span><strong>{x.title}</strong><small>{data.items.find(a => a.id === x.areaId)?.title || (x.source ? 'GitHub 原始任务' : '未分类')}</small></span><span className="state-label">{x.status}</span><span>{x.next || '—'}</span></button>)}</div> : <div className="empty-block">没有工作事项。{project.repo && <button className="text-button" onClick={sync}>获取项目研发记录</button>}</div>}
            {work.length > 0 && !next.length && <p className="muted small">远端原始任务并不等于实际执行状态；可在本地建立有明确目标和关联的工作事项。</p>}
            {snapshot && <><div className="section-heading"><h2>实际工程</h2></div>{snapshot.engines.map(e => <div key={e.branch} className="asset-row"><div><strong>{e.name}</strong><small>{e.entry}</small></div><span className="mono">{e.sha?.slice(0, 10) || '未读取'}</span></div>)}{snapshot.errors.length > 0 && <details><summary>同步来源异常（{snapshot.errors.length}）</summary>{snapshot.errors.map((e,i) => <p key={i}>{e}</p>)}</details>}</>}
        </section><aside className="overview-side"><div className="section-heading"><h2>需要处理</h2></div>{attention.length ? attention.map(x => <button key={x.id} className="compact-item" onClick={() => open(x)}><span>{x.title}</span><small>{x.status}</small></button>) : <p className="muted">未记录待决定、待审查或失败事项。</p>}<div className="section-heading"><h2>项目知识</h2><button className="text-button" onClick={() => create('knowledge')}>＋</button></div>{latest.length ? latest.map(x => <button className="compact-item" key={x.id} onClick={() => open(x)}>{x.title}</button>) : <p className="muted">尚无项目文档。</p>}<div className="section-heading"><h2>项目工程</h2></div>{project.engines.map(e => <div className="compact-item" key={e.id}><strong>{e.name}</strong><small title={e.root}>{e.root}</small></div>)}{!project.engines.length && <p className="muted">尚未关联本地工程。</p>}</aside></div>
    </div>;
}

export function RecordEditor({ initial, data, save, close, error, busy }: { initial: ItemInput; data: Workspace; save: (input: ItemInput) => void; close: () => void; error: string; busy: boolean }) {
    const [value, setValue] = useState<ItemInput>(initial), [filter, setFilter] = useState('');
    function patch(p: Partial<ItemInput>) { setValue(v => ({ ...v, ...p })); }
    return <div className="overlay"><form className="modal record-editor" onSubmit={e => { e.preventDefault(); save(value); }}>
        <div className="section-heading"><h2>{value.id ? '编辑' : '新建'}{labels[value.kind]}</h2><button type="button" onClick={close} disabled={busy}>×</button></div>
        {error && <div className="inline-error" role="alert">{error}</div>}
        <label>标题<input autoFocus required maxLength={200} value={value.title} onChange={e => patch({ title: e.target.value })}/></label>
        <div className="form-grid"><label>状态<select value={value.status} onChange={e => patch({ status: e.target.value })}>{statuses[value.kind].filter(x => x !== '远端记录').map(x => <option key={x}>{x}</option>)}</select></label>
        {value.kind !== 'area' && <label>专业方向<select value={value.areaId} onChange={e => patch({ areaId: e.target.value })}><option value="">未指定</option>{data.items.filter(x => x.kind === 'area').map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label>}
        {!['milestone','area'].includes(value.kind) && <label>研发阶段<select value={value.milestoneId} onChange={e => patch({ milestoneId: e.target.value })}><option value="">未指定</option>{data.items.filter(x => x.kind === 'milestone').map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label>}
        {['validation','delivery'].includes(value.kind) && <label>实际版本 / 文件指纹<input value={value.version} onChange={e => patch({ version: e.target.value })} placeholder="与验证或交付的实际版本一致"/></label>}</div>
        <label>{value.kind === 'validation' ? '实际验证环境、方法及结果（Markdown）' : value.kind === 'milestone' ? '阶段目标、验收条件（Markdown）' : value.kind === 'decision' ? '问题、依据及决定（Markdown）' : '正文（Markdown）'}<textarea rows={9} value={value.body} onChange={e => patch({ body: e.target.value })}/></label>
        {value.kind !== 'knowledge' && <label>下一步或待解决问题<input value={value.next} onChange={e => patch({ next: e.target.value })}/></label>}
        <details className="link-editor"><summary>关联记录（{value.links.length}）</summary><input placeholder="查找可关联事项" value={filter} onChange={e => setFilter(e.target.value)}/><div>{data.items.filter(x => x.id !== value.id && (x.title.includes(filter) || value.links.includes(x.id))).map(x => <label key={x.id} className="check-row"><input type="checkbox" checked={value.links.includes(x.id)} onChange={e => patch({ links: e.target.checked ? [...value.links, x.id] : value.links.filter(id => id !== x.id) })}/>{labels[x.kind]} · {x.title}</label>)}</div></details>
        <div className="actions"><button type="button" disabled={busy} onClick={close}>取消</button><button className="primary" disabled={busy}>{busy ? '保存中…' : '保存'}</button></div>
    </form></div>;
}
export function ItemList({ kind, data, open, create, importText }: { kind: Kind; data: Workspace; open: (x: Item) => void; create: (k: Kind) => void; importText: () => void }) {
    const [query, setQuery] = useState(''), [state, setState] = useState(''), [area, setArea] = useState('');
    useEffect(() => { setState(''); setArea(''); }, [kind]);
    const rows = data.items.filter(x => x.kind === kind && (!state || x.status === state) && (!area || x.areaId === area) && (x.title + '\n' + x.body).toLocaleLowerCase().includes(query.toLocaleLowerCase()));
    return <div className="page item-list"><div className="page-heading"><div><div className="eyebrow">{kind === 'knowledge' ? '知识库' : kind === 'validation' ? '实验与测试' : kind === 'delivery' ? '版本与交付' : '计划与研发'}</div><h1>{labels[kind]}</h1></div><div className="actions">{kind === 'knowledge' && <button onClick={importText}>导入文档</button>}<button className="primary" onClick={() => create(kind)}>＋ 新建{labels[kind]}</button></div></div>
        <div className="list-filter"><input placeholder="搜索标题和正文" value={query} onChange={e => setQuery(e.target.value)}/><select value={state} onChange={e => setState(e.target.value)}><option value="">全部状态</option>{statuses[kind].map(x => <option key={x}>{x}</option>)}</select>{kind !== 'area' && <select value={area} onChange={e => setArea(e.target.value)}><option value="">全部专业</option>{data.items.filter(x => x.kind === 'area').map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select>}<span className="grow"/><span className="muted">{rows.length} 项</span></div>
        <div className="data-table list-table"><div className="table-header"><span>名称</span><span>状态</span><span>{kind === 'validation' || kind === 'delivery' ? '对应版本' : '所属阶段 / 专业'}</span><span>更新时间</span></div>{rows.map(x => <button className="table-row" key={x.id} onClick={() => open(x)}><span><strong>{x.title}</strong><small>{x.sourceKey ? '来源记录' : x.next || '本地记录'}</small></span><span>{x.status}</span><span>{['validation','delivery'].includes(kind) ? x.version || '未指定' : [data.items.find(y => y.id === x.milestoneId)?.title, data.items.find(y => y.id === x.areaId)?.title].filter(Boolean).join(' / ') || '—'}</span><span className="muted">{new Date(x.updated).toLocaleDateString('zh-CN')}</span></button>)}</div>
        {!rows.length && <div className="empty-block">{query || state || area ? '没有匹配的记录' : '尚未创建记录'}</div>}
    </div>;
}
export function ItemDetail({ item, data, open, edit, remove, createLinked, close, onError }: { item: Item; data: Workspace; open: (x: Item) => void; edit: () => void; remove: () => void; createLinked: (kind: Kind) => void; close: () => void; onError: (s: string) => void }) {
    const linked = data.items.filter(x => item.links.includes(x.id) || x.links.includes(item.id) || x.areaId === item.id || x.milestoneId === item.id);
    return <div className="detail"><div className="detail-heading"><div><div className="eyebrow">{labels[item.kind]} · {item.sourceKey ? '远端原文' : '本地记录'}</div><h1>{item.title}</h1><div className="meta">{item.status}　·　{new Date(item.updated).toLocaleString('zh-CN')}{item.version && '　·　' + item.version.slice(0, 12)}</div></div><div className="actions">{item.attachment && <button onClick={() => void window.pais.openAttachment(data.projectId, item.id).catch(e => onError(String(e)))}>打开原件</button>}{item.source ? <button onClick={() => void window.pais.openLink(item.source!).catch(e => onError(String(e)))}>原始资料 ↗</button> : <><button onClick={edit}>编辑</button><button onClick={remove}>删除</button></>}<button onClick={close}>返回列表</button></div></div>
        {item.next && <div className="next-strip"><strong>下一步</strong>　{item.next}</div>}
        <Reader key={item.id} text={item.body} identity={data.projectId + ':' + item.id} source={item.source} onError={onError} onDocument={url => {
            const target = data.items.find(x => x.kind === 'knowledge' && x.source && x.source.split('#')[0] === url.split('#')[0]);
            if (!target) return false; open(target); return true;
        }}/>

        <div className="related-strip"><strong>关联记录</strong><div>{linked.map(x => <button key={x.id} onClick={() => open(x)}>{labels[x.kind]} · {x.title}</button>)}</div><div className="actions"><button onClick={() => createLinked('knowledge')}>＋ 笔记</button><button onClick={() => createLinked('work')}>＋ 跟进</button><button onClick={() => createLinked('validation')}>＋ 验证</button><button onClick={() => createLinked('delivery')}>＋ 交付</button></div></div>
    </div>;
}
export const kindsForSearch = kinds;
