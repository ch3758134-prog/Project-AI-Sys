import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import type {Card,ReadBridge,Pin,Result} from '../main/read-model.ts';
import './read.css';
declare global{interface Window{intake:ReadBridge}}
const api=window.intake;
const words:Record<string,string>={
  unknown:'未知',canonical:'规范记录',alternate:'原项目位置',ambiguous:'多个来源，需核对',incompatible:'旧记录不兼容',
  'source-mismatch':'记录与仓库或分支不符','not-found-at-known-paths':'常用位置没有记录',unreadable:'资料未读全',
  active:'进行中',draft:'草稿',planned:'已计划',submitted:'待验收',accepted:'已接受',assigned:'已分配',
  blocked:'受阻',cancelled:'已取消',paused:'暂停',equal:'一致',diverged:'已分叉',behind:'落后',ahead:'领先',
  in_progress:'运行中',queued:'排队中',success:'通过',failure:'失败',skipped:'已跳过',timed_out:'超时',completed:'已结束',
  'no-local-git-root':'目录不是 Git 根目录','linked-or-unsupported':'关联工作树或不支持的目录',
  'unsupported-config-or-hooksPath':'有特殊 Git 配置，已保留原设置','incomplete-or-shared-history':'浅克隆或共享历史',
};
const label=(s?:string|null)=>s?words[s]??s:'未知';
function advice(v:Result){
  if(v.next==='reconcile')return '上次传输结果未确认，先核对回执，不重复推送。';
  if(v.next==='stopped')return '本机工作已停止。先查看记录，不自动恢复。';
  if(v.changes?.conflict||v.comparison==='diverged')return '保留本机现场，先核对冲突和分叉。';
  if(!['canonical','alternate'].includes(v.management.kind))return label(v.management.kind)+'。请先看本分支原始说明，不能据此开工。';
  if(v.management.lifecycle!=='active')return '管理阶段为'+label(v.management.lifecycle)+'。请对照项目说明与分工，暂不推断是否已授权。';
  const w=v.rows.find(x=>['submitted','active','assigned'].includes(x.state));
  if(!w)return '没有查到进行中、已分配或待验收的工作。请核对受阻事项和历史记录。';
  return w.title+' · '+({submitted:'先核对交付证据',active:'核对当前目标和最后回报',assigned:'核对分工，尚无运行信号',blocked:'先查明阻塞原因',paused:'已暂停，勿自动恢复'} as Record<string,string>)[w.state];
}
function Sha({id}:{id?:string|null}){return id?<code title={id}>{id.slice(0,12)}</code>:<>未查证</>}
function Status({card}:{card:Card}){
 const v=card.view,a=v.accepted,c=v.changes;
 if(v.limited)return <div className="note"><b>只能有限查看</b><p>{label(v.limited)}。未切换分支或更改配置。请核对原工程位置、独立副本与 Git 环境。</p></div>;
 const focus=v.rows.filter(w=>['submitted','active','assigned'].includes(w.state));
 const history=v.rows.filter(w=>!focus.includes(w));
 const exact=v.jobs?.filter(j=>j.exact)??[];
 const other=v.jobs?.filter(j=>!j.exact)??[];
 const summary=[
   v.repo+' / '+v.branch+' · '+v.oid,
   new Date(v.observedAt).toLocaleString()+(v.online?' 指定远端分支':' 本机预览，远端未核实'),
   c?'已暂存 '+c.staged+'，未暂存 '+c.modified+'，未跟踪 '+c.untracked+'，冲突 '+c.conflict:'本机现场未知',
   '工作记录 · '+label(v.management.lifecycle)+'，'+focus.length+' 项进行中、已分配或待验收',
   ...focus.slice(0,4).map(w=>label(w.state)+' · '+w.title),
   ...exact.map(j=>j.name+' · '+label(j.state)+' · https://github.com/'+v.repo+'/actions/runs/'+j.run+'/attempts/'+j.attempt),
   ...(!exact.length?['当前提交的验证结果未知']:[]),
   a?'此前接受的候选 · '+a.candidate:'没有核实接受版本',
   '其他设备未上传内容未知。仅供核对，未授予执行或写入权限。'
 ].join('\n');
 const jobs=(items:NonNullable<Result['jobs']>)=>items.map(j=><div className="row" key={j.run}><span>{j.name}<small>作业 {j.run} · 第 {j.attempt} 次</small></span><Sha id={j.oid}/><b>{label(j.state)}</b></div>);
 return <>
   <div className="head"><div><small>{v.online?'GITHUB · '+(card.choice.kind==='remote'?card.choice.login||'公开读取':''):'本机 · 未联网'}</small><h1>{v.repo}</h1></div>
    <div className="version">{v.branch}　<Sha id={v.oid}/></div></div>
   <p className="sub">{card.choice.kind==='local'?card.choice.path+' · ':''}{new Date(v.observedAt).toLocaleString()} 核对</p>
   <div className="note"><b>接下来</b>　{advice(v)}</div>
   <details className="handover"><summary>查看交接摘要</summary>
    <p>只含版本、计数与工作摘要。核对接收人权限后，选中文本按 Ctrl+C 复制。</p>
    <textarea readOnly aria-label="交接摘要" onFocus={e=>e.target.select()} value={summary} rows={8}/>
   </details>
   <section><h2>工作现场</h2>
    {c?<><div className="stats" data-modified={c.modified}>{[['已暂存',c.staged],['未暂存',c.modified],['未跟踪',c.untracked],['冲突',c.conflict]].map(([k,n])=><div key={k}><strong>{n}</strong>{k}</div>)}</div>
      <p>相对本机缓存　{label(v.comparison)}　<Sha id={v.cachedOrigin}/>。未查询实时远端。</p></>:<p>已读取所选分支上的提交。本机工作目录及未提交内容未知。</p>}
    {v.lineEndings&&<small>{v.lineEndings==='unknown'?'换行配置未核实，请与本机 Git 比对。':'本机换行设置 · core.autocrlf='+v.lineEndings}</small>}
    <small>其他设备未上传的内容未知。以下资料均来自固定提交。工作状态不能证明 AI 或进程正在运行。</small>
   </section>
   <section><h2>当前工作 <em>{label(v.management.kind)} · {label(v.management.lifecycle)}</em></h2>
   <small>{v.management.paths.join(' · ')||'未定位管理文件'}　{v.management.events!=null?v.management.events+' 条事件':''}</small>
   {!!v.rows.length&&!focus.length&&<p>没有已分配、进行中或待验收的工作。</p>}
   {!v.rows.length&&<p>没有可回放的工作，请查看下面的项目原文。</p>}
   {focus.map(w=><div className="row" key={w.id}><div><b>{w.title}</b><small>{w.expected}</small><small>{w.id}</small></div>{w.candidate&&<Sha id={w.candidate}/>}<em>{w.valid===false?'接受需复核':label(w.state)}</em></div>)}
   {history.length>0&&<details><summary>受阻、计划与历史记录（{history.length}）</summary>{history.map(w=><p key={w.id}>{w.title} · {w.valid===false?'接受需复核':label(w.state)}</p>)}</details>}
   </section>
   <section><h2>本分支的资料 <em>项目原文 · 仅供阅读</em></h2>
   {v.docs[0]?.text&&<blockquote>{v.docs[0].text}</blockquote>}
   {v.docs.length?<div className="files">{v.docs.map(d=><div key={d.name}><code>{d.name}</code></div>)}</div>:<p>常用入口未找到说明。</p>}</section>
   <section><h2>版本验证</h2>
    {!v.online?'本地预览未查询 GitHub 作业。':v.jobs===null?'作业不可读取，结果未知。':<>
     <small>本分支最近 20 次运行中，每个工作流分别列出当前提交与其他提交的最近一次。</small>
     {exact.length?jobs(exact):<p>未见此版本的对应作业，验证结果未知。</p>}
     {other.length>0&&<><h3>其他提交的作业 · 不计入当前版本</h3>{jobs(other)}</>}
    </>}
   </section>
   <section><h2>最近有效接受记录</h2>{a?<><h3>{a.title}</h3>
    <div className="trace">{[['工作登记',a.contractAt],['受测源码',a.candidate],['提交材料',a.submittedAt],['接受记录',a.acceptedAt]].map(([k,id])=><div key={k}>{k}<br/><Sha id={id}/></div>)}</div>
    <p>{a.scope}</p><small>{a.event} · 仅按原记录展示，未复验制品。接受范围不随新提交扩大。</small></>:<p>未定位到能与该仓库提交对应的接受记录。</p>}</section>
   <details><summary>查看完整版本号</summary><pre>{[v.oid,a?.contractAt,a?.candidate,a?.submittedAt,a?.acceptedAt].filter(Boolean).join('\n')}</pre></details>
 </>;
}

