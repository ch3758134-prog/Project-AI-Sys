import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import type {Card,ReadBridge,Pin,Result} from '../main/read-model.ts';
import './read.css';
declare global{interface Window{intake:ReadBridge}}
import {docUrl,handover,label,runUrl,resumeSelection} from './handover.ts';
import {Delivery} from './delivery.tsx';
import {LocalProgress} from './local-progress.tsx';
const api=window.intake;
function Sha({id}:{id?:string|null}){return id?<code title={id}>{id.slice(0,12)}</code>:<>未查证</>}

function Copy({value}:{value:string}){
 const [state,setState]=useState('');
 useEffect(()=>setState(''),[value]);
 const field=React.useRef<HTMLTextAreaElement>(null);
 async function copy(){
   try{await navigator.clipboard.writeText(value);setState('已复制');}
   catch{field.current?.focus();field.current?.select();setState('已选中，请按 Ctrl+C');}
 }
 return <details className="handover"><summary>查看交接摘要</summary>
   <div className="row"><small>含项目名、工作说明和资料地址，不含本机路径和资料正文。发送前请核对接收人权限。</small>
    <b aria-live="polite">{state}</b><button onClick={()=>void copy()}>复制摘要</button></div>
   <textarea ref={field} readOnly aria-label="交接摘要" onFocus={e=>e.target.select()} value={value} rows={10}/>
 </details>;
}

function Status({card:initial,lock,hidden}:{card:Card,hidden:boolean,lock:(busy:boolean)=>void}){
 const [card,replace]=useState(initial);
 const v=card.view;
 if(v.limited)return hidden?null:<div className="note"><b>只能有限查看</b><p>{label(v.limited)}。没有更改配置，请核对独立副本与 Git 环境。</p></div>;
 return <Report replace={replace} card={card} lock={lock} hidden={hidden}/>;
}

