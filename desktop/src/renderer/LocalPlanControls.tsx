import {useState} from 'react';
import type {FormEvent} from 'react';
import type {Workspace} from '../shared/workspace.ts';
import type {PlanCommand,Lifecycle} from '../shared/local-plan.ts';
import type {Goal} from '../shared/project-plan.ts';

const states:Record<Lifecycle,string>={draft:'草拟',active:'开展中',paused:'暂停',ended:'已结束',archived:'已归档'};
const routes:Record<Lifecycle,Lifecycle[]>={draft:['active','ended'],active:['paused','ended'],paused:['active','ended'],ended:['archived','active'],archived:['ended']};
type Props={data:Workspace;submit:(revision:number,cmd:PlanCommand)=>Promise<void>};
type Mode='define'|'goal'|'focus'|'review'|'accept'|'lifecycle';
export function LocalPlanControls({data,submit}:Props){
    const local=data.localPlan,plan=local?.value,closed=local&&['ended','archived'].includes(local.lifecycle);
    const [mode,setMode]=useState<Mode|null>(null),[selected,setSelected]=useState('');
    const [purpose,setPurpose]=useState(''),[scope,setScope]=useState(''),[owner,setOwner]=useState(''),[constraints,setConstraints]=useState('');
    const [title,setTitle]=useState(''),[expected,setExpected]=useState(''),[criteria,setCriteria]=useState<{id?:string;description:string}[]>([]);
    const [depends,setDepends]=useState<string[]>([]),[work,setWork]=useState<string[]>([]),[focus,setFocus]=useState<string[]>([]);
    const [criterion,setCriterion]=useState(''),[record,setRecord]=useState(''),[result,setResult]=useState<'met'|'partial'|'not_met'>('met');
    const [target,setTarget]=useState<Lifecycle>('active'),[outcome,setOutcome]=useState<'completed'|'terminated'>('completed'),[reason,setReason]=useState('');
    const [busy,setBusy]=useState(false),[error,setError]=useState(''),[revision,setRevision]=useState(0);
    function loadGoal(g?:Goal){setSelected(g?.id||'');setTitle(g?.title||'');setExpected(g?.expected||'');setCriteria(g?.criteria.map(c=>({id:c.id,description:c.description}))||[{description:''}]);setDepends(g?.dependsOn||[]);setWork(g?.workRefs.map(r=>r.slice(6))||[]);}
    function start(m:Mode){
        setError('');setRevision(local?.revision||0);setMode(m);setReason('');
        if(m==='define'){setPurpose(plan?.purpose||data.description);setScope(plan?.scope||'');setOwner(plan?.owner||'本人');setConstraints(plan?.constraints.join('\n')||'');}
        if(m==='goal')loadGoal();
        if(m==='focus')setFocus(plan?.focus||[]);
        if(m==='review'||m==='accept'){const g=plan?.goals[0];setSelected(g?.id||'');setCriterion(g?.criteria[0]?.id||'');setRecord('');setResult('met');}
        if(m==='lifecycle'){setTarget(local?routes[local.lifecycle][0]:'active');setOutcome('completed');}
    }
    const g=plan?.goals.find(x=>x.id===selected);
    const toggle=(ids:string[],id:string)=>ids.includes(id)?ids.filter(x=>x!==id):[...ids,id];
    async function save(e:FormEvent){e.preventDefault();setError('');let cmd:PlanCommand;
        switch(mode){
            case 'define':cmd={kind:'define',purpose,scope,owner,constraints:constraints.split('\n').map(x=>x.trim()).filter(Boolean)};break;
            case 'goal':cmd={kind:'goal',id:selected||undefined,title,expected,criteria,dependsOn:depends,workIds:work};break;
            case 'focus':cmd={kind:'focus',ids:focus};break;
            case 'review':cmd={kind:'review',goalId:selected,criterionId:criterion,result,itemId:record,reason};break;
            case 'accept':cmd={kind:'accept',goalId:selected,reason};break;
            case 'lifecycle':cmd={kind:'lifecycle',target,reason,outcome:target==='ended'?outcome:undefined};break;
            default:return;
        }
        setBusy(true);try{await submit(revision,cmd);setMode(null);}catch(e){setError(String(e));}finally{setBusy(false);}
    }
    if(data.archived&&!local)return <p className="v6-muted">请先在项目设置恢复旧归档项目。</p>;
    return <><div className="v6-links local-plan-tools">
        {local&&<strong>{states[local.lifecycle]}{local.outcome?' · '+(local.outcome==='completed'?'完成':'终止'):''}</strong>}
        {!closed&&<button onClick={()=>start('define')}>{local?'项目定义':'建立项目计划'}</button>}
        {local&&!closed&&<><button onClick={()=>start('goal')}>目标与条件</button><button onClick={()=>start('focus')}>当前关注</button>{!!plan?.goals.length&&<><button onClick={()=>start('review')}>记录评价</button><button onClick={()=>start('accept')}>接受目标</button></>}</>}
        {local&&<button onClick={()=>start('lifecycle')}>项目状态</button>}
    </div>
    {local&&<details className="v8-history"><summary>管理历史（{local.events.length}）</summary>{[...local.events].reverse().map(e=><details key={e.id}><summary>{new Date(e.at).toLocaleString('zh-CN')}　{e.note}</summary>{e.before&&<><p>操作前项目目的：{e.before.purpose}</p><p>操作前目标及评价：</p>{e.before.goals.map(g=><details key={g.id}><summary>{g.title}</summary><p>{g.expected}</p>{g.criteria.map(c=><p key={c.id}>{c.description} · 修订 {c.revision} · {g.assessments.find(a=>a.criterionId===c.id&&a.revision===c.revision)?.result==='met'?'记录满足':g.assessments.find(a=>a.criterionId===c.id&&a.revision===c.revision)?'已有评价':'尚未评价'}</p>)}</details>)}</>}{e.record&&<p>评价引用：{e.record.title} · 当时记录 {e.record.updated}</p>}</details>)}</details>}
    {mode&&<div className="overlay"><form className="modal record-editor" onSubmit={e=>void save(e)}><div className="v6-heading"><h2>{({define:'项目定义',goal:'目标与条件',focus:'当前关注',review:'成果评价',accept:'接受目标',lifecycle:'项目状态'})[mode]}</h2><button type="button" disabled={busy} onClick={()=>setMode(null)}>×</button></div>
        {error&&<div className="inline-error">{error}</div>}
        {mode==='define'&&<><label>项目目的<textarea required rows={3} value={purpose} onChange={e=>setPurpose(e.target.value)}/></label><label>范围及不包含内容<textarea required rows={3} value={scope} onChange={e=>setScope(e.target.value)}/></label><label>负责人<input required value={owner} onChange={e=>setOwner(e.target.value)}/></label><label>约束（可选，每行一项）<textarea rows={3} value={constraints} onChange={e=>setConstraints(e.target.value)}/></label></>}
        {mode==='goal'&&<><label>目标<select value={selected} onChange={e=>loadGoal(plan?.goals.find(g=>g.id===e.target.value))}><option value="">新建目标</option>{plan?.goals.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</select></label><label>名称<input required value={title} onChange={e=>setTitle(e.target.value)}/></label><label>预期成果<textarea required rows={3} value={expected} onChange={e=>setExpected(e.target.value)}/></label><label>接受条件</label>{criteria.map((c,j)=><div className="v6-links" key={c.id||j}><input required value={c.description} onChange={e=>setCriteria(v=>v.map((x,k)=>k===j?{...x,description:e.target.value}:x))}/>{!c.id&&criteria.length>1&&<button type="button" onClick={()=>setCriteria(v=>v.filter((_,k)=>k!==j))}>移除</button>}</div>)}<button type="button" onClick={()=>setCriteria(v=>[...v,{description:''}])}>＋ 条件</button>
        <details className="link-editor"><summary>前置目标（{depends.length}）</summary>{plan?.goals.filter(g=>g.id!==selected).map(g=><label className="check-row" key={g.id}><input type="checkbox" checked={depends.includes(g.id)} onChange={()=>setDepends(v=>toggle(v,g.id))}/>{g.title}</label>)}</details>
        <details className="link-editor"><summary>关联工作（{work.length}）</summary>{data.items.filter(i=>i.kind==='work'&&!i.sourceKey&&!i.sharedIssue).map(i=><label key={i.id} className="check-row"><input type="checkbox" checked={work.includes(i.id)} onChange={()=>setWork(v=>toggle(v,i.id))}/>{i.title}</label>)}</details></>}
        {mode==='focus'&&plan?.goals.map(g=><label key={g.id} className="check-row"><input type="checkbox" checked={focus.includes(g.id)} onChange={()=>setFocus(v=>toggle(v,g.id))}/>{g.title}</label>)}
        {(mode==='review'||mode==='accept')&&<><label>目标<select value={selected} onChange={e=>{setSelected(e.target.value);setCriterion(plan?.goals.find(g=>g.id===e.target.value)?.criteria[0]?.id||'');}}>{plan?.goals.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</select></label>{mode==='review'&&<><label>条件<select value={criterion} onChange={e=>setCriterion(e.target.value)}>{g?.criteria.map(c=><option key={c.id} value={c.id}>{c.description}</option>)}</select></label><label>实际依据<select required value={record} onChange={e=>setRecord(e.target.value)}><option value="">选择已有记录</option>{data.items.filter(i=>!i.sourceKey&&['knowledge','work','validation','delivery','decision'].includes(i.kind)).map(i=><option key={i.id} value={i.id}>{i.title}</option>)}</select></label><label>评价<select value={result} onChange={e=>setResult(e.target.value as typeof result)}><option value="met">满足</option><option value="partial">部分满足</option><option value="not_met">不满足</option></select></label></>}</>}
        {mode==='lifecycle'&&local&&<><label>目标状态<select value={target} onChange={e=>setTarget(e.target.value as Lifecycle)}>{routes[local.lifecycle].map(s=><option key={s} value={s}>{states[s]}</option>)}</select></label>{target==='ended'&&local.lifecycle!=='archived'&&<label>结束方式<select value={outcome} onChange={e=>setOutcome(e.target.value as typeof outcome)}><option value="completed">完成目标</option><option value="terminated">明确终止</option></select></label>}</>}
        {['review','accept','lifecycle'].includes(mode)&&<label>依据与理由<textarea required rows={3} value={reason} onChange={e=>setReason(e.target.value)}/></label>}
        <div className="actions"><button type="button" disabled={busy} onClick={()=>setMode(null)}>取消</button><button className="primary" disabled={busy}>{busy?'保存中…':'确认'}</button></div>
    </form></div>}</>;
}
