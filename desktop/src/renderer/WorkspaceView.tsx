import { useEffect, useRef, useState } from 'react';
import { EngineeringView } from './Engineering';
import { RecordEditor, ItemList } from './Management';
import { Reader } from './Reader';
import { labels, newItem, kinds } from '../shared/workspace.ts';
import type { Item, ItemInput, Kind, Workspace } from '../shared/workspace.ts';
import type { Project, RemoteSnapshot } from '../shared/types.ts';
import { compareBasis, flattenTopics } from '../shared/project-view.ts';
import type { ViewSource } from '../shared/project-view.ts';
import { restoreTabs, openTab, closeTab, pinnedText } from '../shared/desk.ts';

type Props = { project:Project; data:Workspace; changed:(w:Workspace)=>void; updateProjects:(p:Project[])=>void; onError:(s:string)=>void; visible:boolean };
type Nav = '项目'|'资料'|'推进'|'成果'|'工程';
const api = window.pais;
const navs: Nav[] = ['项目','资料','推进','成果','工程'];
const symbols: Record<Nav,string> = {'项目':'▦','资料':'▤','推进':'☷','成果':'◇','工程':'⌘'};
const recordKinds: Record<Nav,Kind[]> = {'项目':['milestone','area'],'资料':['knowledge'],'推进':['work','decision','validation'],'成果':['delivery'],'工程':[]};
function pref(key:string, fallback='') { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } }
function keep(key:string,value:string) { try { localStorage.setItem(key,value); } catch { /* UI preferences only. */ } }
function storedTabs(key:string) { try { return restoreTabs(JSON.parse(pref(key,'[]'))); } catch { return restoreTabs([]); } }

function SourceReader({project,source,onError,follow}:{project:Project;source:ViewSource;onError:(s:string)=>void;follow:(url:string)=>boolean}) {
    const [state,setState] = useState<{text?:string;error?:string}>({});
    const [retry,setRetry] = useState(0);
    const url=source.url || '';
    const pin=pinnedText(url,project.repo);
    useEffect(()=>{
        let live=true;
        setState({});
        const target=pinnedText(url,project.repo);
        if(target) void api.document(project.id,target.sha,target.path).then(d=>{if(live)setState({text:d.text});}).catch(e=>{if(live)setState({error:String(e)});});
        return ()=>{live=false;};
    },[project.id,project.repo,url,retry]);
    if(!pin) return <div className="wb-content"><h2>{source.title}</h2><p className="wb-muted">此原件未缓存，当前不支持内置读取。</p>{url && <button onClick={()=>void api.openLink(url).catch(e=>onError(String(e)))}>打开原件 ↗</button>}</div>;
    if(state.error) return <div className="wb-content"><p>{state.error}</p><button onClick={()=>setRetry(n=>n+1)}>重试</button> <button onClick={()=>void api.openLink(url).catch(e=>onError(String(e)))}>打开原件 ↗</button></div>;
    if(state.text===undefined) return <div className="wb-content wb-muted">正在读取固定版本资料…</div>;
    return <Reader text={state.text} source={url} identity={project.id+':'+url} onError={onError} onDocument={follow}/>;
}

