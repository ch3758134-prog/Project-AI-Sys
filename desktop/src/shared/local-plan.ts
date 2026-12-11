import {parsePlan,checkPlanRevision,projectProgress} from './project-plan.ts';
import type {Plan,Goal} from './project-plan.ts';
import type {Item} from './workspace.ts';

export type Lifecycle='draft'|'active'|'paused'|'ended'|'archived';
export type PlanEvent={id:string;at:string;note:string;before?:Plan;record?:Item};
export type LocalPlan={value:Plan;revision:number;lifecycle:Lifecycle;outcome?:'completed'|'terminated';events:PlanEvent[]};
export type PlanCommand=
    |{kind:'define';purpose:string;scope:string;owner:string;constraints:string[]}
    |{kind:'goal';id?:string;title:string;expected:string;criteria:{id?:string;description:string}[];dependsOn:string[];workIds:string[]}
    |{kind:'focus';ids:string[]}
    |{kind:'review';goalId:string;criterionId:string;result:'met'|'partial'|'not_met';itemId:string;reason:string}
    |{kind:'accept';goalId:string;reason:string}
    |{kind:'lifecycle';target:Lifecycle;reason:string;outcome?:'completed'|'terminated'};
function requireValue(ok:unknown,message:string):asserts ok{if(!ok)throw Error(message);}
export function applyLocalPlan(old:LocalPlan|undefined,expectedRevision:number,cmd:PlanCommand,ctx:{projectId:string;name:string;items:Item[];eventId:string;at:string}):LocalPlan{
    requireValue((old?.revision||0)===expectedRevision,'计划已变化，请重新打开操作');
    requireValue(!old?.events.some(e=>e.id===ctx.eventId),'重复操作');
    requireValue(old||cmd.kind==='define','先建立项目定义');
    requireValue(!old||!['ended','archived'].includes(old.lifecycle)||cmd.kind==='lifecycle','已结束项目不可修改，先恢复项目');
    const value:Plan=old?structuredClone(old.value):{schema:'project-ai-sys/plan/1',projectId:ctx.projectId,name:ctx.name,purpose:'',scope:'',owner:'',constraints:[],baseline:'candidate',focus:[],goals:[]};
    requireValue(!value.source&&value.projectId===ctx.projectId,'不是本地计划');
    let lifecycle:Lifecycle=old?.lifecycle||'draft',outcome=old?.outcome;
    const event:PlanEvent={id:ctx.eventId,at:ctx.at,note:'',before:old?structuredClone(old.value):undefined};
    const decision='local:decision@'+event.id;
    function goal(id:string):Goal{const g=value.goals.find(x=>x.id===id);requireValue(g,'目标不存在');return g;}
    switch(cmd.kind){
        case 'define': {
            const changed=value.purpose!==cmd.purpose||value.scope!==cmd.scope||value.owner!==cmd.owner||JSON.stringify(value.constraints)!==JSON.stringify(cmd.constraints);
            value.purpose=cmd.purpose;value.scope=cmd.scope;value.owner=cmd.owner;value.constraints=cmd.constraints;
            if(changed){value.baseline='candidate';delete value.approvalRef;if(lifecycle==='active')lifecycle='paused';
                if(old)for(const g of value.goals)for(const c of g.criteria)c.revision++;}
            event.note='保存项目定义';break;
        }
        case 'goal': {
            const prev=cmd.id?goal(cmd.id):undefined;
            const workRefs=cmd.workIds.map(id=>{requireValue(ctx.items.some(i=>i.id===id&&i.kind==='work'&&!i.sourceKey&&!i.sharedIssue),'关联工作不存在或不是本地工作');return 'local:'+id;});
            const criteria=cmd.criteria.map((c,j)=>{
                const prior=c.id?prev?.criteria.find(x=>x.id===c.id):undefined;
                requireValue(!c.id||prior,'接受条件不存在');
                return {id:prior?.id||event.id+'-c'+j,description:c.description,revision:prior?prior.revision+Number(prior.description!==c.description||prev!.expected!==cmd.expected||prev!.title!==cmd.title):1};
            });
            const g:Goal={id:prev?.id||event.id,title:cmd.title,expected:cmd.expected,criteria,dependsOn:cmd.dependsOn,workRefs,assessments:prev?.assessments||[],acceptance:prev?.acceptance};
            if(prev)value.goals=value.goals.map(x=>x.id===g.id?g:x);else value.goals.push(g);
            event.note=(prev?'调整目标：':'建立目标：')+g.title;break;
        }
        case 'focus': value.focus=cmd.ids;event.note='调整当前关注目标';break;
        case 'review': {
            const g=goal(cmd.goalId),c=g.criteria.find(x=>x.id===cmd.criterionId);
            requireValue(c,'接受条件不存在');
            const item=ctx.items.find(i=>i.id===cmd.itemId);
            requireValue(item&&!item.sourceKey&&['knowledge','work','validation','delivery','decision'].includes(item.kind),'请选择实际本地成果或检查记录');
            requireValue(item.body.trim()||item.review?.trim(),'证据记录没有正文或检查内容');
            requireValue(cmd.reason.trim(),'请记录评价理由');
            event.record=structuredClone(item);
            g.assessments=g.assessments.filter(a=>a.criterionId!==c.id);
            g.assessments.push({id:event.id,criterionId:c.id,revision:c.revision,result:cmd.result,assessor:value.owner,reason:cmd.reason,evidence:['local:'+item.id+'@'+event.id]});
            event.note='评价条件：'+c.description;break;
        }
        case 'accept': {
            requireValue(lifecycle==='active'&&value.baseline==='approved','先批准并开展项目');
            const g=goal(cmd.goalId),p=projectProgress(value).find(x=>x.id===g.id)!;
            requireValue(!p.unmet.length&&!p.waitingFor.length,'条件或前置目标尚未满足');
            requireValue(cmd.reason.trim(),'请记录接受决定及理由');
            g.acceptance={decisionRef:decision,reviewIds:g.criteria.map(c=>g.assessments.find(a=>a.criterionId===c.id&&a.revision===c.revision&&a.result==='met')!.id),prerequisiteDecisions:Object.fromEntries(g.dependsOn.map(id=>[id,goal(id).acceptance!.decisionRef]))};
            event.note='接受目标：'+g.title+'；'+cmd.reason;break;
        }
        case 'lifecycle': {
            requireValue(cmd.reason.trim(),'请记录管理决定理由');
            const transitions:Record<Lifecycle,Lifecycle[]>={draft:['active','ended'],active:['paused','ended'],paused:['active','ended'],ended:['archived','active'],archived:['ended']};
            requireValue(transitions[lifecycle].includes(cmd.target),'不允许该项目状态转换');
            if(cmd.target==='active'){
                requireValue(value.goals.length&&value.focus.length,'正式开展前请建立目标和当前计划');
                value.baseline='approved';value.approvalRef=decision;outcome=undefined;
            }
            if(cmd.target==='ended'&&lifecycle!=='archived'){
                requireValue(cmd.outcome==='completed'||cmd.outcome==='terminated','请选择完成或终止');
                if(cmd.outcome==='completed')requireValue(value.baseline==='approved'&&value.goals.length&&projectProgress(value).every(g=>g.status==='accepted'),'仍有目标未接受，不能宣布完成');
                outcome=cmd.outcome;
            }
            lifecycle=cmd.target;event.note='项目状态：'+lifecycle+'；'+cmd.reason;break;
        }
        default:throw Error('未知管理操作');
    }
    const parsed=parsePlan(value);
    if(old)checkPlanRevision(old.value,parsed);
    return {value:parsed,revision:expectedRevision+1,lifecycle,outcome,events:[...(old?.events||[]),event]};
}
