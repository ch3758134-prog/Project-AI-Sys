import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyLocalPlan} from '../src/shared/local-plan.ts';
import type {LocalPlan,PlanCommand} from '../src/shared/local-plan.ts';
import type {Item} from '../src/shared/workspace.ts';
import {projectProgress} from '../src/shared/project-plan.ts';

const work:Item={id:'w',kind:'work',title:'研究工作',body:'实际研究结果',status:'已完成',areaId:'',milestoneId:'',links:[],version:'v1',next:'',updated:'2026-12-07T10:00:00Z'};
const ctx={projectId:'p',name:'本地项目',items:[work],at:'2026-12-07T10:00:00Z'};
function run(p:LocalPlan|undefined,cmd:PlanCommand,items=ctx.items){return applyLocalPlan(p,p?.revision||0,cmd,{...ctx,items,eventId:'event-'+((p?.revision||0)+1)});}
const define={kind:'define',purpose:'形成研究报告',scope:'调查与分析',owner:'本人',constraints:[]} as const;
const add={kind:'goal',title:'专题研究',expected:'可靠结论',criteria:[{description:'核对证据'}],dependsOn:[],workIds:['w']} as const;
function draft(){let p=run(undefined,{...define,constraints:[]});p=run(p,{...add,criteria:[...add.criteria],dependsOn:[],workIds:['w']});return run(p,{kind:'focus',ids:[p.value.goals[0].id]});}
function active(){return run(draft(),{kind:'lifecycle',target:'active',reason:'确认开展'});}
function reviewed(p:LocalPlan){const g=p.value.goals[0];return run(p,{kind:'review',goalId:g.id,criterionId:g.criteria[0].id,result:'met',itemId:'w',reason:'核对原始记录'});}
function accepted(){const p=reviewed(active());return run(p,{kind:'accept',goalId:p.value.goals[0].id,reason:'接受成果'});}
test('local project cannot start without goals and focus, then can start with a real local work',()=>{
    const p=run(undefined,{...define,constraints:[]});
    assert.throws(()=>run(p,{kind:'lifecycle',target:'active',reason:'开展'}),/目标/);
    const a=active();assert.equal(a.lifecycle,'active');assert.equal(a.value.baseline,'approved');assert.deepEqual(a.value.goals[0].workRefs,['local:w']);
});
test('completion needs evaluation and explicit acceptance rather than closed work',()=>{
    const p=active(),g=p.value.goals[0];
    assert.throws(()=>run(p,{kind:'accept',goalId:g.id,reason:'接受'}),/条件/);
    const r=reviewed(p);assert.equal(projectProgress(r.value)[0].status,'ready_for_decision');
    assert.throws(()=>run(r,{kind:'lifecycle',target:'ended',outcome:'completed',reason:'结束'}),/未接受/);
    const a=accepted();assert.equal(projectProgress(a.value)[0].status,'accepted');
    assert.equal(run(a,{kind:'lifecycle',target:'ended',outcome:'completed',reason:'目标达成'}).outcome,'completed');
});
test('evaluation stores the exact record snapshot and past evaluation is retained',()=>{
    const r=reviewed(active());const event=r.events.at(-1)!;
    assert.equal(event.record?.body,'实际研究结果');
    const changed={...work,body:'另一版本',version:'v2'};
    const g=r.value.goals[0],n=run(r,{kind:'review',goalId:g.id,criterionId:g.criteria[0].id,result:'partial',itemId:'w',reason:'补充证据'},[changed]);
    assert.equal(n.events.find(e=>e.id===event.id)?.record?.version,'v1');
    assert.equal(n.events.at(-1)?.before?.goals[0].assessments[0].result,'met');
    assert.equal(projectProgress(n.value)[0].status,'conditions_pending');
});
test('changing conditions invalidates acceptance while preserving prior plan',()=>{
    const a=accepted(),g=a.value.goals[0];
    const n=run(a,{kind:'goal',id:g.id,title:g.title,expected:g.expected,criteria:[{id:g.criteria[0].id,description:'新增独立检查'}],dependsOn:[],workIds:['w']});
    assert.equal(n.value.goals[0].criteria[0].revision,2);
    assert.equal(projectProgress(n.value)[0].status,'decision_outdated');
    assert.equal(n.events.at(-1)?.before?.goals[0].criteria[0].revision,1);
});
test('stale revision and foreign work are rejected',()=>{
    const p=draft();
    assert.throws(()=>applyLocalPlan(p,1,{kind:'focus',ids:[]},{...ctx,eventId:'new'}),/计划已变化/);
    assert.throws(()=>run(p,{...add,criteria:[...add.criteria],dependsOn:[],workIds:['foreign']}),/关联工作/);
});
test('changing project definition pauses active project and invalidates old criteria',()=>{
    const p=accepted();const n=run(p,{...define,scope:'新的范围',constraints:[]});
    assert.equal(n.lifecycle,'paused');assert.equal(n.value.baseline,'candidate');assert.equal(projectProgress(n.value)[0].status,'decision_outdated');
});
test('termination is distinct from completion; ended and archived projects must recover',()=>{
    const p=active(),n=run(p,{kind:'lifecycle',target:'ended',outcome:'terminated',reason:'负责人停止'});
    assert.equal(n.outcome,'terminated');assert.throws(()=>run(n,{kind:'focus',ids:[]}),/先恢复/);
    const archived=run(n,{kind:'lifecycle',target:'archived',reason:'归档'});assert.equal(archived.lifecycle,'archived');
    const restored=run(archived,{kind:'lifecycle',target:'ended',reason:'恢复档案'});assert.equal(restored.outcome,'terminated');
    assert.equal(run(restored,{kind:'lifecycle',target:'active',reason:'恢复研发'}).outcome,undefined);
});