function Report({card,lock,hidden,replace}:{replace:(c:Card)=>void,card:Card,hidden:boolean,lock:(busy:boolean)=>void}){
 const v=card.view,a=v.accepted,c=v.changes;
 const [selection,select]=useState(()=>resumeSelection(v)),[index,setIndex]=useState(0),[attached,attach]=useState(false);
 const [texts,update]=useState<Record<number,string>>({}),[error,warn]=useState(''),[loading,setLoading]=useState(false);
 const [tail,setTail]=useState(/ledger/i.test(v.docs[0]?.name??''));
 const [query,search]=useState('');
 const d=v.docs[index],body=d?.text??texts[index],loaded=body!==undefined;
 const savedDoc=v.mark?.focus.startsWith('file:')?v.mark.focus.slice(5):'';
 const savedIndex=v.docs.findIndex(x=>x.name===savedDoc);
 const model=handover(v,selection,(selection==='@doc'||attached)&&loaded?d.name:undefined,
   error?'所选资料读取失败，内容未知。':loading?'所选资料仍在读取，尚未核实。':undefined);
 const {headline,remote,checkpoint,focus,held,reports,rows,count,known,risk,guidance,candidates,runs,other,limitation,versions,summary}=model;
 const history=v.rows.filter(w=>!focus.includes(w)&&!held.includes(w));
 const last=body?.lastIndexOf('\n## ')??-1;
 const visible=tail&&body?body.slice(last>=0?last+1:Math.max(0,body.length-2400)):body;
 const handoff=React.useRef<HTMLDivElement>(null);
 const papers=React.useRef<HTMLElement>(null);
 function showSummary(){
   const el=handoff.current?.querySelector('details');
   if(el){el.open=true;el.scrollIntoView({block:'start'});el.querySelector('textarea')?.focus({preventScroll:true});}
 }
 const panel=React.useRef<HTMLPreElement>(null);
 React.useEffect(()=>{if(panel.current)panel.current.scrollTop=0;},[index,tail,body]);
 if(hidden)return null;
 async function choose(i:number){
   if(loading||!v.docs[i])return;
   setIndex(i);warn('');setTail(/ledger/i.test(v.docs[i].name));attach(true);
   if((v.docs[i].text??texts[i])!==undefined)return;
   lock(true);setLoading(true);
   try{const text=await api.readDoc(i);update(old=>({...old,[i]:text}));}
   catch(e){warn(e instanceof Error?e.message.split('Error: ').pop()||'资料未读取':'资料未读取');attach(false);}
   finally{setLoading(false);lock(false);}
 }
 const jobs=(items:NonNullable<Result['jobs']>)=>items.map(j=><div className="job" key={j.run}>
   <b>{j.name} · {label(j.state)}</b>　<Sha id={j.oid}/><small>{runUrl(v,j)}</small></div>);
 const review=(oid:string)=>runs(oid).length?jobs(runs(oid)):v.jobs?.length?<small>未见该提交的对应运行，验证结果未知。</small>:null;
 const reader=<section className="reader" ref={papers}><h2>项目资料 <em>固定提交 · 只读</em></h2>
   {v.docs.length?<><div className="docbar">
    <input type="search" aria-label="筛选资料" placeholder={'筛选 '+v.docs.length+' 份资料'} value={query} onChange={e=>search(e.target.value)}/>
    <select disabled={loading} aria-label="选择资料" value={index} onChange={e=>void choose(Number(e.target.value))}>
     {v.docs.map((entry,i)=>i===index||entry.name.toLowerCase().includes(query.trim().toLowerCase())?<option key={i} value={i}>{entry.name}</option>:null)}
    </select></div>
    <div className="files">{v.docs.map((entry,i)=>({entry,i})).filter(({entry})=>entry.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0,query?12:5).map(({entry,i})=>
      <button key={i} title={entry.name} aria-label={entry.name} disabled={loading} aria-pressed={i===index} onClick={()=>void choose(i)}>{entry.name.split('/').at(-1)}</button>)}</div>
    {query&&!v.docs.some(entry=>entry.name.toLowerCase().includes(query.trim().toLowerCase()))&&<small>没有匹配的文件。下方仍是原先选中的资料。</small>}
    {v.docCount>v.docs.length&&<small>共匹配 {v.docCount} 份，列出前 {v.docs.length} 份。</small>}
    <div className="doccontrols"><b>{d.name}</b>
    {loaded&&<button onClick={()=>setTail(!tail)}>{tail?'查看全文':last>=0?'末节':'末尾'}</button>}
    {loaded&&(focus.length+held.length)>0&&selection!=='@doc'&&<button onClick={()=>{select('@doc');attach(true);showSummary();}}>只按资料交接</button>}
    {loaded&&selection!=='@doc'&&<button aria-pressed={attached} onClick={()=>attach(!attached)}>{attached?'已附地址 · 取消':'附上资料地址'}</button>}</div>
    {loaded?<pre key={d.name} ref={panel} tabIndex={0}>{visible||'（空文件）'}</pre>:loading?<p>正在读取所选资料…</p>:<p>{error}<button onClick={()=>void choose(index)}>重新读取资料</button></p>}
    {loaded&&<button className="backToSummary" onClick={showSummary}>查看本次交接 ↑</button>}
    <small>{tail?'显示文末内容，顺序以原文为准。':''}仅作参考，不能据此授权或认定已验收。</small>
    <details><summary>固定版本地址</summary><small>{docUrl(v,d.name)}{!v.online?'（本机提交在远端是否存在未知）':''}</small></details>
   </>:<small>常用入口未找到说明。</small>}</section>;
 return <>
   <div className="head"><div><small>{v.online?'GITHUB · '+(card.choice.kind==='remote'?card.choice.login||'公开读取':''):'本机 · 未联网'}</small><h1>{v.repo}</h1></div>
    <div className="version">{v.branch}　<Sha id={v.oid}/></div></div>
   <p className="sub">{card.choice.kind==='local'?card.choice.path+' · ':''}{new Date(v.observedAt).toLocaleString()} 核对</p>
   <div className="daily" aria-label="本次接手">
     <div><small>本次关注 · 执行状态未知</small><strong>{headline}</strong>
       {checkpoint&&<small>{checkpoint} · 停点不备份文件</small>}
       {savedIndex>=0&&savedIndex!==index&&<button disabled={loading} onClick={()=>void choose(savedIndex)}>回到停点资料 · {savedDoc.split('/').at(-1)}</button>}
     </div>
     <div><small>版本核对</small><b>{v.online?'远端分支快照':v.ahead?'领先缓存 '+v.ahead+' 个提交':'相对缓存 · '+label(v.comparison)}</b>
       <small>{remote}</small></div>
     <div><small>最近接受 · 受测源码</small><b><Sha id={a?.tested}/></b>
       <small>{a?.title??'没有可核对的接受记录'}</small></div>
   </div>
   <div className={risk?'note risk':'note'}>{risk&&<div><b>先保留现场</b>　{risk}</div>}<b>接下来</b>　{guidance}</div>
   {c&&<div className="scene"><div className="stats" data-modified={c.modified}>{[['已暂存',c.staged],['未暂存',c.modified],['未跟踪',c.untracked],['冲突',c.conflict]].map(([k,n])=><div key={k}><strong>{n}</strong>{k}</div>)}</div>
     <small>相对缓存　{label(v.comparison)}　<Sha id={v.cachedOrigin}/>　缓存仅代表上次取得的引用。</small></div>}
   {c&&v.workspaceKey&&<LocalProgress card={card} selected={selection} documentName={d?.name} onSelect={value=>{
     if(value.startsWith('file:')){
       const i=v.docs.findIndex(x=>x.name===value.slice(5));
       if(i!==-1){select('@doc');void choose(i);}
     }else{select(value);attach(false);}
   }} replace={next=>{
     // Invalidate version-specific text while retaining the in-progress local draft.
     if(next.view.oid!==v.oid||next.view.docs[0]?.name!==v.docs[0]?.name){
       select(resumeSelection(next.view));setIndex(0);update({});warn('');attach(false);search('');
       setTail(/ledger/i.test(next.view.docs[0]?.name??''));
     }
     else if(next.view.mark?.focus!==v.mark?.focus)select(resumeSelection(next.view));
     replace(next);
   }} lock={lock} disabled={loading}/>}
   {!c&&<small>仅核对所选远端分支，其他设备未上传的内容未知。</small>}
   {(focus.length+held.length)>0&&<label className="pick">交接范围<select disabled={loading} value={selection} onChange={e=>{select(e.target.value);attach(false);}}>
     <option value="">当前工作（{focus.length}）</option>{!!v.docs.length&&<option value="@doc">只交接当前资料与版本</option>}{focus.map(w=><option key={w.id} value={w.id}>{w.title}</option>)}
     {!!held.length&&<optgroup label="受阻或暂停 · 单项核对">{held.map(w=><option key={w.id} value={w.id}>{w.title}</option>)}</optgroup>}</select></label>}
   <div className="handoff" ref={handoff}>
    {v.docs.length>0&&<button className="findDoc" onClick={()=>papers.current?.scrollIntoView({block:'start'})}>查阅资料 ↓</button>}
    <Copy value={summary}/></div>
   {v.resume&&<details className="resume54">
    <summary>接续依据 · {v.resume.documents.length+v.resume.more} 份资料 · {v.resume.gaps.length} 条提醒</summary>
    {v.resume.suggestion&&<p>可接手 · {v.rows.find(w=>w.id===v.resume?.suggestion)?.title}</p>}
    {v.resume.gaps.map(g=><p key={g}>{g}</p>)}
    {v.resume.issues?.map(i=><div key={i.id}>并行记录 #{i.id} · {i.updatedAt??'未实时核对'}{i.comment?' · 评论 '+i.comment:''}</div>)}
    {v.resume.locations.map(n=><div key={n}>沿用记录 · {n}</div>)}
    {v.resume.items.map(i=><p key={i.id}>{v.rows.find(w=>w.id===i.id)?.title} · {i.delivered?'已登记仓内交付':i.state==='accepted'?'技术接受':'待验收'}<br/>
     {i.index?i.version+' · 运行 '+i.run+' / '+i.attempt:'缺少依据，需核对'}</p>)}
    {!!v.resume.omitted&&<p>另有 {v.resume.omitted} 项未展示</p>}
    <p>按当前提交查到的资料，仅供核对。历史记录不代表本次通过。</p>
    {v.resume.details.map(d=><div key={d.name}>{d.name} · {d.sha256?d.tags?.join('，')||'已定位':'不可读'}</div>)}
    {v.resume.documents.length+v.resume.more>v.resume.details.length&&<p>其余仅统计数量，未逐项解析</p>}
   </details>}
   {c&&v.workspaceKey&&<Delivery key={JSON.stringify([v.observedAt,selection,v.mark?.revision,index,attached])} doc={loaded&&(selection==='@doc'||attached||!known)?index:undefined} v={v} work={selection} lock={lock} disabled={loading}/>}
   {(!known||selection==='@doc')&&reader}
   <section className="current"><h2>{count} <em>{label(v.management.kind)}{known&&' · 项目状态 '+label(v.management.lifecycle)}</em></h2>
    <small>{v.management.paths.join(' · ')||'未定位管理文件'}　{v.management.events!=null?v.management.events+' 条事件 · ':''}记录不能证明进程正在运行。</small>
    {selection==='@doc'&&<p>仅交接资料，工作详情已收起。</p>}
    {rows.map(w=><div className="work" key={w.id}>
      <div className="row"><b>{w.title}</b><em>{label(w.state)}</em></div>
      <p>{w.expected}</p><small>{w.id}</small>
      {['submitted','review'].includes(w.state)&&<div className="candidate"><b>待验收候选　<Sha id={w.candidate}/></b><p>{w.delivery}</p>
       <small>{limitation}</small>{w.candidate&&review(w.candidate)}
       {reports.filter(r=>w.delivery.includes(r.name)).map(r=><button key={r.name} className="report" disabled={loading} onClick={()=>{void choose(v.docs.indexOf(r));papers.current?.scrollIntoView({block:'start'});}}>查看提交材料 · {r.name.split('/').at(-1)}</button>)}</div>}
    </div>)}
    {!!held.length&&<details><summary>受阻或暂停（{held.length}）</summary>{held.map(w=><p key={w.id}>{w.title} · {label(w.state)}</p>)}</details>}
    {history.length>0&&<details><summary>计划与历史记录（{history.length}）</summary>{history.map(w=><p key={w.id}>{w.title} · {w.valid===false?'接受需复核':label(w.state)}</p>)}</details>}
   </section>
   {known&&selection!=='@doc'&&reader}
   <section><h2>当前提交的验证　<Sha id={v.oid}/></h2>
    <small>{limitation}</small>{candidates.includes(v.oid)?'与待验收候选相同，见上方。':review(v.oid)}
    {!!other.length&&<details><summary>其他提交的工作流 · 不计入当前结果</summary>{jobs(other)}</details>}
   </section>
   <section><h2>最近有效接受记录</h2>{a?<><h3>{a.title}</h3>
    <div className="trace">{[['工作登记',a.contractAt],['受测源码',a.tested],['提交引用',a.reference],...(a.reportAt?[['验证报告',a.reportAt]]:[]),['提交事件',a.submittedAt],['接受记录',a.acceptedAt]].map(([k,id])=><div key={k}>{k}<br/><Sha id={id}/></div>)}</div>
    {a.testRun?<small>历史运行 {a.testRun} · 第 {a.testAttempt??1} 次尝试 · {a.archived?'依据仓内验收索引，未联机复验。':'依据随程序核对的固定记录。'}</small>:
      <small>受测源码未核实。提交引用可能只包含报告。</small>}
    <p>{a.scope}</p><small>{a.event} · 仅按原记录展示，未复验制品。接受范围不随新提交扩大。</small></>:<p>未定位到能与该仓库提交对应的接受记录。</p>}</section>
   <details className="versions"><summary>查看完整版本号</summary><pre>{versions.join('\n')}</pre></details>
 </>;
}
function Home(){
 const [pins,setPins]=useState<Pin[]>([]),[card,setCard]=useState<Card|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[form,setForm]=useState(false);
 const [login,setLogin]=useState(''),[repo,setRepo]=useState(''),[branch,setBranch]=useState('');
 const [opening,setOpening]=useState(false),[reading,lock]=useState(false),[revision,revise]=useState(0);
 const matches=(p:Pin)=>card&&!card.view.limited&&(!p.workspaceKey||p.workspaceKey===card.view.workspaceKey)&&p.repo===card.view.repo&&p.repoId===card.view.repoId&&p.branch===card.view.branch&&
   p.choice.kind===card.choice.kind&&(p.choice.kind==='local'?card.choice.kind==='local'&&p.choice.path===card.choice.path:
     card.choice.kind==='remote'&&p.choice.login===card.choice.login);
 const saved=pins.some(matches);
 async function run(fn:()=>Promise<void>){
   setBusy(true);setError('');
   try{await fn();}catch(e){setError(e instanceof Error?e.message.split('Error: ').pop()||'无法读取':'读取未完成');}
   finally{setBusy(false);}
 }
 function load(fn:()=>Promise<Card|null>){
   void run(async()=>{setOpening(true);try{
     const next=await fn();
     if(!next)return;
     setCard(next);revise(n=>n+1);setForm(false);window.scrollTo?.(0,0);
   }catch(e){setCard(null);throw e;}finally{setOpening(false);}});
 }
 useEffect(()=>{void run(async()=>setPins(await api.recent()));},[]);
 return <><header><b>Project-AI-Sys</b><span>工程接手</span><i>只读</i>
 <button disabled={busy||reading} onClick={()=>void run(()=>api.sync())}>受管同步</button>
 <button disabled={busy||reading} onClick={()=>void run(()=>api.legacy())}>进入原工作台（可编辑） →</button></header>
 <div className="layout"><aside>
 <h2>打开已有工程</h2>
 <button className="primary" disabled={busy||reading} onClick={()=>load(()=>api.pick())}>选择本地文件夹</button>
 <button disabled={busy||reading} onClick={()=>{setForm(!form);setError('');}}>查看 GitHub 分支</button>
 <h3>最近工程</h3>
 {!pins.length&&<p>只显示你明确记住的工程。</p>}
 {pins.map(p=><div className="pin" key={p.id}>
 <button aria-current={!form&&matches(p)?'true':undefined} data-pin={p.id} disabled={busy||reading} onClick={()=>load(()=>api.reopen(p.id))}>
 <b>{p.repo}</b><small>{p.branch} · {p.choice.kind==='local'?'本机':p.choice.login||'公开读取'}</small>
 {p.choice.kind==='local'&&<small>{p.choice.path}</small>}</button>
 <button disabled={busy||reading} title="仅移除本机入口" aria-label={'移除 '+p.repo} onClick={()=>void run(async()=>{setPins(await api.forget(p.id));})}>×</button></div>)}
 <div className="hint">不拉取、不推送、不安装 Hook。<br/>工程内容始终保留在原位置。</div>
 </aside>
 <main aria-busy={busy}>
 {busy&&<div role="status">正在核对所选工程…</div>}
 {error&&<div role="alert">{error}</div>}
 {form&&<form onSubmit={e=>{e.preventDefault();load(()=>api.lookup({kind:'remote',repo:repo.trim(),branch:branch.trim(),login:login.trim()}));}}>
 <h1>查看 GitHub 分支</h1><p>只查看指定分支的资料与已有作业。不会触发测试或修改仓库。</p>
 <label>仓库<input required value={repo} onChange={e=>setRepo(e.target.value)} placeholder="所有者/仓库名"/></label>
 <label>完整分支名<input required value={branch} onChange={e=>setBranch(e.target.value)} placeholder="例如 main 或 product/ui"/></label>
 <label>GitHub 用户名（公开读取可留空）<input value={login} autoComplete="off" onChange={e=>setLogin(e.target.value)} placeholder="已登录 gh 的用户名，请勿输入令牌"/></label>
 <p>私有仓库需要支持按用户读取且禁止自动刷新的 gh。不会切换默认账号。</p>
 <button className="primary" disabled={busy||reading}>只读查询</button> <button type="button" disabled={busy} onClick={()=>{setError('');setForm(false);}}>取消</button></form>}
 {!busy&&!form&&!card&&<div className="welcome"><small>工作空间　/　只读接手</small><h1>今天从哪里接着做？</h1>
 <p>选择已有工程，或查看指定 GitHub 分支。<br/>先核对版本，再决定下一步。</p>
 <div className="intro"><b>01　看现场</b>本地改动与缓存版本</div>
 <div className="intro"><b>02　找依据</b>当前工作与项目说明</div>
 <div className="intro"><b>03　核对结果</b>已有作业与接受记录</div></div>}
 {card&&<>{!form&&<div className="tools"><span>{saved?'已记住 · 从左侧可重新读取':'仅本次查看'}</span>
 {!card.view.limited&&!saved&&<button disabled={busy||reading} className="primary" onClick={()=>void run(async()=>{setPins(await api.remember());})}>记住此工程</button>}
 <button disabled={busy||reading} onClick={()=>setCard(null)}>关闭预览</button></div>}<Status hidden={form||opening} key={revision} card={card} lock={lock}/></>}
 </main></div></>;
}
createRoot(document.getElementById('root')!).render(<Home/>);
