import {test} from 'node:test';
import assert from 'node:assert/strict';
import {observeIssue,isActualWork,workFinished,workLabel,issueCoverage,emptyWorkMessage,newerObservation,ordinaryWorkActivity,frameworkEntry,frameworkEntryText,projectIndexChoices,refreshProjectSources,needsProjectSourceCheck,conflictingProjectEntry} from '../src/shared/project-assets.ts';
import {parseStructure,mergeStructure,structureIssueScopes} from '../src/shared/project-structure.ts';
import type {Item,Workspace} from '../src/shared/workspace.ts';
import type {RemoteSnapshot} from '../src/shared/types.ts';
const repo='owner/project',ref='main',sha='a'.repeat(40),at='2026-12-07T09:00:00Z';
const workspace:Workspace={schema:1,projectId:'p',description:'',archived:false,items:[]};
const snapshot=(coverage?:RemoteSnapshot['issueCoverage']):RemoteSnapshot=>({at,managementSha:sha,status:'',index:'',issues:[],engines:[],receipts:[],errors:[],issueCoverage:coverage});
const issue=(title:string,body:string,state='open')=>({number:6,title,body,state});
function record(title:string,body:string,state:'open'|'closed'='open'):Item{return {id:'w',kind:'work',title,body,status:'远端记录',areaId:'',milestoneId:'',links:[],version:'',next:'',updated:at,sourceKey:repo+':issue:6',remoteState:state};}
test('framework header is evidence of reported state, not completion or platform acceptance',()=>{
    const i=issue('[V1] 实际工作','assignment-id BS-FW-01 / worker BS-FW / status assigned / 优先级最高');
    assert.deepEqual(observeIssue(i),{kind:'work',responsibility:'BS-FW',reportedState:'assigned',platformState:'open'});
    assert.equal(workLabel(record(i.title,i.body)),'报告已分配');
    assert.equal(workFinished(record(i.title,i.body)),false);
    assert.equal(workLabel(record(i.title,i.body,'closed')),'远端已关闭');
});
test('unstructured issues remain actual work, control entry is separate, native assignees are retained',()=>{
    assert.equal(isActualWork(record('[CONTROL] 管理入口','# 研发控制入口')),false);
    assert.equal(isActualWork(record('历史研究：查证史料','待核对')),true);
    assert.equal(observeIssue({...issue('ordinary','description'),assignees:['researcher']}).responsibility,'researcher');
    assert.equal(workLabel({...record('note','text'),kind:'knowledge',status:'已记录'}),'已记录');
});
test('unknown or partial observation never reports empty project as fact',()=>{
    assert.equal(issueCoverage(snapshot()),'unknown');
    assert.match(emptyWorkMessage(workspace,snapshot('partial'),repo,false),/尚未完整核对/);
    assert.match(emptyWorkMessage(workspace,snapshot('complete'),repo,false),/本次已核对/);
    assert.equal(emptyWorkMessage(workspace,null,'',false),'尚未建立工作');
});
test('older cache cannot supersede newer observation',()=>{
    assert.equal(newerObservation(at,'2026-12-06T09:00:00Z'),false);
    assert.equal(newerObservation(at,at),true);
});
const raw={schema:'project-ai-sys/structure/1',repo,managementRef:ref,nodes:[{id:'research',title:'研究',issues:[6,6],documents:['docs/report.md']},{id:'design',title:'设计',parent:'research',issues:[6],documents:[]}]};
test('shared structure is independent of summaries and maps exact same-repository issues',()=>{
    const s=parseStructure(raw,repo,ref);
    assert.deepEqual(s.nodes[0].issues,[6]);
    assert.deepEqual(structureIssueScopes(s,repo,'https://github.com/'+repo+'/issues/6'),['research','design']);
    assert.deepEqual(structureIssueScopes(s,repo,'https://github.com/other/project/issues/6'),[]);
    assert.deepEqual(structureIssueScopes(s,repo,'https://github.com/'+repo+'/issues/06'),[]);
});
test('invalid paths, foreign identity, duplicated IDs, cycles and dangling parents are rejected',()=>{
    assert.throws(()=>parseStructure(raw,'other/project',ref));
    for(const bad of ['../secret','a/.git/config','a\\b','/absolute'])assert.throws(()=>parseStructure({...raw,nodes:[{...raw.nodes[0],documents:[bad]}]},repo,ref));
    assert.throws(()=>parseStructure({...raw,nodes:[raw.nodes[0],raw.nodes[0]]},repo,ref));
    assert.throws(()=>parseStructure({...raw,nodes:[{...raw.nodes[0],parent:'design'},raw.nodes[1]]},repo,ref));
    assert.throws(()=>parseStructure({...raw,nodes:[raw.nodes[1]]},repo,ref));
});
test('stable scope IDs survive renames and reject unsafe removal',()=>{
    const previous={value:parseStructure(raw,repo,ref),sha,observedAt:at};
    const changed={value:parseStructure({...raw,nodes:[{...raw.nodes[0],title:'新版名称'},raw.nodes[1]]},repo,ref),sha:'b'.repeat(40),observedAt:'2026-12-07T10:00:00Z'};
    assert.equal(mergeStructure(previous,changed).value.nodes[0].id,'research');
    assert.equal(mergeStructure(changed,previous),changed);
    assert.throws(()=>mergeStructure(previous,{...changed,value:parseStructure({...raw,nodes:[raw.nodes[0]]},repo,ref)}),/迁移/);
});

