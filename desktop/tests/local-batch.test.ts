import {test} from 'node:test';
import assert from 'node:assert/strict';
import {append,replay,sameHistory,workValid} from '../src/shared/management.ts';
import type {Command,Entry} from '../src/shared/management.ts';
import {appendLocalCompound,startLocalJournal} from '../src/shared/local-batch.ts';
import type {LocalProjectSetup} from '../src/shared/local-batch.ts';
const project={id:'local',name:'研究',repo:''};
const setup:LocalProjectSetup={definition:{kind:'define',purpose:'实际调查',scope:'资料范围',success:'形成报告',owner:'本人',constraints:''},goal:{kind:'goal',title:'阶段成果',expected:'报告原件',conditions:['可阅读且有依据'],dependsOn:[]}};
const factory=()=>{let i=0;return (command:Command):Entry=>({id:'e'+(++i),at:'2026-12-08T00:00:00.000Z',actor:{name:'本地负责人',role:'owner'},command});};
function fixture(){const event=factory(),j=startLocalJournal(project,setup,event),goal=replay(j).goals[0];return {event,j,goal};}
const work=(goalId:string):Extract<Command,{kind:'work'}>=>({kind:'work',title:'实际研究',goalId,requirements:'阅读原始资料',expected:'总结',completion:'完成检查',dependsOn:[]});
test('one explicit local initialization replays definition, goal and start without inventing acceptance',()=>{
    const {j,goal}=fixture(),s=replay(j);assert.equal(j.entries.length,3);assert.equal(s.lifecycle,'active');assert.deepEqual(s.focus,[goal.id]);assert.equal(goal.acceptance,undefined);assert.equal(s.works.length,0);assert.throws(()=>startLocalJournal({...project,repo:'a/b'},setup,factory()));
});
test('local work creation and start uses the original work event identity',()=>{
    const {j,goal,event}=fixture(),e=event(work(goal.id)),next=appendLocalCompound(j,3,e,'start',event),w=replay(next).works[0];
    assert.equal(w.id,e.id);assert.equal(w.state,'active');assert.equal(w.responsible,'本人');assert.equal(w.boundary,'阅读原始资料');assert.ok(sameHistory(j,next));assert.equal(j.entries.length,3);
});
test('explicit submit and accept keeps real evidence and both journal events',()=>{
    const {j,goal,event}=fixture(),e=event(work(goal.id)),active=appendLocalCompound(j,3,e,'start',event),submit=event({kind:'transition',id:e.id,action:'submit',note:'已经阅读并检查实际报告',reference:'本地报告原件',version:'V1'}),next=appendLocalCompound(active,5,submit,'accept',event),s=replay(next),w=s.works[0];
    assert.equal(w.submission?.id,submit.id);assert.equal(w.submission?.version,'V1');assert.equal(w.state,'accepted');assert.ok(workValid(s,w));assert.equal(s.goals[0].acceptance,undefined);assert.equal(next.entries.length,7);assert.ok(sameHistory(active,next));
});
test('invalid dependency and paused project leave original journal unchanged',()=>{
    const {j,goal,event}=fixture(),blocked=event(work(goal.id)),planned=append(j,3,blocked),original=JSON.stringify(planned);
    assert.throws(()=>appendLocalCompound(planned,4,event({...work(goal.id),dependsOn:[blocked.id]}),'start',event),/前置工作/);assert.equal(JSON.stringify(planned),original);
    const paused=append(planned,4,event({kind:'lifecycle',target:'paused',note:'等待'}));assert.throws(()=>appendLocalCompound(paused,5,event(work(goal.id)),'start',event),/未正式开展/);
});
test('shared, stale and evidence-free compound commands are rejected',()=>{
    const {j,goal,event}=fixture(),e=event(work(goal.id));assert.throws(()=>appendLocalCompound({...j,source:{repo:'a/b',ref:'main'}},3,e,'start',event),/本地负责人/);assert.throws(()=>appendLocalCompound(j,2,e,'start',event),/已变化/);
    const active=appendLocalCompound(j,3,e,'start',event);assert.throws(()=>appendLocalCompound(active,5,event({kind:'transition',id:e.id,action:'submit',note:'没有依据'}),'accept',event));assert.equal(replay(active).works[0].state,'active');
});