export function WorkspaceView({project,data,changed,updateProjects,onError,visible}:Props) {
    const pid=project.id,key='desk5.'+pid+'.',view=data.projectView?.value;
    const [nav,setNav]=useState<Nav>(()=>navs.find(n=>n===pref(key+'nav'))||'项目');
    const [tabs,setTabs]=useState(()=>storedTabs(key+'tabs'));
    const [active,setActive]=useState(()=>{const t=storedTabs(key+'tabs');return t.includes(pref(key+'active'))?pref(key+'active'):'home';});
    const [split,setSplit]=useState(()=>pref(key+'split'));
    const [focus,setFocus]=useState(false),[tree,setTree]=useState(true),[context,setContext]=useState(false);
    const [sideQuery,setSideQuery]=useState(''),[search,setSearch]=useState(false),[query,setQuery]=useState('');
    const [filter,setFilter]=useState<'all'|'owner'>('all');
    const [editor,setEditor]=useState<ItemInput|null>(null),[editorError,setEditorError]=useState(''),[busy,setBusy]=useState(false);
    const [setting,setSetting]=useState(false),[description,setDescription]=useState(data.description),[archived,setArchived]=useState(data.archived);
    const [snapshot,setSnapshot]=useState<RemoteSnapshot|null>(null),[syncing,setSyncing]=useState(false);
    const syncGuard=useRef(false);
    const items=data.items, topics=flattenTopics(view?.topics||[]);
    const sourceFor=(id:string)=>view?.sources.find(s=>s.id===id);
    const itemFor=(route:string)=>route.startsWith('item:')?items.find(i=>i.id===route.slice(5)):undefined;
    const topicFor=(route:string)=>route.startsWith('topic:')?view?.topics.find(t=>t.id===route.slice(6)):undefined;
    const selectedSource=(route:string)=>route.startsWith('source:')?sourceFor(route.slice(7)):undefined;
    const kindFor=(route:string)=>kinds.find(k=>route==='list:'+k);
    function valid(route:string) { return ['home','actions','sources','changes','engineering'].includes(route)||!!itemFor(route)||!!topicFor(route)||!!selectedSource(route)||!!kindFor(route); }
    const current=valid(active)?active:'home';
    const second=split && split!==current && valid(split) && (itemFor(split)||selectedSource(split)) && (itemFor(current)||selectedSource(current)) ? split:'';
    const title=(route:string)=>itemFor(route)?.title||topicFor(route)?.title||selectedSource(route)?.title||(kindFor(route)?labels[kindFor(route)!]:({'home':'项目全貌','actions':'推进事项','sources':'项目依据','changes':'成果与变化','engineering':'本地文件与工程'} as Record<string,string>)[route])||'记录已不存在';
    const sideMatches=(s:string)=>s.toLocaleLowerCase().includes(sideQuery.trim().toLocaleLowerCase());
    const cached=(s:ViewSource)=>items.find(i=>s.itemId?i.id===s.itemId:!!s.url&&i.source===s.url);
    function open(route:string){setTabs(t=>openTab(t,route));setActive(route);setSearch(false);if(route===split)setSplit('');}
    function openItem(i:Item){open('item:'+i.id);}
    function openSource(s:ViewSource){const i=cached(s);if(i)openItem(i);else if(s.itemId)onError('本地资料已不存在');else open('source:'+s.id);}
    function follow(url:string){
        const base=url.split('#')[0];
        const i=items.find(x=>x.source?.split('#')[0]===base);
        if(i){openItem(i);return true;}
        const s=view?.sources.find(x=>x.url?.split('#')[0]===base);
        if(s){openSource(s);return true;}
        return false;
    }
    function close(route:string){const next=closeTab(tabs,current,route);setTabs(next.tabs);setActive(next.active);if(split===route)setSplit('');}
    function choose(n:Nav){setNav(n);setSideQuery('');setTree(true);open(n==='项目'?'home':n==='资料'?'sources':n==='推进'?'actions':n==='成果'?'changes':'engineering');}
    function create(kind:Kind,linked?:Item,source?:ViewSource){
        setEditorError('');
        setEditor({...newItem(kind),links:linked?[linked.id]:[],body:source?.url?'来源：'+source.url+'\n\n':linked?.source?'来源：'+linked.source+'\n\n':''});
    }
    async function run(f:()=>Promise<void>){setBusy(true);try{await f();}catch(e){onError(String(e));}finally{setBusy(false);}}
    async function save(input:ItemInput){
        setBusy(true);setEditorError('');
        try{const w=await api.saveItem(pid,input);changed(w);const i=input.id?w.items.find(x=>x.id===input.id):w.items.at(-1);setEditor(null);if(i)openItem(i);}
        catch(e){setEditorError(String(e));}finally{setBusy(false);}
    }
    async function sync(){
        if(syncGuard.current||!project.repo)return;
        syncGuard.current=true;setSyncing(true);
        try{const s=await api.snapshot(pid,true);setSnapshot(s);changed(await api.importWorkspace(pid));}
        catch(e){onError('同步失败，保留本地资料：'+String(e));}finally{syncGuard.current=false;setSyncing(false);}
    }
    useEffect(()=>{keep(key+'nav',nav);keep(key+'tabs',JSON.stringify(tabs));keep(key+'active',active);keep(key+'split',split);},[key,nav,tabs,active,split]);
    useEffect(()=>{
        let live=true;
        if(project.repo)void(async()=>{try{const s=await api.snapshot(pid,false);if(!live)return;setSnapshot(s);if(s&&(!data.items.some(x=>x.sourceKey)||s.projectView)){const w=await api.importWorkspace(pid);if(live)changed(w);}if(!s)await sync();}catch(e){if(live)onError(String(e));}})();
        return()=>{live=false;};
    },[pid,project.repo]);
    useEffect(()=>{
        if(!visible)return;
        function handle(e:KeyboardEvent){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setSearch(true);}if(e.key==='Escape'){setSearch(false);setFocus(false);}}
        window.addEventListener('keydown',handle);return()=>window.removeEventListener('keydown',handle);
    },[visible]);
    const observed:Record<string,string>={};
    if(snapshot?.managementSha)observed[project.managementRef]=snapshot.managementSha;
    for(const e of snapshot?.engines||[])if(e.sha)observed[e.branch]=e.sha;
    for(const r of snapshot?.receipts||[]){const s=project.receipts.find(x=>x.name===r.name);if(s&&r.head)observed[s.branch]=r.head;}
    const freshness=view?compareBasis(view,observed):null;
    function refs(ids:string[]){return <div className="wb-links">{ids.map(id=>{const s=sourceFor(id);return s&&<button key={id} onClick={()=>openSource(s)} title={s.url||s.title}>{s.title}</button>;})}</div>;}
    function row(route:string,label:string,sub?:string,indent=0){return <button key={route} className={'wb-tree-row '+(current===route?'selected':'')} onClick={()=>open(route)} style={{paddingLeft:10+indent*12}} title={label}><span>{label}</span>{sub&&<small>{sub}</small>}</button>;}
    function actionRows(owner:boolean){const rows=(view?.actions||[]).filter(a=>!owner||a.actor==='负责人');return rows.length?rows.map(a=><div className="wb-action" key={a.id}><button className="wb-text-button" onClick={()=>open('topic:'+a.topic)}>{a.title}</button><small>{a.kind} · {a.actor}</small><p>{a.reason}</p>{refs(a.evidence)}</div>):<p className="wb-muted">当前没有此类共享推进事项。</p>;}
    function sourceRows(){return (view?.sources||[]).map(s=><div key={s.id} className="wb-source-row"><button className="wb-text-button" onClick={()=>openSource(s)}>{s.title}</button><small>{cached(s)?'已缓存':s.url&&pinnedText(s.url,project.repo)?'按需读取':'原件'}</small></div>);}
    function content(route:string){
        const i=itemFor(route),t=topicFor(route),s=selectedSource(route),k=kindFor(route);
        if(i)return <Reader key={i.id} text={i.body} identity={pid+':'+i.id} source={i.source} onError={onError} onDocument={follow}/>;
        if(s)return <SourceReader key={s.id+':'+s.url} project={project} source={s} onError={onError} follow={follow}/>;
        if(k)return <ItemList key={k} kind={k} data={data} open={openItem} create={create} importText={()=>void run(async()=>{changed(await api.importLocalText(pid));})}/>;
        if(t)return <div className="wb-content"><div className="wb-heading"><h1>{t.title}</h1><small>{t.state}</small></div><h3>目标</h3><p>{t.goal}</p><h3>当前认识与成果</h3><p>{t.understanding}</p>{t.gap&&<><h3>问题与差距</h3><p>{t.gap}</p></>}<h3>依据</h3>{refs(t.evidence)}{t.related.length>0&&<div className="wb-links">{t.related.map(id=><button key={id} onClick={()=>open('topic:'+id)}>{view?.topics.find(x=>x.id===id)?.title}</button>)}</div>}<h3>推进事项</h3>{view?.actions.filter(a=>a.topic===t.id).map(a=><div className="wb-action" key={a.id}><strong>{a.title}</strong><small>{a.kind} · {a.actor}</small><p>{a.reason}</p>{refs(a.evidence)}</div>)}</div>;
        if(route==='actions')return <div className="wb-content"><div className="wb-heading"><h1>推进事项</h1><button onClick={()=>create('work')}>＋ 工作</button></div><div className="wb-links"><button className={filter==='all'?'chosen':''} onClick={()=>setFilter('all')}>全部</button><button className={filter==='owner'?'chosen':''} onClick={()=>setFilter('owner')}>需要我参与</button></div>{actionRows(filter==='owner')}<h3>本地工作</h3>{items.filter(x=>x.kind==='work'&&!x.sourceKey).map(x=>row('item:'+x.id,x.title,x.status))}</div>;
        if(route==='sources')return <div className="wb-content"><div className="wb-heading"><h1>资料</h1><div className="actions"><button onClick={()=>void run(async()=>{changed(await api.importLocalText(pid));})}>导入文件</button><button onClick={()=>create('knowledge')}>＋ 笔记</button></div></div><h3>项目依据</h3>{sourceRows()}{!view?.sources.length&&<p className="wb-muted">暂无共享依据。</p>}<h3>已登记资料</h3>{items.filter(x=>x.kind==='knowledge').map(x=>row('item:'+x.id,x.title,x.sourceKey?'远端记录':'本地资料'))}</div>;
        if(route==='changes')return <div className="wb-content"><div className="wb-heading"><h1>成果与变化</h1><button onClick={()=>open('list:delivery')}>交付记录</button></div>{view?.changes.map((c,j)=><div className="wb-action" key={j}><strong>{c.title}</strong><p>{c.detail}</p>{refs(c.evidence)}</div>)}{!view?.changes.length&&<p className="wb-muted">暂无共享成果变化。</p>}</div>;
        return <div className="wb-content wb-home"><div className="wb-heading"><h1>{project.name}</h1><button onClick={()=>{setDescription(data.description);setArchived(data.archived);setSetting(true);}}>设置</button></div><p className="wb-goal">{view?.goal||data.description||'尚未填写目标'}</p>{view?<><div className="wb-muted wb-status">{new Date(view.asOf).toLocaleDateString('zh-CN')} · {freshness?.changed.length?'依据版本变化':freshness?.unknown.length?'部分依据未核对':'当前认识'}</div><h3>当前整体认识</h3><p>{view.summary}</p><div className="wb-home-grid"><section><h3>项目主题</h3>{topics.filter(x=>x.depth===0).map(({topic:t})=>row('topic:'+t.id,t.title,t.state))}</section><section><h3>需要我参与</h3>{actionRows(true)}</section></div><h3>近期成果</h3>{view.changes.slice(0,3).map((c,j)=><div className="wb-action" key={j}><strong>{c.title}</strong><p>{c.detail}</p>{refs(c.evidence)}</div>)}</>:<><p className="wb-muted">尚未建立共享认识，可以直接管理本地资料与工作。</p><div className="wb-links"><button onClick={()=>create('work')}>新建工作</button><button onClick={()=>create('knowledge')}>新建资料</button><button onClick={()=>void run(async()=>{changed(await api.importProjectView(pid));})}>导入认识</button></div></>}</div>;
    }
    const i=itemFor(current),s=selectedSource(current);
    const doc=!!i||!!s;
    const linked=i?items.filter(x=>i.links.includes(x.id)||x.links.includes(i.id)||x.areaId===i.id||x.milestoneId===i.id):[];
    const results=query.trim()?items.filter(x=>(x.title+'\n'+x.body).toLocaleLowerCase().includes(query.toLocaleLowerCase())).slice(0,100):[];
    return <div className="workspace-shell wb-shell" style={{display:visible?'flex':'none'}}>
        {!focus&&<><aside className="wb-rail" aria-label="工作区">{navs.filter(n=>n!=='工程').map(n=><button key={n} className={nav===n?'selected':''} onClick={()=>choose(n)} title={n}><b aria-hidden="true">{symbols[n]}</b><span>{n}</span></button>)}<div className="grow"/><button className={nav==='工程'?'selected':''} title="本地文件与工程" onClick={()=>choose('工程')}><b>⌘</b><span>文件</span></button><button title="项目设置" onClick={()=>{setDescription(data.description);setArchived(data.archived);setSetting(true);}}><b>⚙</b></button></aside>
        {tree&&<aside className="wb-tree"><div className="wb-tree-header"><strong>{nav}</strong><button title="隐藏导航" onClick={()=>setTree(false)}>«</button></div><input aria-label="筛选导航" placeholder="筛选…" value={sideQuery} onChange={e=>setSideQuery(e.target.value)}/><div className="wb-tree-scroll">{nav==='项目'&&<>{row('home','项目全貌')}{topics.filter(x=>sideMatches(x.topic.title)).map(({topic:t,depth})=>row('topic:'+t.id,t.title,undefined,Math.min(depth,5)))}</>}{nav==='资料'&&<>{row('sources','全部资料与依据')}<div className="wb-tree-label">项目依据</div>{(view?.sources||[]).filter(x=>sideMatches(x.title)).map(x=><button className="wb-tree-row" key={x.id} title={x.title} onClick={()=>openSource(x)}><span>{x.title}</span></button>)}<div className="wb-tree-label">已登记资料</div>{items.filter(x=>x.kind==='knowledge'&&sideMatches(x.title)).map(x=>row('item:'+x.id,x.title))}</>}{nav==='推进'&&row('actions','当前推进事项')}{nav==='成果'&&row('changes','成果与变化')}{nav==='工程'&&row('engineering','本地文件与工程')}{recordKinds[nav].map(k=><div key={k}>{k!=='knowledge'&&row('list:'+k,labels[k])}{k!=='knowledge'&&items.filter(x=>x.kind===k&&sideMatches(x.title)).map(x=>row('item:'+x.id,x.title,undefined,1))}</div>)}</div></aside>}</>}
        <main className="wb-main">
            <div className="wb-toolbar">{!focus&&!tree&&<button title="显示导航" onClick={()=>setTree(true)}>☰</button>}<button onClick={()=>open('home')} title="项目全貌">⌂</button><div className="wb-tabs">{tabs.filter(valid).map(t=><div key={t} className={'wb-tab '+(t===current?'selected':'')}><button title={title(t)} onClick={()=>open(t)}>{title(t)}</button>{t!=='home'&&<button title={'关闭 '+title(t)} onClick={()=>close(t)}>×</button>}</div>)}</div><button title="搜索 Ctrl+K" onClick={()=>setSearch(true)}>⌕</button>{project.repo&&<button title="同步资料" disabled={syncing} onClick={()=>void sync()}>{syncing?'…':'↻'}</button>}<button title="专注模式" onClick={()=>setFocus(!focus)}>{focus?'退出专注':'专注'}</button></div>
            {doc&&<div className="wb-docbar"><small className="wb-muted">{i?.sourceKey?'远端原文':s?'来源资料':'本地记录'}</small><span className="grow"/>{i?.attachment&&<button onClick={()=>void api.openAttachment(pid,i.id).catch(e=>onError(String(e)))}>原件</button>}{(i?.source||s?.url)&&<button onClick={()=>void api.openLink((i?.source||s?.url)!).catch(e=>onError(String(e)))}>来源 ↗</button>}<button onClick={()=>setContext(!context)}>{context?'隐藏关联':'关联 / 笔记'}</button>{i&&!i.sourceKey&&<button onClick={()=>{setEditorError('');setEditor({...i});}}>编辑</button>}<select aria-label="对照阅读" value={second} onChange={e=>setSplit(e.target.value)}><option value="">单篇阅读</option>{tabs.filter(t=>t!==current&&valid(t)&&(itemFor(t)||selectedSource(t))).map(t=><option key={t} value={t}>{title(t)}</option>)}</select></div>}
            <div className="wb-body"><div className="wb-panes"><div className="wb-pane" style={{display:current==='engineering'?'none':undefined}}>{current!=='engineering'&&content(current)}</div>{second&&<div className="wb-pane wb-second"><div className="wb-secondary-head"><strong>{title(second)}</strong><button title="关闭对照" onClick={()=>setSplit('')}>×</button></div>{content(second)}</div>}<div className="wb-pane" style={{display:current==='engineering'?'flex':'none'}}>{tabs.includes('engineering')&&<EngineeringView project={project} changed={updateProjects} onError={onError}/>}</div></div>
            {doc&&context&&!focus&&<aside className="wb-context"><div className="wb-tree-header"><strong>关联与管理</strong><button onClick={()=>setContext(false)}>×</button></div><p className="wb-muted">{i?.status||'来源资料'}{i?.version?' · '+i.version.slice(0,12):''}</p>{i?.next&&<p>{i.next}</p>}<div className="wb-links"><button onClick={()=>create('knowledge',i,s)}>＋ 笔记</button><button onClick={()=>create('work',i,s)}>＋ 跟进</button><button onClick={()=>create('decision',i,s)}>＋ 决定</button>{i&&!i.sourceKey&&<><button onClick={()=>{setEditorError('');setEditor({...i});}}>编辑</button><button onClick={()=>{if(window.confirm('删除本地记录？原件不会被删除。'))void run(async()=>{changed(await api.deleteItem(pid,i.id));close(current);});}}>删除</button></>}</div>{linked.map(x=>row('item:'+x.id,x.title))}</aside>}</div>
        </main>
        {editor&&<RecordEditor key={editor.id||editor.kind} initial={editor} data={data} error={editorError} busy={busy} save={x=>void save(x)} close={()=>setEditor(null)}/>}
        {setting&&<div className="overlay"><form className="modal" onSubmit={e=>{e.preventDefault();void run(async()=>{changed(await api.updateWorkspace(pid,description,archived));setSetting(false);});}}><h2>项目设置</h2><label>项目目标<textarea rows={5} value={description} onChange={e=>setDescription(e.target.value)}/></label><label className="check-row"><input type="checkbox" checked={archived} onChange={e=>setArchived(e.target.checked)}/>归档（保留数据）</label><p className="wb-muted">{project.repo?project.repo+' / '+project.managementRef:'本地项目'}</p><div className="actions"><button type="button" onClick={()=>void run(async()=>{changed(await api.importProjectView(pid));})}>导入认识</button><button type="button" onClick={()=>setSetting(false)}>取消</button><button className="primary" disabled={busy}>保存</button></div></form></div>}
        {search&&<div className="overlay"><div className="modal search-dialog"><div className="section-heading"><h2>项目搜索</h2><button onClick={()=>setSearch(false)}>×</button></div><input autoFocus placeholder="搜索已缓存正文、标题及主题" value={query} onChange={e=>setQuery(e.target.value)}/><div className="search-results">{query.trim()&&topics.filter(x=>(x.topic.title+x.topic.understanding).toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(({topic:t})=><button key={t.id} onClick={()=>open('topic:'+t.id)}>{t.title}<small>主题</small></button>)}{results.map(x=><button key={x.id} onClick={()=>openItem(x)}><strong>{x.title}</strong><small>{labels[x.kind]} · {x.body.slice(0,100)}</small></button>)}</div></div></div>}
    </div>;
}