function Home(){
 const [pins,setPins]=useState<Pin[]>([]),[card,setCard]=useState<Card|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[form,setForm]=useState(false);
 const [login,setLogin]=useState(''),[repo,setRepo]=useState(''),[branch,setBranch]=useState('');
 const [saved,setSaved]=useState(false);
 async function run(fn:()=>Promise<void>){
   setBusy(true);setError('');
   try{await fn();}catch(e){setError(e instanceof Error?e.message.split('Error: ').pop()||'无法读取':'读取未完成');}
   finally{setBusy(false);}
 }
 function load(fn:()=>Promise<Card|null>,known=false){
   void run(async()=>{setCard(null);setSaved(false);const next=await fn();setCard(next);setSaved(known);setForm(false);});
 }
 useEffect(()=>{void run(async()=>setPins(await api.recent()));},[]);
 return <><header><b>Project-AI-Sys</b><span>工程接手</span><i>只读</i>
 <button disabled={busy} onClick={()=>void run(()=>api.legacy())}>进入原工作台（可编辑） →</button></header>
 <div className="layout"><aside>
 <h2>打开已有工程</h2>
 <button className="primary" disabled={busy} onClick={()=>load(()=>api.pick())}>选择本地文件夹</button>
 <button disabled={busy} onClick={()=>{setForm(!form);setCard(null);setError('');}}>查看 GitHub 分支</button>
 <h3>最近工程</h3>
 {!pins.length&&<p>只显示你明确记住的工程。</p>}
 {pins.map(p=><div className="pin" key={p.id}>
 <button data-pin={p.id} disabled={busy} onClick={()=>load(()=>api.reopen(p.id),true)}>
 <b>{p.repo}</b><small>{p.branch} · {p.choice.kind==='local'?'本机':p.choice.login||'公开读取'}</small>
 {p.choice.kind==='local'&&<small>{p.choice.path}</small>}</button>
 <button disabled={busy} title="仅移除本机入口" aria-label={'移除 '+p.repo} onClick={()=>void run(async()=>{setPins(await api.forget(p.id));setSaved(false);})}>×</button></div>)}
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
 <button className="primary" disabled={busy}>只读查询</button></form>}
 {!busy&&!form&&!card&&<div className="welcome"><small>工作空间　/　只读接手</small><h1>今天从哪里接着做？</h1>
 <p>选择已有工程，或查看指定 GitHub 分支。<br/>先核对版本，再决定下一步。</p>
 <div className="intro"><b>01　看现场</b>本地改动与缓存版本</div>
 <div className="intro"><b>02　找依据</b>当前工作与项目说明</div>
 <div className="intro"><b>03　核对结果</b>已有作业与接受记录</div></div>}
 {card&&<><div className="tools"><span>{saved?'已记住 · 从左侧可重新读取':'仅本次查看'}</span>
 {!card.view.limited&&!saved&&<button disabled={busy} className="primary" onClick={()=>void run(async()=>{setPins(await api.remember());setSaved(true);})}>记住此工程</button>}
 <button disabled={busy} onClick={()=>setCard(null)}>关闭预览</button></div><Status card={card}/></>}
 </main></div></>;
}
createRoot(document.getElementById('root')!).render(<Home/>);
