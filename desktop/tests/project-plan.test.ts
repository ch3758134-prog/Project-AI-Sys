import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parsePlan,goalStatus,projectProgress,checkPlanRevision} from '../src/shared/project-plan.ts';
const ref='https://github.com/a/b/commit/'+'a'.repeat(40);
const criterion={id:'c1',revision:1,description:'实际成果符合要求'};
const review={id:'r1',criterionId:'c1',revision:1,result:'met',assessor:'负责人',reason:'已核对',evidence:[ref]};
const goal={id:'g1',title:'目标一',expected:'实际结果',criteria:[criterion],dependsOn:[],workRefs:['issue:1'],assessments:[]};
const next={...goal,id:'g2',dependsOn:['g1']};
const raw={schema:'project-ai-sys/plan/1',projectId:'p',name:'项目',purpose:'目标',scope:'范围',owner:'负责人',constraints:[],baseline:'candidate',source:{repo:'a/b',ref:'main'},focus:['g1'],goals:[goal,next]};
test('a candidate plan exposes unmet conditions and dependencies without inventing task progress',()=>{
    const p=parsePlan(raw);assert.equal(projectProgress(p)[0].status,'conditions_pending');assert.deepEqual(projectProgress(p)[1].waitingFor,['g1']);
});
test('meeting all criteria does not itself accept a goal',()=>{
    const p=parsePlan({...raw,goals:[{...goal,assessments:[review]},next]});assert.equal(goalStatus(p.goals[0]),'ready_for_decision');assert.deepEqual(projectProgress(p)[1].waitingFor,['g1']);
});
test('explicit decision binds exact evaluations; a changed review invalidates the decision',()=>{
    const g={...goal,assessments:[review],acceptance:{decisionRef:ref,reviewIds:['r1']}};
    const p=parsePlan({...raw,goals:[g,next]});assert.equal(goalStatus(p.goals[0]),'accepted');assert.deepEqual(projectProgress(p)[1].waitingFor,[]);
    assert.equal(goalStatus(parsePlan({...raw,goals:[{...g,assessments:[{...review,id:'r2'}]},next]}).goals[0]),'decision_outdated');
});
test('revised criteria require new reviews and explicit revision changes',()=>{
    const g={...goal,assessments:[review],acceptance:{decisionRef:ref,reviewIds:['r1']}};
    const p=parsePlan({...raw,goals:[g,next]});
    const updated=parsePlan({...raw,goals:[{...g,criteria:[{...criterion,revision:2,description:'新增实测条件'}]},next]});
    checkPlanRevision(p,updated);assert.equal(goalStatus(updated.goals[0]),'decision_outdated');
    assert.throws(()=>checkPlanRevision(p,parsePlan({...raw,goals:[{...g,criteria:[{...criterion,description:'降低标准'}]},next]})),/版本/);
});
test('invalid dependencies, foreign work references and unsupported approvals fail',()=>{
    assert.throws(()=>parsePlan({...raw,goals:[{...goal,dependsOn:['g2']},next]}),/循环/);
    assert.throws(()=>parsePlan({...raw,goals:[{...goal,workRefs:['local:w']},next]}),/来源/);
    assert.throws(()=>parsePlan({...raw,baseline:'approved'}),/批准/);
    assert.throws(()=>parsePlan({...raw,goals:[{...goal,assessments:[{...review,evidence:[]}]},next]}),/证据/);
});
test('local projects use the same plan without a repository',()=>{
    const p=parsePlan({...raw,source:undefined,goals:[{...goal,workRefs:['local:w']},{...next,workRefs:[]} ]});assert.equal(p.goals[0].workRefs[0],'local:w');
});
test('accepted downstream goal must be reviewed again if a prerequisite loses acceptance',()=>{
    const accepted={...goal,assessments:[review],acceptance:{decisionRef:ref,reviewIds:['r1']}};
    const p=parsePlan({...raw,goals:[{...accepted,criteria:[{...criterion,revision:2}]},{...accepted,id:'g2',dependsOn:['g1']}]});
    assert.equal(projectProgress(p)[1].status,'decision_outdated');
});
test('review identity cannot be reused to silently change evidence or conclusion',()=>{
    const p=parsePlan({...raw,goals:[{...goal,assessments:[review]},next]});
    const q=parsePlan({...raw,goals:[{...goal,assessments:[{...review,reason:'不同的评价'}]},next]});
    assert.throws(()=>checkPlanRevision(p,q),/新评价/);
});
test('new upstream acceptance does not automatically restore a dependent acceptance',()=>{
    const accepted={...goal,assessments:[review],acceptance:{decisionRef:ref,reviewIds:['r1']}};
    const dependent={...accepted,id:'g2',dependsOn:['g1'],acceptance:{...accepted.acceptance,prerequisiteDecisions:{g1:ref}}};
    assert.equal(projectProgress(parsePlan({...raw,goals:[accepted,dependent]}))[1].status,'accepted');
    const renewed={...accepted,acceptance:{...accepted.acceptance,decisionRef:ref.replace(/a{40}$/,'b'.repeat(40))}};
    assert.equal(projectProgress(parsePlan({...raw,goals:[renewed,dependent]}))[1].status,'decision_outdated');
});
