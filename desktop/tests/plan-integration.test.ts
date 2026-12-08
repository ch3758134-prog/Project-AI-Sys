import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parsePlan} from '../src/shared/project-plan.ts';
import {observePlan} from '../src/shared/plan-observation.ts';
import {localWorkActions,validateLocalWork} from '../src/shared/local-work.ts';
import type {Item} from '../src/shared/workspace.ts';
const repo='owner/project',ref='main',sha='a'.repeat(40),nextSha='b'.repeat(40),at='2026-12-07T10:00:00Z',later='2026-12-07T11:00:00Z';
const raw={schema:'project-ai-sys/plan/1',projectId:'p',name:'项目',purpose:'目的',scope:'范围',owner:'负责人',constraints:[],baseline:'candidate',source:{repo,ref},focus:['g'],goals:[{id:'g',title:'目标',expected:'成果',criteria:[{id:'c',revision:1,description:'条件'}],dependsOn:[],workRefs:['issue:1'],assessments:[]}]};
const plan=parsePlan(raw),first=observePlan(undefined,{kind:'available',value:plan},repo,ref,sha,at);
test('a real plan retains its source revision; missing or failed reads preserve the prior value',()=>{
    assert.equal(first.sha,sha);
    for(const result of [{kind:'absent'} as const,{kind:'failed',reason:'offline'} as const]){
        const saved=observePlan(first,result,repo,ref,nextSha,later);
        assert.equal(saved.state,result.kind);assert.deepEqual(saved.value,plan);assert.equal(saved.sha,sha);
    }
    assert.equal(observePlan(undefined,{kind:'absent'},repo,ref,sha,at).value,undefined);
});
test('older cached observation cannot replace a newer one',()=>{
    const failed=observePlan(first,{kind:'failed',reason:'offline'},repo,ref,nextSha,later);
    assert.equal(observePlan(failed,{kind:'available',value:plan},repo,ref,sha,at),failed);
});
test('wrong source, same revision conflict and unsafe criterion edits do not replace the plan',()=>{
    const foreign=parsePlan({...raw,source:{repo:'other/repo',ref}});
    assert.equal(observePlan(first,{kind:'available',value:foreign},repo,ref,nextSha,later).state,'failed');
    const changed=parsePlan({...raw,purpose:'new'});
    assert.equal(observePlan(first,{kind:'available',value:changed},repo,ref,sha,later).state,'failed');
    const unsafe=parsePlan({...raw,goals:[{...raw.goals[0],criteria:[{id:'c',revision:1,description:'new'}]}]});
    const bad=observePlan(first,{kind:'available',value:unsafe},repo,ref,nextSha,later);
    assert.equal(bad.state,'failed');assert.deepEqual(bad.value,plan);
});
test('legitimate rolling revision updates without changing goal identity',()=>{
    const changed=parsePlan({...raw,goals:[{...raw.goals[0],criteria:[{id:'c',revision:2,description:'new'}]}]});
    const saved=observePlan(first,{kind:'available',value:changed},repo,ref,nextSha,later);
    assert.equal(saved.state,'available');assert.equal(saved.sha,nextSha);assert.equal(saved.value?.goals[0].criteria[0].revision,2);
});
const work:Item={id:'w',kind:'work',title:'任务',body:'原范围',status:'待开展',areaId:'',milestoneId:'',links:[],version:'',next:'',updated:at};
test('simple personal work may complete directly, formal work requires review',()=>{
    assert.doesNotThrow(()=>validateLocalWork({...work,status:'已完成'},work));
    assert.throws(()=>validateLocalWork({...work,status:'已完成',criteria:'原件核对'},work),/检查/);
    assert.throws(()=>validateLocalWork({...work,status:'已完成',milestoneId:'g'},work),/检查/);
    assert.doesNotThrow(()=>validateLocalWork({...work,status:'已完成',criteria:'原件核对',review:'已检查原件'},work));
});
test('completed work requires reopening before changing scope, criteria, linked evidence or review',()=>{
    const done={...work,status:'已完成',criteria:'原条件',review:'已检查'};
    assert.deepEqual(localWorkActions(done),['进行中']);
    for(const update of [{body:'new'},{criteria:'new'},{links:['e']},{review:'new'}])assert.throws(()=>validateLocalWork({...done,...update},done),/重新开展/);
    assert.throws(()=>validateLocalWork({...done,status:'等待'},done),/状态转换/);
    assert.doesNotThrow(()=>validateLocalWork({...done,status:'进行中'},done));
});
test('cancellation is explained and a remote record has no local state authority',()=>{
    assert.throws(()=>validateLocalWork({...work,status:'已取消'},work),/取消原因/);
    assert.doesNotThrow(()=>validateLocalWork({...work,status:'已取消',next:'不再需要'},work));
    const remote={...work,sourceKey:repo+':issue:1'};
    assert.deepEqual(localWorkActions(remote),[]);
    assert.throws(()=>validateLocalWork({...remote,status:'已完成'},remote),/权威来源/);
});
