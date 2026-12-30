import React,{useState} from 'react';
import type {ReviewResult,Result} from '../main/read-model.ts';
import {label} from './handover.ts';

const words:Record<string,string>={
  passed:'通过',failed:'验证失败',missing:'缺少证据',unverified:'证据未核实',expired:'证据已过期',
  blocked:'外部受阻',offline:'未核实远端',unknown:'结果未知',untested:'未测',skipped:'跳过',
  'select-work':'请先选择一项工作','documents-only':'仅整理现场，未关联工作',
  'no-contract':'缺少冻结检查项','no-policy':'缺独立复核依据','policy-mismatch':'依据与当前工作不符或已失效',
  scope:'提交范围未核实',prerequisite:'前置或分配未核实',design:'设计待复核',
  'missing-candidate':'没有可确认的程序候选',observation:'仅查看已有记录',object:'本机缺少候选对象',
  'remote-changed':'远端已推进或核对中发生变化',checks:'有检查未通过或缺证',
  identity:'仓库或账号未核实',stop:'请先核对暂停或未决发送',conflict:'保留现场，先处理分叉或冲突',
  submit:'提交',review:'审查',accept:'接受',return:'退回'
};
const say=(x:string)=>words[x]??label(x);
export function Delivery({v,doc,work,lock,disabled}:{doc?:number,v:Result,work:string,lock:(b:boolean)=>void,disabled:boolean}){
  const [result,setResult]=useState<ReviewResult>(),[error,fail]=useState(''),[busy,pending]=useState(false);
  const [input,edit]=useState(''),[online,toggle]=useState(false),[copied,copy]=useState(false);
  const p=result?.packet;
  async function run(prior?:string){
    if(busy||disabled)return;
    pending(true);lock(true);fail('');setResult(undefined);copy(false);
    try{setResult(await window.intake.delivery({work,doc,head:v.oid,online,prior}));}
    catch(e){fail(e instanceof Error?e.message.split('Error: ').pop()||'未完成复核':'未完成复核');}
    finally{pending(false);lock(false);}
  }
  const clear=()=>{fail('');setResult(undefined);copy(false);};
  return <section className="delivery" aria-label="分项交付">
    <div className="row"><b>分项交付</b>
      <button disabled={busy||disabled} onClick={()=>void run()}>{busy?'正在核对…':'准备交付'}</button></div>
    <small>只生成材料和决定预览，不推送、不更改正式状态。未提交的文件留在本机。</small>
    <details><summary>复核已有材料与联机选项</summary>
      <label><input type="checkbox" checked={online} disabled={busy||disabled} onChange={e=>{toggle(e.target.checked);clear();}}/>
        按工程外已核准的账号和运行联机核对（只读）</label>
      <textarea aria-label="待复核材料" rows={3} maxLength={524288} placeholder="在另一个同版本副本粘贴清单，重新核对" value={input}
        disabled={busy||disabled} onChange={e=>{edit(e.target.value);clear();}}/>
      <button disabled={!input.trim()||busy||disabled} onClick={()=>void run(input.trim())}>独立复核</button>
    </details>
    {error&&<p role="alert">{error}</p>}
    {p&&result&&<div aria-live="polite">
      <h3>{result.matched?'重读一致 · ':''}{p.decision==='review'?'可提请审查':p.decision==='return'?'建议退回':'暂缓 · 仅供核对'}</h3>
      <p>管理记录　{label(p.state)}　·　{p.work??'未选定工作'}</p>
      <p>受审候选　{p.candidate?.slice(0,12)??'未知'}　·　远端　{p.remote?.slice(0,12)??'未核实'}</p>
      <small>本机余量（不随清单发送）　已暂存 {result.remaining.staged} · 未暂存 {result.remaining.modified} · 未跟踪 {result.remaining.untracked} · 冲突 {result.remaining.conflict}</small>
      {p.automatic&&<p>自动核对设计原件　{p.automatic.matched} / {p.automatic.total} 一致 · 仍须核对实际验证结果</p>}
      {p.evidence&&<p>已按核准规则自动整理 · 核对编号 {p.evidence.slice(0,12)}</p>}
      {p.document&&<p>固定资料　{p.document.name} · {p.document.blob.slice(0,12)}</p>}
      {p.checks.map(c=><div className="row" key={c.id}><span>{c.id} {c.run?' · '+c.run+' / '+c.number:''}</span><b>{say(c.result)}</b></div>)}
      {!!p.errors.length&&<details><summary>查看核对依据与缺项（{p.errors.length}）</summary>{p.errors.map(say).join(' · ')}</details>}
      {p.decision==='hold'&&<p>{p.errors.includes('stop')||p.errors.includes('conflict')?'请先核对本机现场。':
        p.errors.includes('select-work')?'选择本次工作后重新准备。':
        p.errors.includes('no-contract')?'当前只交接已知事实，不推定工作授权。':
        p.errors.includes('observation')?'此处只核对历史记录。':
        p.errors.includes('no-policy')?'可以交接事实。要判断是否合格，需由验证方提供独立依据。':
        p.errors.length===1&&p.errors.includes('offline')?'本机证据已齐，按需启用联机核对。':'请先核对缺项，原始记录保持不变。'}</p>}
      <small>决定预演（均未生效）　暂缓{p.preview.map(x=>'　／　'+x.steps.map(say).join(' → '))}</small>
      <details><summary>查看和复制清单</summary>
        <small>包含仓库、工作标识和固定版本。请先确认接收权限。内容一致不代表验收。</small>
        <textarea rows={5} aria-label="本次交付材料" readOnly value={JSON.stringify(p)} onFocus={e=>e.target.select()}/>
        <button onClick={()=>void navigator.clipboard.writeText(JSON.stringify(p)).then(()=>copy(true)).catch(()=>fail('请选中清单后手动复制'))}>{copied?'已复制':'复制交付材料'}</button>
      </details>
    </div>}
  </section>;
}