test('ordinary work activity keeps existing local and remote work without inventing formal acceptance',()=>{
 const open=record('实际远端工作','尚需检查'),closed={...record('已关闭原件','', 'closed'),id:'closed'};
 const local={...record('本地正在研究',''),id:'local',sourceKey:undefined,status:'进行中',next:'查阅实际材料'};
 const control={...record('[CONTROL] 控制入口',''),id:'control'};
 const done={...local,id:'done',status:'已完成'};
 const w={...workspace,items:[open,closed,local,control,done]};
 assert.deepEqual(ordinaryWorkActivity(w).map(x=>x.id),['local','w']);
 assert.deepEqual(ordinaryWorkActivity({...w,archived:true}),[]);
 assert.equal(workLabel(open),'远端开放');assert.equal(w.items.length,5);
});

test('project framework pin is observed only from actual entry and conflicts remain unresolved',()=>{
 const x='a'.repeat(40),y='b'.repeat(40),root='https://github.com/ch3758134-prog/Project-AI-Sys/';
 const s={...snapshot('complete'),indexPath:'docs/INDEX.md',documents:[{path:'AGENTS.md',title:'入口',text:'框架：'+root+'tree/'+x+'；[规范]('+root+'blob/'+x+'/AGENTS.md)'},{path:'docs/OLD.md',title:'历史',text:root+'tree/'+y}]};
 assert.deepEqual(frameworkEntry(s,'docs/INDEX.md'),{kind:'pinned',refs:[x]});
 assert.match(frameworkEntryText(s,'docs/INDEX.md'),/不得用最新 main 替代/);
 assert.equal(frameworkEntry(s,'docs/INDEX.md',true).kind,'historical');
 s.documents[0].text+='\n历史：'+root+'tree/'+y;
 assert.equal(frameworkEntry(s,'docs/INDEX.md').kind,'conflict');
 assert.match(frameworkEntryText(s,'docs/INDEX.md'),/不自动选择/);
 s.documents[0].text=root+'tree/main';
 assert.equal(frameworkEntry(s,'docs/INDEX.md').kind,'unknown');
 assert.equal(frameworkEntry(undefined,'').kind,'unobserved');
 assert.deepEqual(frameworkEntry({...s,indexPath:'AGENTS.md',index:root+'blob/'+x+'/AGENTS.md'},'AGENTS.md'),{kind:'pinned',refs:[x]});
});

