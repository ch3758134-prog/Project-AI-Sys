import { useEffect, useState } from 'react';
import { kinds, labels, newItem, statuses } from '../shared/workspace.ts';
import type { Item, ItemInput, Kind, Workspace } from '../shared/workspace.ts';
import { localWorkActions } from '../shared/local-work.ts';
import type {Work} from '../shared/management.ts';
import { Reader } from './Reader';
import {ResearchSources} from './ResearchSources';
import {appendReferences} from '../shared/research-references.ts';
import type {Engineering} from '../shared/types.ts';
import {verificationObservationText} from '../shared/commit-review.ts';
import {useUnsavedClose} from './pane-preferences';

export function RecordEditor({ initial, data, save, close, error, busy,formalWorks,formalWork,chooseWork,reading=false,engines,dockWidth }: { initial: ItemInput; data: Workspace; save: (input: ItemInput) => void; close: () => void; error: string; busy: boolean;formalWorks?:Work[];formalWork?:string;chooseWork?:(id:string)=>void;reading?:boolean;engines?:Engineering[];dockWidth?:number }) {
    const [value,setValue]=useState<ItemInput>(initial),[filter,setFilter]=useState(''),[preview,setPreview]=useState(false);
    const [engineId,setEngineId]=useState(''),[observing,setObserving]=useState(false);
    const previous=data.items.find(i=>i.id===value.id);
    async function observeEngine(){const e=engines?.find(x=>x.id===engineId);if(!e||observing||busy)return;setObserving(true);let observation;try{const actual=await window.pais.gitState(data.projectId,e.id);observation=verificationObservationText({name:e.name,repo:e.repo,head:actual.head,dirty:actual.dirty,at:new Date().toISOString()});}catch(err){observation=verificationObservationText({name:e.name,repo:e.repo,error:String(err),at:new Date().toISOString()});}finally{setObserving(false);}setValue(v=>({...v,body:v.body+'\n\n'+observation}));}
    const choices=value.kind==='work'&&previous?[previous.status,...localWorkActions(previous)]:statuses[value.kind];
    function patch(p: Partial<ItemInput>) { setValue(v => ({ ...v, ...p })); }
    const dirty=JSON.stringify(value)!==JSON.stringify(initial)||!initial.id&&!!(initial.body.trim()||initial.references?.length);
    useUnsavedClose(dirty||busy||observing);
    function dismiss(){if(!busy&&!observing&&(!dirty||window.confirm('放弃尚未保存的修改？')))close();}
    return <div className={reading?'reading-note-dock':'overlay'} style={reading&&dockWidth?{flex:'0 0 '+dockWidth+'px',width:dockWidth,minWidth:0}:undefined}><form className={'modal record-editor record-workbench '+(reading?'reading-note-editor':'')} onSubmit={e=>{e.preventDefault();if(!observing)save(value);}} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(!busy)e.currentTarget.requestSubmit();}}}>
        <div className="editor-header"><div><h2>{value.id?'编辑':'新建'}{labels[value.kind]}</h2>{reading&&<small>保留当前阅读位置</small>}</div><button type="button" title="关闭" onClick={dismiss} disabled={busy||observing}>×</button></div>
        {error&&<div className="inline-error" role="alert">{error}</div>}
        <div className="record-workbench-body"><section className="record-writing">
        {!initial.id&&!initial.body.trim()&&!!initial.references?.length&&<label>保存到<select value={value.id||''} onChange={e=>{const id=e.target.value;if(id===value.id)return;if(dirty&&!window.confirm('切换目标笔记将替换尚未保存的编辑内容，继续？'))return;const target=data.items.find(i=>i.id===id);if(!target){setValue(initial);return;}try{setValue({...target,references:appendReferences(target.references||[],initial.references||[]),links:[...new Set([...target.links,...initial.links])].filter(x=>x!==target.id)});}catch(e){window.alert(String(e));}}}><option value="">新建摘录笔记</option>{data.items.filter(i=>i.kind==='knowledge'&&!i.attachment&&!i.sourceKey&&!initial.references?.some(r=>r.route==='item:'+i.id)).map(i=><option key={i.id} value={i.id}>{i.title}</option>)}</select></label>}
        <ResearchSources references={value.references}/>
        <label>标题<input autoFocus required maxLength={200} value={value.title} onChange={e=>patch({title:e.target.value})}/></label>
        <div className="editor-text-head"><strong>{value.kind==='validation'?'验证过程与结果':value.kind==='milestone'?'目标与验收条件':value.kind==='decision'?'问题、依据及决定':'正文'}</strong><div><button type="button" className={!preview?'chosen':''} onClick={()=>setPreview(false)}>编辑</button><button type="button" className={preview?'chosen':''} onClick={()=>setPreview(true)}>预览</button></div></div>
        {preview?<div className="editor-markdown-preview"><Reader text={value.body} identity={'preview:'+data.projectId+':'+(value.id||'new')} onError={s=>window.alert(s)} onDocument={()=>false}/></div>:null}
        <textarea className="record-body-input" aria-label="正文 Markdown" style={{display:preview?'none':undefined}} value={value.body} onChange={e=>patch({body:e.target.value})} placeholder="记录实际认识、过程或结果"/>
        </section><aside className="record-properties"><h3>记录属性</h3>
        <div className="form-grid"><label>状态<select value={value.status} onChange={e => patch({ status: e.target.value })}>{choices.filter(x => x !== '远端记录').map(x => <option key={x}>{x}</option>)}</select></label>
        <label>{value.kind === 'area' ? '上级内容' : '所属内容'}<select value={value.areaId?'area:'+value.areaId:value.topicId?'topic:'+value.topicId:''} onChange={e=>{const r=e.target.value;patch({areaId:r.startsWith('area:')?r.slice(5):'',topicId:r.startsWith('topic:')?r.slice(6):''});}}><option value="">项目根目录</option><optgroup label="本地内容">{data.items.filter(x=>x.kind==='area'&&x.id!==value.id).map(x=><option key={x.id} value={'area:'+x.id}>{x.title}</option>)}</optgroup><optgroup label="共享及历史内容">{[...new Map([...(data.projectView?.value.topics||[]),...(data.structure?.value.nodes||[])].map(t=>[t.id,t])).values()].map(t=><option key={t.id} value={'topic:'+t.id}>{t.title}</option>)}</optgroup></select></label>
        {!['milestone','area'].includes(value.kind) && <label>阶段目标<select value={value.milestoneId} onChange={e => patch({ milestoneId: e.target.value })}><option value="">未指定</option>{data.items.filter(x => x.kind === 'milestone').map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label>}
        {value.kind==='validation'&&!!engines?.length&&<div className="validation-observation"><label>实际本地工程<select disabled={observing||busy} value={engineId} onChange={e=>setEngineId(e.target.value)}><option value="">选择工程</option>{engines.map(e=><option key={e.id} value={e.id}>{e.name} · {e.repo||'本地目录'}</option>)}</select></label><button type="button" disabled={!engineId||observing||busy} onClick={()=>void observeEngine()}>{observing?'读取中…':'追加本地版本观测'}</button></div>}{['validation','delivery'].includes(value.kind) && <label>实际版本 / 文件指纹<input value={value.version} onChange={e => patch({ version: e.target.value })} placeholder="与验证或交付的实际版本一致"/></label>}</div>
        

        {value.kind==='work' && <><div className="form-grid"><label>责任<input value={value.assignee||''} onChange={e=>patch({assignee:e.target.value})} placeholder="本人或参与者"/></label><label>优先级<select value={value.priority||'普通'} onChange={e=>patch({priority:e.target.value as '普通'|'重点'})}><option>普通</option><option>重点</option></select></label><label>期限（可选）<input type="date" value={value.due||''} onChange={e=>patch({due:e.target.value})}/></label></div><label>完成条件（可选）<textarea rows={2} value={value.criteria||''} onChange={e=>patch({criteria:e.target.value})}/></label><label>成果检查 / 处理结论<textarea rows={2} value={value.review||''} onChange={e=>patch({review:e.target.value})}/></label></>}


        {value.kind !== 'knowledge' && <label>{value.status==='已取消'?'取消原因':'下一步 / 等待条件'}<input value={value.next} onChange={e => patch({ next: e.target.value })}/></label>}
        {!!formalWorks?.length&&chooseWork&&<label>关联正式工作（本机关系）<select value={formalWork||''} onChange={e=>chooseWork(e.target.value)}><option value="">不关联</option>{formalWorks.map(w=><option key={w.id} value={w.id}>{w.title}</option>)}</select></label>}
        <details className="link-editor"><summary>关联记录（{value.links.length}）</summary><input placeholder="查找可关联事项" value={filter} onChange={e => setFilter(e.target.value)}/><div>{data.items.filter(x => x.id !== value.id && (x.title.includes(filter) || value.links.includes(x.id))).map(x => <label key={x.id} className="check-row"><input type="checkbox" checked={value.links.includes(x.id)} onChange={e => patch({ links: e.target.checked ? [...value.links, x.id] : value.links.filter(id => id !== x.id) })}/>{labels[x.kind]} · {x.title}</label>)}</div></details>

        </aside></div>
        <div className="editor-footer"><small>{dirty?'未保存修改':'Ctrl+S 保存'}</small><div className="actions"><button type="button" disabled={busy||observing} onClick={dismiss}>取消</button><button className="primary" disabled={busy||observing}>{busy?'保存中…':'保存'}</button></div></div>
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
