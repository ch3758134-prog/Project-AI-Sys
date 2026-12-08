/** Management plan: goal and review authority, not a duplicate work ledger. */
export type Criterion = { id:string; revision:number; description:string };
export type Assessment = { id:string; criterionId:string; revision:number; result:'met'|'partial'|'not_met'; assessor:string; evidence:string[]; reason:string };
export type Goal = { id:string; title:string; expected:string; criteria:Criterion[]; dependsOn:string[]; workRefs:string[]; assessments:Assessment[]; acceptance?:{decisionRef:string; reviewIds:string[]; prerequisiteDecisions?:Record<string,string>} };
export type Plan = { schema:'project-ai-sys/plan/1'; projectId:string; name:string; purpose:string; scope:string; owner:string; constraints:string[]; baseline:'candidate'|'approved'; approvalRef?:string; source?:{repo:string;ref:string}; focus:string[]; goals:Goal[] };
export type GoalStatus = 'conditions_pending'|'ready_for_decision'|'accepted'|'decision_outdated';
function requireValue(ok:unknown, message:string):asserts ok { if(!ok)throw new Error(message); }
function object(x:unknown):Record<string,unknown>{requireValue(x&&typeof x==='object'&&!Array.isArray(x),'对象格式无效');return x as Record<string,unknown>;}
function string(x:unknown):string{requireValue(typeof x==='string'&&x.trim().length>0&&x.length<=20000,'必要信息缺失或过长');return x;}
function id(x:unknown):string{const s=string(x);requireValue(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,119}$/.test(s),'身份无效');return s;}
function list<T>(x:unknown, parse:(v:unknown)=>T):T[]{requireValue(Array.isArray(x)&&x.length<=1000,'列表无效');return x.map(parse);}
function unique<T>(x:T[]):T[]{requireValue(new Set(x).size===x.length,'重复身份或引用');return x;}
function rev(x:unknown):number{requireValue(typeof x==='number'&&Number.isSafeInteger(x)&&x>0,'版本无效');return x;}
function enumeration<T extends string>(x:unknown, values:readonly T[]):T{requireValue(typeof x==='string'&&values.includes(x as T),'状态无效');return x as T;}
// A reference describes evidence; it does not authenticate an actor or prove the claim.
function evidence(x:unknown):string{const s=string(x);requireValue(/^local:[A-Za-z0-9_.-]+@[A-Za-z0-9_.-]+$/.test(s)||/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/(?:commit\/[a-f0-9]{40}|blob\/[a-f0-9]{40}\/[^\s]+|issues\/[1-9]\d*#issuecomment-[1-9]\d*)$/.test(s),'证据须引用确切版本或实际记录');return s;}
export function parsePlan(input:unknown):Plan{
    const v=object(input);requireValue(v.schema==='project-ai-sys/plan/1','计划格式不支持');
    const source=v.source===undefined?undefined:object(v.source);
    const baseline=enumeration(v.baseline,['candidate','approved'] as const);
    const approvalRef=v.approvalRef===undefined?undefined:evidence(v.approvalRef);
    requireValue(baseline!=='approved'||approvalRef,'正式计划缺少批准依据');
    const goals=list(v.goals,x=>{
        const g=object(x);
        const criteria=list(g.criteria,x=>{const c=object(x);return {id:id(c.id),revision:rev(c.revision),description:string(c.description)};});
        requireValue(criteria.length>0,'目标必须具有接受条件');unique(criteria.map(c=>c.id));
        const assessments=list(g.assessments,x=>{const a=object(x);const refs=unique(list(a.evidence,evidence));requireValue(refs.length>0,'评价缺少证据');return {id:id(a.id),criterionId:id(a.criterionId),revision:rev(a.revision),result:enumeration(a.result,['met','partial','not_met'] as const),assessor:string(a.assessor),evidence:refs,reason:string(a.reason)};});
        unique(assessments.map(a=>a.id));unique(assessments.map(a=>a.criterionId));
        for(const a of assessments){const c=criteria.find(c=>c.id===a.criterionId);requireValue(c&&a.revision<=c.revision,'评价指向未知条件或未来版本');}
        const a=g.acceptance===undefined?undefined:object(g.acceptance);
        const workRefs=unique(list(g.workRefs,string));
        for(const w of workRefs)requireValue(source?/^issue:[1-9]\d*$/.test(w):/^local:[A-Za-z0-9_.-]+$/.test(w),'工作引用与项目来源不匹配');
        return {id:id(g.id),title:string(g.title),expected:string(g.expected),criteria,dependsOn:unique(list(g.dependsOn,id)),workRefs,assessments,acceptance:a?{decisionRef:evidence(a.decisionRef),reviewIds:unique(list(a.reviewIds,id)),prerequisiteDecisions:a.prerequisiteDecisions===undefined?undefined:Object.fromEntries(Object.entries(object(a.prerequisiteDecisions)).map(([k,v])=>[id(k),evidence(v)]))}:undefined};
    });
    unique(goals.map(g=>g.id));const byId=new Map(goals.map(g=>[g.id,g]));
    const visited=new Set<string>();const visiting=new Set<string>();
    function visit(key:string){if(visited.has(key))return;requireValue(!visiting.has(key)&&byId.has(key),'目标依赖循环或断链');visiting.add(key);for(const d of byId.get(key)!.dependsOn)visit(d);visiting.delete(key);visited.add(key);}
    goals.forEach(g=>visit(g.id));const focus=unique(list(v.focus,id));for(const f of focus)requireValue(byId.has(f),'当前目标不存在');
    if(source)requireValue(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(string(source.repo)),'仓库来源无效');
    return {schema:'project-ai-sys/plan/1',projectId:id(v.projectId),name:string(v.name),purpose:string(v.purpose),scope:string(v.scope),owner:string(v.owner),constraints:list(v.constraints,string),baseline,approvalRef,source:source?{repo:string(source.repo),ref:string(source.ref)}:undefined,focus,goals};
}
export function goalStatus(goal:Goal):GoalStatus{
    const valid=goal.criteria.map(c=>goal.assessments.find(a=>a.criterionId===c.id&&a.revision===c.revision&&a.result==='met'));
    const allMet=valid.every(Boolean);
    if(!goal.acceptance)return allMet?'ready_for_decision':'conditions_pending';
    return allMet&&goal.acceptance.reviewIds.length===valid.length&&valid.every(a=>goal.acceptance!.reviewIds.includes(a!.id))?'accepted':'decision_outdated';
}
/** Dependencies gate acceptance, not exploratory work within existing authorization. */
export function projectProgress(plan:Plan){
    const byId=new Map(plan.goals.map(g=>[g.id,g]));
    const statuses=new Map<string,GoalStatus>();
    function effective(key:string):GoalStatus{const old=statuses.get(key);if(old)return old;const g=byId.get(key)!;const own=goalStatus(g);const state=own==='accepted'&&(g.dependsOn.some(d=>effective(d)!=='accepted'||g.acceptance?.prerequisiteDecisions?.[d]!==byId.get(d)?.acceptance?.decisionRef)||Object.keys(g.acceptance?.prerequisiteDecisions||{}).length!==g.dependsOn.length)?'decision_outdated':own;statuses.set(key,state);return state;}
    return plan.goals.map(g=>({id:g.id,focused:plan.focus.includes(g.id),status:effective(g.id),waitingFor:g.dependsOn.filter(d=>effective(d)!=='accepted'),unmet:g.criteria.filter(c=>!g.assessments.some(a=>a.criterionId===c.id&&a.revision===c.revision&&a.result==='met')).map(c=>c.id)}));
}
/** A revised condition cannot inherit a previous review by silently changing its text. */
export function checkPlanRevision(previous:Plan,next:Plan):void{
    requireValue(previous.projectId===next.projectId&&JSON.stringify(previous.source)===JSON.stringify(next.source),'项目身份变更需要显式迁移');
    for(const g of previous.goals){
        const n=next.goals.find(x=>x.id===g.id);requireValue(n,'移除目标需要显式迁移');
        for(const c of g.criteria){const nc=n.criteria.find(x=>x.id===c.id);requireValue(nc,'移除接受条件需要显式迁移');requireValue(nc.revision>=c.revision&&((nc.description===c.description&&n.expected===g.expected)||nc.revision>c.revision),'修改目标或接受条件必须更新版本');}
        for(const a of g.assessments){const same=n.assessments.find(x=>x.id===a.id);requireValue(!same||JSON.stringify(a)===JSON.stringify(same),'评价内容变化须使用新评价 ID');}
        if(g.acceptance&&n.acceptance?.decisionRef===g.acceptance.decisionRef)requireValue(JSON.stringify(g.acceptance)===JSON.stringify(n.acceptance),'重新接受须引用新决定');
    }
}
