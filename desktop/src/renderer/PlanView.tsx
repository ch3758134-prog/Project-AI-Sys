import {RichText} from './MarkdownContent';
import {projectProgress} from '../shared/project-plan.ts';
import type {Goal} from '../shared/project-plan.ts';
import type {Workspace,Item} from '../shared/workspace.ts';
import type {Project} from '../shared/types.ts';

const labels={conditions_pending:'条件未满足',ready_for_decision:'条件已满足 · 待决定',accepted:'已记录接受决定',decision_outdated:'原决定需复核'} as const;
type Props={project:Project;data:Workspace;compact?:boolean;openWork:(i:Item)=>void;openEvidence:(url:string)=>void;openPlan:()=>void};
function matches(i:Item,ref:string,repo:string){
    if(i.kind!=='work')return false;
    if(ref.startsWith('local:'))return !i.sourceKey&&i.id===ref.slice(6);
    const n=Number(ref.slice(6)),url='https://github.com/'+repo+'/issues/'+n;
    return i.sourceKey===repo+':issue:'+n||i.sharedIssue?.url===url;
}
export function PlanView({project,data,compact=false,openWork,openEvidence,openPlan}:Props){
    const stored=data.plan,local=data.localPlan,plan=local?.value||stored?.value;
    if(!plan)return <section className="v6-section plan-view"><div className="v6-section-head"><h3>目标与计划</h3>{compact&&<button onClick={openPlan}>{project.repo?'查看计划':'建立计划'} ›</button>}</div><p className="v6-muted">{stored?.state==='failed'?'计划读取失败，尚无可用记录':stored?.state==='absent'?'尚未找到共享计划':project.repo?'尚未核对共享计划':'尚未建立项目计划'}</p>{stored?.reason&&<p className="v6-muted">{stored.reason}</p>}</section>;
    const progress=projectProgress(plan);
    const current=compact?plan.goals.filter(g=>plan.focus.includes(g.id)):plan.goals;
    function showGoal(g:Goal){
        const p=progress.find(x=>x.id===g.id)!;
        return <section key={g.id} className="plan-goal">
            <div className="plan-title"><strong>{g.title}</strong><span>{labels[p.status]}</span></div>
            <p>{g.expected}</p>
            {p.waitingFor.length>0&&<p className="v6-muted">接受前置条件：{p.waitingFor.map(id=>plan!.goals.find(x=>x.id===id)?.title||id).join('、')}</p>}
            {g.criteria.map(c=>{const r=g.assessments.find(a=>a.criterionId===c.id&&a.revision===c.revision);return <div className="plan-criterion" key={c.id}><span>{c.description}</span><span className="plan-state">{r?({met:'记录满足',partial:'部分满足',not_met:'不满足'}[r.result]):'尚未评价'}</span>{!compact&&r&&<div className="plan-evidence"><small>{r.assessor}：{r.reason}</small>{r.evidence.map((url,j)=><button key={url} onClick={()=>openEvidence(url)}>依据 {j+1}</button>)}</div>}</div>})}
            {!compact&&<><h4>关联工作</h4>{g.workRefs.length?g.workRefs.map(ref=>{const i=data.items.find(x=>matches(x,ref,project.repo));return i?<button className="plan-work" key={ref} onClick={()=>openWork(i)}>{i.title}</button>:<p key={ref} className="v6-muted">{ref} · 尚未取得工作记录</p>}):<p className="v6-muted">尚未安排工作</p>}{g.acceptance&&<button onClick={()=>openEvidence(g.acceptance!.decisionRef)}>接受决定依据</button>}</>}
        </section>;
    }
    return <section className="v6-section plan-view"><div className="v6-section-head"><h3>{compact?'当前目标':'目标与计划'}</h3>{compact&&<button onClick={openPlan}>全部计划 ›</button>}</div>
        <div className="plan-caption">{plan.baseline==='candidate'?'候选计划 · 尚未正式批准':local?'本地已批准计划':'来源记录为已批准 · 审批身份未独立核验'}{!local&&(stored?.state!=='available'||data.restoreIssue)?' · 保留上次读到的版本':''}{local?' · 修订 '+local.revision:stored?.sha?' · '+stored.sha.slice(0,10):''}</div>
        {!local&&stored&&stored.state!=='available'&&<p className="v6-muted">{stored.state==='absent'?'当前版本未找到计划文件':stored.reason||'计划读取失败'}</p>}
        {!compact&&<><RichText text={plan.purpose} open={openEvidence}/><details><summary>项目定义与约束</summary><strong>范围</strong><RichText text={plan.scope} open={openEvidence}/><p>责任：{plan.owner}</p>{plan.constraints.map((c,j)=><RichText key={j} text={c} open={openEvidence}/>)}{plan.approvalRef&&<button onClick={()=>openEvidence(plan.approvalRef!)}>批准依据</button>}</details><p className="v6-muted">以下为已记录的条件评价，不代替对实际证据和批准身份的核验。</p></>}
        {current.length?current.map(showGoal):<p className="v6-muted">尚未指定当前关注目标</p>}
    </section>;
}