test('actual nested project entry choices precede conventional names without inventing missing files',()=>{
 const files=['docs/project-management/current/PROJECT_MANAGEMENT.json','docs/project-management/current/README.md','docs/INDEX.md','README.md','other/PROJECT_VIEW.json'].map(path=>({path}));
 assert.deepEqual(projectIndexChoices(files),['docs/project-management/current/README.md','docs/INDEX.md','README.md']);
 assert.deepEqual(projectIndexChoices([{path:'src/main.c'}]),[]);
});
test('global refresh obtains ordinary knowledge independently of management and preserves cache when actual source fails',async()=>{
 const s=snapshot('complete'),calls:string[]=[];
 const a=await refreshProjectSources({managementRead:async()=>{calls.push('management');throw Error('auth failed');},snapshot:async()=>{calls.push('snapshot');return s;},importWorkspace:async()=>{calls.push('import');return workspace;}},'p');
 assert.deepEqual(calls,['management','snapshot','import']);assert.equal(a.workspace,workspace);assert.equal(a.sources.snapshot,s);assert.equal(a.sources.failed,false);assert.match(a.managementError||'',/auth failed/);
 calls.length=0;
 const b=await refreshProjectSources({managementRead:async()=>({state:'missing'}),snapshot:async()=>{calls.push('snapshot');throw Error('network');},importWorkspace:async()=>{calls.push('import');return workspace;}},'p');
 assert.deepEqual(calls,['snapshot']);assert.equal(b.management?.state,'missing');assert.equal(b.sources.failed,true);assert.equal(b.workspace,undefined);assert.match(b.sources.notices[0],/network/);
});

test('existing project gets an actual source check for legacy or unresolved observations, not repeated prompts for a known candidate',()=>{
 const s=snapshot('complete'),fresh={...s,indexPath:'docs/INDEX.md'};
 const available={state:'available' as const,observedAt:at},missing={state:'missing' as const};
 assert.equal(needsProjectSourceCheck('docs/INDEX.md',s,available),true);
 assert.equal(needsProjectSourceCheck('docs/INDEX.md',fresh,available),false);
 assert.equal(needsProjectSourceCheck('project/INDEX.md',fresh,available),true);
 assert.equal(needsProjectSourceCheck('docs/INDEX.md',fresh,missing),true);
 assert.equal(needsProjectSourceCheck('docs/INDEX.md',{...fresh,entryAlternatives:['project/INDEX.md']},{state:'failed'}),false);
});


test('a literal declared framework ref must agree with entry links; old entry observations are historical',()=>{
 const x='a'.repeat(40),y='b'.repeat(40),entry='- 框架：ch3758134-prog/Project-AI-Sys\n- 框架 ref：'+x;
 const s={...snapshot('complete'),indexPath:'deep/README.md',documents:[{path:'AGENTS.md',title:'入口',text:entry}]};
 assert.deepEqual(frameworkEntry(s,'deep/README.md'),{kind:'pinned',refs:[x]});
 s.documents[0].text+='\n框架入口：https://github.com/ch3758134-prog/Project-AI-Sys/blob/'+y+'/AGENTS.md';
 assert.equal(frameworkEntry(s,'deep/README.md').kind,'conflict');
 assert.equal(frameworkEntry(s,'other/README.md').kind,'historical');
 assert.equal(frameworkEntry({...s,indexPath:undefined},'deep/README.md').kind,'historical');
});


test('duplicate registered project entry is rejected by identical source and directory, preserving distinct local identities',()=>{
 const origin={id:'legacy',repo:'owner/project',managementRef:'main'};
 const records=[{id:'active',name:'实际项目',repo:'Owner/Project',managementRef:'main',index:'project/INDEX.md'},{id:'legacy',name:'旧入口',repo:'owner/project',managementRef:'main',index:'docs/INDEX.md'}];
 assert.equal(conflictingProjectEntry(origin,'project/README.md',records)?.id,'active');
 assert.equal(conflictingProjectEntry(origin,'docs/README.md',records),undefined);
 assert.equal(conflictingProjectEntry(origin,'project/README.md',[{...records[0],managementRef:'R1'}]),undefined);
 assert.equal(conflictingProjectEntry(origin,'project/README.md',[{...records[0],repo:'other/repo'}]),undefined);
 assert.equal(conflictingProjectEntry({...origin,id:'active'},'project/INDEX.md',records),undefined);
});
