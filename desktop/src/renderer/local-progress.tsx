import React,{useState} from 'react';
import type {Card,Plan,Result} from '../main/read-model.ts';
import type {LocalRequest} from '../main/tracking.ts';
import {label} from './handover.ts';

const explanations:Record<string,string>={
  'different-work':'本机绑定与当前关注工作不一致。',
  'no-authority':'基线没有可核验的活动工作授权。仍可核对文件风险。',
  'design-check':'合同、范围、设计原件或前置不符，请复核批准版本。',
  expired:'工作预算已过期，需重新授权。',protected:'受保护文件，需独立审查。',
  'blocked-path':'受限路径，不应随普通进度发送。',outside:'超出所选工作范围。',
  'sensitive-or-unsupported-content':'疑似敏感内容或不支持的格式，请在本机复核。',
  'binary-or-size':'二进制或超过 2 MiB，请单独处理。',message:'提交说明需要复核。',
  whitespace:'差异检查未通过，请检查空白或冲突标记。',mode:'特殊文件类型，请单独处理。',
  'empty-commit':'空提交需要复核。','unsafe-path':'路径不受支持。','too-many-commits':'超过 32 个提交，需分段检查。',
  'too-many-files':'单次变更超过 200 个路径。',nonlinear:'含合并历史，需独立比较。',
  'no-base':'未找到本机对应分支缓存，可联机核对。','missing-object':'本机缺少远端提交对象，无法比较。未拉取。',
  behind:'本机落后，保留现场并对比远端。',diverged:'历史已分叉，先比较两边的提交。',
  origin:'本机来源与标准 HTTPS 目标不一致，请核对。',hook:'已有推送钩子或自定义设置，未改动。',
  'dirty-policy':'有未提交的管理或受保护文件，请先核对。',unresolved:'存在冲突或未完成的 Git 操作。',
  stopped:'受管工作已停止。',paused:'本机跟踪已暂停。',reconcile:'先核对上次未决回执，勿重复推送。',
  'line-endings':'换行设置不明，请与本机 Git 对照。','history-changed':'停点不在当前历史中，请重新核对。',
};
function Outcome({p}:{p:Plan}){
  const relation=p.relation==='ahead'?'领先 '+p.ahead+' 个提交':label(p.relation);
  const title=p.issueCount?'需要核对 '+p.issueCount+' 项':p.relation==='equal'?(p.remaining?'只有本地改动，尚无新增提交':'没有新增提交'):'本次检查范围内未发现阻项';
  return <div className={'outcome'+(p.issueCount||p.remaining?' attention':'')} data-preflight={p.relation}>
    <b>{title}</b>　{p.source==='github'?'GitHub 分支':'本机缓存'} · {relation}
    <small>已检查 {p.checked} 个提交{p.complete?'':'（范围未查全）'} · {p.remaining?'仍有 '+p.remaining+' 个路径未提交，未包含在预检内。':'工作区没有未提交的改动。'}</small>
    {!!p.issues.length&&<ul>{p.issues.slice(0,4).map((x,i)=><li key={i}>{x.oid&&<code title={x.oid}>{x.oid.slice(0,8)}</code>} {x.name} {explanations[x.code]||'未能完整核对，请检查原件。'}</li>)}</ul>}
    <details><summary>核对版本与路径{p.issueCount>4?' · 更多问题':''}</summary>
     <small>检查时间 {new Date(p.finishedAt).toLocaleString()} · {p.work||'未选择工作'} · {p.scopeChecked?'已比对合同范围':'未确认合同范围'}</small>
     <pre>{'基线  '+(p.base||'未知')+'\n本机  '+p.head}</pre>
     {p.repoId&&<small>GitHub 仓库 ID {p.repoId} · 读取用户 ID {p.userId??'匿名'}</small>}
     {p.issues.slice(4).map((x,i)=><p key={i}>{x.oid?.slice(0,8)} {x.name} {explanations[x.code]||x.code}</p>)}
     {p.issueCount>p.issues.length&&<small>仅显示前 {p.issues.length} 项问题。</small>}
     {!!p.paths.length&&<><small>涉及 {p.totalFiles} 个路径，最多列出 50 个</small><pre>{p.paths.join('\n')}</pre></>}
    </details>
    <small>{p.source==='cache'?'未查询实时远端。':''}仅预检，未推送。写入身份、共享政策和交付资格未确认。</small>
  </div>;
}
export function LocalProgress({card,replace,lock,disabled,selected,onSelect,documentName}:{card:Card,selected:string,documentName?:string,onSelect:(id:string)=>void,replace:(next:Card)=>void,lock:(b:boolean)=>void,disabled:boolean}){
  const v=card.view,m=v.mark;
  const live=v.rows.filter(w=>w.state==='active');
  const [localFocus,choose]=useState(m?.focus??(live.length===1?'work:'+live[0].id:''));
  const focus=selected&&selected!=='@doc'?'work:'+selected:selected==='@doc'?(documentName?'file:'+documentName:''):localFocus;
  const [note,edit]=useState(m?.note??''),[login,account]=useState('');
  const [busy,setBusy]=useState(false),[error,fail]=useState(''),[confirm,removing]=useState(false);
  const [shown,show]=useState(!!m),[stale,setStale]=useState(false);
  const missing=focus!==''&&!v.rows.some(w=>'work:'+w.id===focus)&&!v.docs.some(d=>'file:'+d.name===focus);
  const blocked=busy||disabled;
  async function act(action:LocalRequest['action'],online=false){
    if(blocked)return;
    setBusy(true);lock(true);fail('');setStale(true);
    try{
      const next=await window.intake.local({action,key:v.workspaceKey!,revision:m?.revision??'',focus:missing?'':focus,
        note:action==='mark'?note:undefined,login:online?login.trim():undefined});
      replace(next);setStale(false);removing(false);
      if(action==='remove'){edit('');choose('');onSelect('');show(false);}
      if(action==='mark')edit(next.view.mark?.note??'');
    }catch(e){fail(e instanceof Error?e.message.split('Error: ').pop()||'请重新打开工程。':'读取未完成');}
    finally{lock(false);setBusy(false);}
  }
  return <section className="local">
    <div className="localbar"><b>本机跟踪</b><small>{m?m.paused?'已暂停':'已记录停点':'未启用'}{note!==(m?.note??'')?' · 备注未保存':''}</small>
      <button disabled={blocked} onClick={()=>show(!shown)}>{shown?'收起停点':m?'查看停点':'记录停点'}</button>
      <button disabled={blocked} onClick={()=>void act('refresh')}>刷新现场</button>
      <button className="primary" disabled={blocked} onClick={()=>void act('check')}>保存预检</button></div>
    {v.markError&&<small>{v.markError}</small>}
    {shown&&<div className="mark">
      {m&&<small>起点 <code title={m.first}>{m.first.slice(0,8)}</code> · 上次停点 {new Date(m.at).toLocaleString()} · <code title={m.oid}>{m.oid.slice(0,10)}</code> · {v.sinceMark===null?'历史已不同':v.oid===m.oid?'提交未变':v.sinceMark!==undefined?'此后新增 '+v.sinceMark+' 个提交':'版本已变化，请刷新'} · 暂存/修改/新增/冲突 {m.counts}</small>}
      <label>关注范围<select disabled={blocked} value={focus} onChange={e=>{const next=e.target.value;choose(next);onSelect(next.startsWith('work:')?next.slice(5):next);setStale(true);}}>
       <option value="">整个副本 · 不关联工作</option>
       {missing&&<option value={focus}>原关注项已失效，请重新选择</option>}
       <optgroup label="工作">{v.rows.map(w=><option key={w.id} value={'work:'+w.id}>{label(w.state)} · {w.title}</option>)}</optgroup>
       <optgroup label="资料">{v.docs.map(d=><option key={d.name} value={'file:'+d.name}>{d.name}</option>)}</optgroup>
      </select></label>
      <textarea disabled={blocked} maxLength={500} rows={2} aria-label="本机停点" placeholder="记下下一步、还缺什么或证据位置。不要填写凭据。" value={note} onChange={e=>edit(e.target.value)}/>
      <div className="localbar">
       <button disabled={blocked||missing||!!v.markError} onClick={()=>void act('mark')}>{m?'更新停点':'保存本机停点'}</button>
       {m&&<><button disabled={blocked} onClick={()=>void act(m.paused?'resume':'pause')}>{m.paused?'继续跟踪':'暂停跟踪'}</button>
       <button disabled={blocked} onClick={()=>confirm?void act('remove'):removing(true)}>{confirm?'确认删除本机停点':'解除跟踪'}</button>
       {confirm&&<button disabled={blocked} onClick={()=>removing(false)}>取消删除</button>}</>}
      </div><small>仅保存本机备注与版本，不备份文件，不启动工作。不随交接摘要发送。</small>
    </div>}
    <details className="compare"><summary>与 GitHub 实时核对</summary>
     <small>只读 {v.repo} / {v.branch}，不会拉取文件。公开仓库可匿名读取。</small>
     <div className="localbar"><input aria-label="预检 GitHub 用户名" placeholder="已登录 gh 的用户名" autoComplete="off" value={login} disabled={blocked} onChange={e=>{account(e.target.value);setStale(true);}}/>
      <button disabled={blocked} onClick={()=>void act('check',true)}>联机预检</button></div>
    </details>
    {busy&&<small role="status">正在重新读取 Git 现场…</small>}
    {error&&<div role="alert">{error} 原页面仅为上次观察。</div>}
    {!stale&&v.plan&&v.plan.work===(focus.startsWith('work:')?focus.slice(5):null)&&<Outcome p={v.plan}/>}
  </section>;
}
