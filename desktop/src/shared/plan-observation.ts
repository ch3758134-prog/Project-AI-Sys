import {parsePlan,checkPlanRevision} from './project-plan.ts';
import type {Plan} from './project-plan.ts';
export type PlanObservation={kind:'available';value:Plan}|{kind:'absent'}|{kind:'failed';reason:string};
export type PlanCache={value?:Plan;sha?:string;observedAt?:string;state:'available'|'absent'|'failed';reason?:string};
export function observePlan(previous:PlanCache|undefined,incoming:PlanObservation,repo:string,ref:string,sha:string,at:string):PlanCache{
    if(!repo||!ref||!/^[a-f0-9]{40}$/.test(sha)||!Number.isFinite(Date.parse(at)))throw Error('计划来源或观测版本无效');
    if(previous?.observedAt&&Date.parse(at)<Date.parse(previous.observedAt))return previous;
    const retained={value:previous?.value,sha:previous?.sha,observedAt:at};
    if(incoming.kind==='absent')return {...retained,state:'absent'};
    if(incoming.kind==='failed')return {...retained,state:'failed',reason:incoming.reason};
    try{
        const next=parsePlan(incoming.value);
        if(next.source?.repo!==repo||next.source.ref!==ref)throw Error('计划与登记仓库或管理分支不匹配');
        if(previous?.value){
            checkPlanRevision(previous.value,next);
            if(previous.sha===sha&&JSON.stringify(previous.value)!==JSON.stringify(next))throw Error('相同版本的计划内容不一致');
        }
        return {value:next,sha,observedAt:at,state:'available'};
    }catch(e){return {...retained,state:'failed',reason:String(e)};}
}
