import {test} from 'node:test';
import assert from 'node:assert/strict';
import {append,replay,parseJournal,goalValid,workValid,sameHistory,workStatus,acceptanceIssues} from '../src/shared/management.ts';
import type {Command,Journal,Role} from '../src/shared/management.ts';
import {currentPriorities,missingDependencies,observedWorkFocus,workReadiness,dependencyFrontier,unresolvedDependencyRoots} from '../src/shared/continuity.ts';
import {resultHistory,submissionStatus} from '../src/shared/result-history.ts';
import {recoveryText,portableRecoveryText,objectDiscussionText,ordinaryWorkDiscussionText} from '../src/shared/recovery-text.ts';
import {changeChats,emptyChats,parseChats,routedChat} from '../src/shared/chat-routing.ts';
import type {Chats,ChatCommand} from '../src/shared/chat-routing.ts';

const at='2026-12-07T00:00:00Z',url='https://github.com/owner/project/blob/'+'a'.repeat(40)+'/report.md';
function act(j:Journal,command:Command,role:Role='owner',name='负责人',eventId='e'+(j.entries.length+1)){return append(j,j.entries.length,{id:eventId,at,actor:{role,name},command});}
function setup(shared=false,start=true){
 let j:Journal={schema:'project-ai-sys/management/1',projectId:'project',name:'项目',source:shared?{repo:'owner/project',ref:'management'}:undefined,entries:[]};
 j=act(j,{kind:'define',purpose:'完成研究',scope:'离线研究',success:'核实结论',owner:'负责人',constraints:'禁止扩大授权'});
 j=act(j,{kind:'goal',title:'目标',expected:'可靠结论',conditions:['核实原件'],dependsOn:[]},'manager','MGR','g');
 if(start)j=act(j,{kind:'lifecycle',target:'active',note:'开展'});
 j=act(j,{kind:'work',title:'调查原件',goalId:'g',requirements:'调查',expected:'结论',completion:'检查原件',dependsOn:[]},'manager','MGR','w');
 return act(j,{kind:'assign',id:'w',responsible:'FW',boundary:'仅离线调查',start},'manager','MGR');
}
function enable(j:Journal){return act(j,{kind:'enablePlanning',note:'明确采用扩展'});}
const report:Command={kind:'checkpoint',id:'w',finding:'已发现实际证据',gap:'缺少独立核对',next:'核对原件',reference:url,version:'a'.repeat(40)};
function acceptWork(j:Journal){j=act(j,{kind:'transition',id:'w',action:'submit',note:'候选',reference:url,version:'v1'},'worker','FW');return act(j,{kind:'transition',id:'w',action:'reviewAccept',note:'已检查'},'manager','MGR');}
test('portable work keeps scope and decisions ahead of definition without local chat metadata',()=>{
 let j=act(setup(true),{kind:'decision',title:'执行环境',note:'允许按分配在本机开展'},'manager','MGR','environment');
 j=act(j,{kind:'resolve',id:'environment',approved:true,note:'按现行分配执行'});
 const s=replay(j),c={project:'项目',entry:'管理入口',repositoryEntry:'https://github.com/owner/project',workId:'w',role:'FW',manager:false,observation:'available' as const,generation:7,previous:'本机私有交接 session ID: hidden'};
 const packet=portableRecoveryText(s,c,'已同步的下一项');
 assert.ok(packet.includes('仅离线调查')&&packet.includes('按现行分配执行')&&packet.includes('禁止扩大授权'));
 assert.ok(packet.indexOf('仅离线调查')<packet.indexOf('按现行分配执行')&&packet.indexOf('按现行分配执行')<packet.indexOf('禁止扩大授权'));
 assert.match(packet,/已同步的下一项/);assert.doesNotMatch(packet,/hidden|本机私有交接|第 7 代/);
 const stale=portableRecoveryText(s,{...c,observation:'failed',managementError:'private-path'},'已同步的下一项');
 assert.match(stale,/历史指定工作/);assert.doesNotMatch(stale,/已同步的下一项|private-path/);
 assert.doesNotMatch(portableRecoveryText(s,{...c,role:'OTHER'}),/仅离线调查/);
 assert.match(recoveryText(s,c),/本机私有交接/);
});
test('legacy journal still replays and completes without planning events',()=>{
 let j=acceptWork(setup(true));assert.equal(replay(j).planning,undefined);
 j=act(j,{kind:'evaluate',goalId:'g',condition:0,workId:'w',result:'met',note:'核对'},'manager','MGR');j=act(j,{kind:'acceptGoal',id:'g',note:'接受'});
 assert.equal(goalValid(replay(parseJournal(JSON.parse(JSON.stringify(j)))),replay(j).goals[0]),true);
});
test('planning requires owner opt-in, and observations require current assignment',()=>{
 const j=setup(true);assert.throws(()=>act(j,report,'worker','FW'),/尚未启用/);assert.throws(()=>act(j,{kind:'enablePlanning',note:'自行启用'},'manager','MGR'),/负责人/);
 const n=enable(j);assert.throws(()=>act(n,report,'worker','APP'),/未被分配/);assert.throws(()=>enable(n),/已启用/);
 let draft=enable(setup(false,false));draft=act(draft,{kind:'transition',id:'w',action:'block',note:'等待'},'worker','FW');assert.throws(()=>act(draft,report,'worker','FW'),/尚未开展/);
});
test('checkpoint evidence is paired and immutable, never implicitly accepted',()=>{
 const j=enable(setup(true));assert.throws(()=>act(j,{...report,reference:'https://github.com/owner/project/blob/main/report.md'},'worker','FW'),/确切/);
 assert.throws(()=>act(j,{...report,version:undefined},'worker','FW'),/同时提供/);
 const n=act(j,report,'worker','FW');const s=replay(n);assert.equal(s.works[0].progress?.reference,url);assert.equal(s.works[0].state,'active');assert.equal(workValid(s,s.works[0]),false);
 assert.throws(()=>act(n,{kind:'evaluate',goalId:'g',condition:0,workId:'w',result:'met',note:'过早'},'manager','MGR'),/已接受/);
});
test('rolling priorities do not grant authorization, and closed work exits the current list',()=>{
 let j=enable(setup());j=act(j,{kind:'work',title:'后续工作',goalId:'g',requirements:'后续',expected:'报告',completion:'审查',dependsOn:['w']},'manager','MGR','w2');
 assert.throws(()=>act(j,{kind:'priorities',ids:['w2'],note:'专项排序'},'worker','FW'),/管理权限/);
 j=act(j,{kind:'priorities',ids:['w2','w'],note:'先关注差距'},'manager','MGR');
 const s=replay(j);assert.deepEqual(currentPriorities(s).map(w=>w.id),['w2','w']);assert.deepEqual(missingDependencies(s,s.works[1],workValid).map(w=>w.id),['w']);assert.throws(()=>act(j,{kind:'assign',id:'w2',responsible:'FW',boundary:'研究',start:true},'manager','MGR'),/前置/);
 j=acceptWork(j);assert.deepEqual(currentPriorities(replay(j)).map(w=>w.id),['w2']);assert.throws(()=>act(j,{kind:'priorities',ids:['w'],note:'已结束'}),/尚未结束/);
});
test('work revision retains historical checkpoint but revokes current progress and authority',()=>{
 const j=act(enable(setup()),report,'worker','FW');const n=act(j,{kind:'reviseWork',id:'w',requirements:'新调查',expected:'新结论',completion:'新检查',dependsOn:[],note:'新认识'},'manager','MGR');
 assert.equal(replay(n).works[0].progress,undefined);assert.equal(replay(n).works[0].responsible,'');assert.equal(sameHistory(j,n),true);assert.throws(()=>act(n,report,'worker','FW'),/当前工作/);
 const next=act(n,{kind:'assign',id:'w',responsible:'APP',boundary:'新的授权',start:true},'manager','MGR');assert.throws(()=>act(next,report,'worker','FW'),/未被分配/);
});
test('recovery packet contains actual role work, versions and stale observation warning',()=>{
 let j=act(enable(setup(true)),report,'worker','FW');j=act(j,{kind:'work',title:'其他专项工作',goalId:'g',requirements:'另外研究',expected:'报告',completion:'检查',dependsOn:[]},'manager','MGR','w2');j=act(j,{kind:'assign',id:'w2',responsible:'APP',boundary:'其他专项授权',start:true},'manager','MGR');
 const text=recoveryText(replay(j),{project:'项目',entry:'实际管理入口',revision:j.entries.length,observation:'failed',role:'FW',manager:false,generation:2});
 assert.match(text,/刷新失败/);assert.match(text,/仅离线调查/);assert.match(text,/缺少独立核对/);assert.match(text,/不等于验收/);assert.ok(text.includes(url));assert.ok(!text.includes('其他专项授权'));
 const manager=recoveryText(replay(j),{project:'项目',entry:'实际管理入口',observation:'available',role:'MGR',manager:true});assert.match(manager,/其他专项授权/);
});
test('branch promotion keeps the former chat and the original branch source',()=>{
 const a='https://chatgpt.com/c/aaaaaaaa-1111',b='https://chatgpt.com/c/bbbbbbbb-2222';
 function chat(j:Chats,c:ChatCommand){return changeChats(j,j.revision,c,'v'+(j.revision+1),at);}
 let j=chat(emptyChats(),{kind:'bind',id:'MGR',title:'管理',url:a,note:'',manager:true});j=chat(j,{kind:'branch',id:'MGR',url:b,note:'探索方案'});
 assert.throws(()=>chat(j,{kind:'promote',id:'MGR',branchId:'v2',note:'接替',handoff:''}));
 j=chat(j,{kind:'promote',id:'MGR',branchId:'v2',note:'接替',handoff:'交接完成'});const n=parseChats(JSON.parse(JSON.stringify(j)));
 assert.equal(routedChat(n)?.url,b);assert.equal(n.roles[0].history[0].url,a);assert.equal(n.roles[0].branches.length,0);assert.deepEqual(n.roles[0].current?.promotedFrom,{parent:'v1',note:'探索方案',at});
});

test('object discussion retains exact evidence and does not require a work item',()=>{
 const context=objectDiscussionText({project:'实际项目',title:'研究原件',entry:'https://github.com/owner/project/blob/management/INDEX.md',source:url,revision:'a'.repeat(40),location:'report.md : 26'});
 assert.ok(context.includes(url));assert.match(context,/已定位版本：a{40}/);assert.match(context,/report.md : 26/);assert.match(context,/不是新的实施授权/);assert.match(context,/不要求先创建工作条目/);
 const local=objectDiscussionText({project:'本地项目',title:'local.c',local:true,references:Array.from({length:10},(_,i)=>({title:'参考'+i,url:url+'#L'+(i+1)}))});
 assert.match(local,/不一定能访问原件/);assert.match(local,/参考7/);assert.doesNotMatch(local,/参考8/);assert.doesNotMatch(local,/已定位版本/);
});

test('general shared project recovery is a concise index; focused work retains the actual full contract',()=>{
 let j=setup(true);
 for(let i=0;i<12;i++){const id='more-'+i;j=act(j,{kind:'work',title:'额外工作'+i,goalId:'g',requirements:'实际工作说明'.repeat(240),expected:'成果',completion:'真实检查',dependsOn:[]},'manager','MGR',id);j=act(j,{kind:'assign',id,responsible:'MGR',boundary:'具体实施限制',start:true},'manager','MGR');}
 const c={project:'项目',entry:'管理入口',knowledgeEntry:'知识入口',observedSha:'a'.repeat(40),observation:'available' as const,role:'MGR',manager:true};
 const full=recoveryText(replay(j),c),brief=recoveryText(replay(j),{...c,compact:true});
 assert.ok(brief.length<full.length/3);assert.match(brief,/知识入口/);assert.match(brief,/最近观测资料提交/);assert.match(brief,/额外工作11/);assert.match(brief,/完整要求、授权、依赖/);assert.match(brief,/禁止扩大授权/);
 const focused=recoveryText(replay(j),{...c,compact:true,workId:'more-0'});
 assert.match(focused,/具体实施限制/);assert.match(focused,/实际工作说明/);
});

test('ordinary Git project continuation distinguishes missing management from failed observation',()=>{
 const c={project:'普通Git项目',entry:'https://github.com/owner/project/blob/main/PROJECT_MANAGEMENT.json',repositoryEntry:'https://github.com/owner/project/tree/main',role:'项目接续',manager:true,compact:true};
 const plain=recoveryText(undefined,{...c,observation:'missing'});
 assert.match(plain,/实际仓库入口/);assert.ok(plain.includes(c.repositoryEntry));assert.match(plain,/候选路径（未确认存在）/);assert.match(plain,/无需为了研究先建立正式管理记录/);assert.match(plain,/不据未发现记录推定权限/);assert.doesNotMatch(plain,/授权 epoch/);
 const failed=recoveryText(undefined,{...c,observation:'failed'});
 assert.match(failed,/刷新失败/);assert.match(failed,/授权 epoch/);assert.doesNotMatch(failed,/无需为了研究先建立/);
 const managed=recoveryText(replay(setup(true)),{...c,observation:'available'});
 assert.match(managed,/项目管理入口/);assert.match(managed,/授权 epoch/);assert.match(managed,/调查原件/);
 const local=recoveryText(undefined,{project:'本地',entry:'本地项目',role:'项目接续',manager:true,observation:'missing'});
 assert.match(local,/本地项目，没有已取得/);assert.doesNotMatch(local,/候选路径/);
});

test('focused continuation gives one full contract, dependency state and only an index of other work',()=>{
 let j=setup(true);j=act(j,{kind:'work',title:'其他研发',goalId:'g',requirements:'不相关完整合同'.repeat(150),expected:'其他成果',completion:'其他检查',dependsOn:[]},'manager','MGR','other');
 j=act(j,{kind:'assign',id:'other',responsible:'MGR',boundary:'其他详细授权',start:true},'manager','MGR');
 j=act(j,{kind:'work',title:'依赖调查',goalId:'g',requirements:'本次明确要求',expected:'本次成果',completion:'检查',dependsOn:['w']},'manager','MGR','focus');
 const s=replay(j),c={project:'项目',entry:'真实入口',observation:'available' as const,role:'MGR',manager:true,workId:'focus'};
 const text=recoveryText(s,c);assert.match(text,/本次明确要求/);assert.match(text,/直接前置工作/);assert.match(text,/尚未有效接受/);assert.match(text,/其他研发/);assert.doesNotMatch(text,/不相关完整合同|其他详细授权/);
 const restricted=recoveryText(s,{...c,role:'FW',manager:false});assert.match(restricted,/指定工作未在当前责任范围/);assert.doesNotMatch(restricted,/本次明确要求/);
});

test('unobserved remote project is not described as confirmed missing or authorized',()=>{
 const c={project:'项目',entry:'https://github.com/a/b/blob/main/PROJECT_MANAGEMENT.json',repositoryEntry:'https://github.com/a/b/tree/main',role:'项目接续',manager:true};
 const unknown=recoveryText(undefined,{...c,observation:'unobserved'});
 assert.match(unknown,/尚未核对共享管理记录/);assert.match(unknown,/候选入口（尚未核对）/);assert.doesNotMatch(unknown,/未发现正式管理记录|无需为了研究先建立/);
 const missing=recoveryText(undefined,{...c,observation:'missing',observedAt:at});assert.match(missing,/记录观测时间：/);assert.match(missing,/未发现正式管理记录/);
});

 test('former downstream acceptance remains historical after upstream reacceptance, consistently in work and AI context',()=>{
 let j=acceptWork(setup(true));
 j=act(j,{kind:'work',title:'下游成果',goalId:'g',requirements:'形成下游成果',expected:'报告',completion:'审查',dependsOn:['w']},'manager','MGR','w2');
 j=act(j,{kind:'assign',id:'w2',responsible:'FW',boundary:'已授权调查',start:true},'manager','MGR');
 j=act(j,{kind:'transition',id:'w2',action:'submit',note:'下游原件',reference:url,version:'v1'},'worker','FW');
 j=act(j,{kind:'transition',id:'w2',action:'reviewAccept',note:'原检查'},'manager','MGR');
 let s=replay(j);assert.equal(workStatus(s,s.works[1]),'已接受');
 j=act(j,{kind:'transition',id:'w',action:'reopen',note:'原件改变'},'manager','MGR');s=replay(j);
 assert.equal(workStatus(s,s.works[1]),'接受需复核');assert.match(acceptanceIssues(s,s.works[1])[0].reason,/尚未有效接受/);
 j=act(j,{kind:'transition',id:'w',action:'start',note:'重新核查'},'worker','FW');j=acceptWork(j);s=replay(j);
 assert.equal(s.works[1].state,'accepted');assert.equal(workValid(s,s.works[1]),false);assert.match(acceptanceIssues(s,s.works[1])[0].reason,/前置接受版本已变化/);
 const packet=recoveryText(s,{project:'项目',entry:'入口',observation:'available',role:'FW',manager:false,workId:'w2'});
 assert.match(packet,/下游成果 \[接受需复核\]/);assert.match(packet,/前置接受版本已变化/);assert.match(packet,/不自动重开或扩大授权/);assert.doesNotMatch(packet,/下游成果 \[已接受\]/);
 assert.deepEqual(replay(j),s);
});

 test('actual work focus needs no optional priorities and does not hide assigned or waiting work',()=>{
 let j=setup();j=act(j,{kind:'work',title:'准备工作',goalId:'g',requirements:'准备',expected:'资料',completion:'核对',dependsOn:[]},'manager','MGR','next');
 let s=replay(j),before=JSON.stringify(s),a=observedWorkFocus(s,workValid);assert.deepEqual(a.explicit,[]);assert.deepEqual(a.inProgress.map(w=>w.id),['w']);assert.deepEqual(a.toPrepare.map(w=>w.id),['next']);assert.equal(JSON.stringify(s),before);
 j=act(j,{kind:'transition',id:'w',action:'block',note:'等原件'},'worker','FW');s=replay(j);a=observedWorkFocus(s,workValid);assert.deepEqual(a.waiting.map(w=>w.id),['w']);
 j=act(j,{kind:'lifecycle',target:'ended',outcome:'terminated',note:'结束'});s=replay(j);a=observedWorkFocus(s,workValid);assert.equal(a.closed,true);assert.deepEqual(a.waiting,[]);assert.deepEqual(a.toPrepare,[]);
 assert.match(recoveryText(s,{project:'项目',entry:'入口',observation:'available',role:'MGR',manager:true}),/只用于历史回顾/);
 });

 test('same actual submission is historical after return and a new submit does not replace history',()=>{
 let j=setup(true);j=act(j,{kind:'transition',id:'w',action:'submit',note:'原提交',reference:url,version:'v1'},'worker','FW');let s=replay(j);assert.equal(submissionStatus(s,s.works[0]),'review');
 j=act(j,{kind:'transition',id:'w',action:'return',note:'返工'},'manager','MGR');s=replay(j);assert.equal(submissionStatus(s,s.works[0]),'historical');assert.equal(resultHistory(j,s)[0].status,'historical');assert.match(recoveryText(s,{project:'项目',entry:'入口',observation:'available',role:'FW',manager:false,workId:'w'}),/历史提交（非当前候选）/);
 j=act(j,{kind:'transition',id:'w',action:'start',note:'继续'},'worker','FW');j=act(j,{kind:'transition',id:'w',action:'submit',note:'新提交',reference:url,version:'v2'},'worker','FW');s=replay(j);assert.deepEqual(resultHistory(j,s).map(r=>[r.version,r.status]),[['v2','review'],['v1','historical']]);
 });

test('focused recovery retains the entire selected contract and accepted dependency originals, without unrelated goal detail',()=>{
 let j=acceptWork(setup(true));j=act(j,{kind:'goal',title:'无关目标',expected:'无关目标长正文',conditions:['无关验收条件'],dependsOn:[]},'manager','MGR','other-goal');
 const long='明确完整要求'.repeat(1100)+'合同末端';
 j=act(j,{kind:'work',title:'选定工作',goalId:'g',requirements:long,expected:'本次成果',completion:'本次完成条件',dependsOn:['w']},'manager','MGR','chosen');
 j=act(j,{kind:'work',title:'无关未分配工作',goalId:'other-goal',requirements:'不应导入的工作正文',expected:'报告',completion:'检查',dependsOn:[]},'manager','MGR','unassigned');
 const s=replay(j),ctx={project:'项目',entry:'管理入口',role:'',manager:false,observation:'available' as const,workId:'chosen'};
 const text=recoveryText(s,ctx);
 const portable=portableRecoveryText(s,ctx);assert.ok(portable.includes(long));assert.match(portable,/未分配，不据此开展实施/);assert.doesNotMatch(portable,/不应导入的工作正文/);
 assert.ok(text.includes(long));assert.match(text,/未分配，不据此开展实施/);assert.match(text,/直接前置工作/);assert.ok(text.includes(url+' · v1'));assert.doesNotMatch(text,/无关目标长正文|无关验收条件|无关未分配工作|不应导入的工作正文/);
 assert.doesNotMatch(recoveryText(s,{...ctx,workId:undefined}),/选定工作|无关未分配工作/);
});

 test('large goal context preserves focused contract and names omitted acceptance conditions',()=>{
 const s=replay(setup(true));s.goals[0].conditions=Array.from({length:60},(_,i)=>'目标条件'+i+'：'+'x'.repeat(20000-20));s.works[0].requirements='实际完整要求'+ 'y'.repeat(19000)+'末端';
 const packet=recoveryText(s,{project:'项目',entry:'入口',role:'FW',manager:false,workId:'w',observation:'available'});
 assert.ok(packet.includes(s.works[0].requirements));assert.ok(packet.indexOf('本次指定工作')<packet.indexOf('目标路线'));assert.match(packet,/另有 40 项接受条件/);assert.match(packet,/须查完整目标原件/);assert.ok(packet.length<100000);
 });
 test('shared prerequisite graph remains tractable and validity changes immediately after upstream revocation',()=>{
 const s=replay(setup());const base=s.works[0];s.works=Array.from({length:45},(_,i)=>({...base,id:'d'+i,state:'accepted' as const,acceptance:'a'+i,dependsOn:i<2?[]:['d'+(i-1),'d'+(i-2)],prerequisites:i<2?{}:{['d'+(i-1)]:'a'+(i-1),['d'+(i-2)]:'a'+(i-2)}}));
 assert.equal(workValid(s,s.works[44]),true);s.works[0].acceptance='changed';assert.equal(workValid(s,s.works[44]),false);
 });

test('revoked upstream acceptance blocks downstream execution in the derived view without rewriting recorded activity',()=>{
 let j=acceptWork(setup(true));
 j=act(j,{kind:'work',title:'下游实际研发',goalId:'g',requirements:'依赖成果',expected:'交付',completion:'检查',dependsOn:['w']},'manager','MGR','down');
 j=act(j,{kind:'assign',id:'down',responsible:'FW',boundary:'真实授权',start:true},'manager','MGR');
 j=act(j,{kind:'transition',id:'w',action:'reopen',note:'前置原件变化'},'manager','MGR');
 const s=replay(j),before=JSON.stringify(s),down=s.works[1];
 assert.equal(down.state,'active');assert.equal(workReadiness(s,down,workValid).kind,'dependency');
 assert.deepEqual(observedWorkFocus(s,workValid).dependency.map(w=>w.id),['down']);
 assert.deepEqual(observedWorkFocus(s,workValid).inProgress.map(w=>w.id),['w']);
 assert.match(recoveryText(s,{project:'项目',entry:'入口',observation:'available',role:'FW',manager:false,workId:'down'}),/依赖待满足：调查原件/);
 assert.deepEqual(dependencyFrontier(s,workValid).map(r=>[r.work.id,r.downstream.map(w=>w.id)]),[['w',['down']]]);
 assert.equal(JSON.stringify(s),before);
});
test('dependency frontier counts diamond descendants once and preserves cancelled roots as decisions rather than work authorization',()=>{
 const s=replay(setup()),base=s.works[0];
 s.works=[{...base,id:'root',state:'cancelled'},...['left','right'].map(id=>({...base,id,state:'planned' as const,dependsOn:['root']})),{...base,id:'leaf',state:'planned',dependsOn:['left','right']}];
 const rows=dependencyFrontier(s,workValid);assert.deepEqual(rows.map(r=>[r.work.id,r.downstream.map(w=>w.id)]),[['root',['left','right','leaf']]]);
 assert.equal(workReadiness(s,s.works[0],workValid).kind,'history');
 assert.equal(workReadiness(s,s.works[3],workValid).kind,'dependency');
 s.lifecycle='paused';assert.equal(workReadiness(s,{...base,dependsOn:[]},workValid).kind,'paused');
});

test('ordinary selected work can be handed off with actual body and constraints without formal management or role',()=>{
 const text=ordinaryWorkDiscussionText({project:'普通研究',repository:'https://github.com/a/b/tree/main',framework:'实际固定框架引用',title:'调查真实原件',id:'record1',body:'原有工作正文',status:'远端开放',responsible:'记录责任',source:'https://github.com/a/b/issues/3',updated:at,observedAt:at,criteria:'原件核对',next:'读证据',review:'初步检查',local:false,observationFailed:true});
 for(const part of ['调查真实原件','原有工作正文','原件核对','读证据','初步检查','实际固定框架引用','远端记录观测时间','只能作历史参考','不是新的授权','不需要先创建角色'])assert.ok(text.includes(part),part);
 assert.ok(text.includes('https://github.com/a/b/issues/3'));
 const local=ordinaryWorkDiscussionText({project:'本机',title:'实际工作',id:'w',body:'研究问题',status:'进行中',updated:at,local:true});
 assert.match(local,/不自动传输其他资料、附件或本机路径/);assert.doesNotMatch(local,/远端工作状态/);
});

test('AI handoff treats failed registration as a candidate, preserves the success contract, and marks prior authorization',()=>{
 const s=replay(acceptWork(setup(true))),w=s.works[0],c={project:'项目',entry:'旧位置',role:'FW',manager:false,workId:w.id,observation:'failed' as const,managementToken:'d'.repeat(40),managementError:'登记位置无记录',entryAlternatives:['https://github.com/a/b/blob/'+ 'e'.repeat(40)+'/project/INDEX.md']};
 const packet=recoveryText(s,c);
 assert.match(packet,/登记的管理记录候选入口（尚未核对）：旧位置/);assert.match(packet,/不是源码提交 SHA/);assert.match(packet,/不得据此新建替代管理记录/);
 assert.ok(packet.includes(s.definition!.success));assert.ok(packet.includes(s.definition!.owner));assert.ok(packet.includes(w.boundary));assert.match(packet,/当前状态不表示可以继续实施/);
 assert.doesNotMatch(packet,/当前授权：/);
});


test('retained formal snapshot never presents its work selection or dependency as confirmed current',()=>{
 const s=replay(setup()),ctx={project:'项目',entry:'旧入口',role:'FW',manager:false,workId:'w'};
 for(const observation of ['failed','unobserved','missing'] as const){const packet=recoveryText(s,{...ctx,observation});assert.match(packet,/管理记录历史快照/);assert.match(packet,/历史指定工作/);assert.match(packet,/不据此继续实施、提交、写入或接受/);assert.doesNotMatch(packet,/本次指定工作（完整要求/);assert.match(recoveryText(s,{...ctx,workId:undefined,observation}),/历史责任工作/);}
 const available=recoveryText(s,{...ctx,observation:'available'});assert.match(available,/本次指定工作/);assert.doesNotMatch(available,/管理记录历史快照/);
});


test('focused manager packet excludes unrelated work but retains transitive dependencies and same-goal work without broadening role access',()=>{
 const s=replay(setup(true)),base=s.works[0];
 s.works=[{...base,id:'root',title:'传递前置',goalId:'up',dependsOn:[]},{...base,id:'direct',title:'直接前置唯一标题',goalId:'up',dependsOn:['root']},{...base,id:'selected',title:'指定研究',dependsOn:['direct']},{...base,id:'down',title:'跨目标下游',goalId:'down-goal',dependsOn:['selected']},{...base,id:'peer',title:'同目标工作',dependsOn:[]},{...base,id:'unrelated',title:'无关领域工作唯一标题',goalId:'other',dependsOn:[]},{...base,id:'restricted',title:'他人下游保密标题',responsible:'APP',dependsOn:['selected']}];
 const ctx={project:'项目',entry:'真实入口',observation:'available' as const,role:'FW',manager:true,workId:'selected'};
 const focused=recoveryText(s,ctx);
 for(const title of ['传递前置','直接前置唯一标题','指定研究','跨目标下游','同目标工作','他人下游保密标题'])assert.ok(focused.includes(title),title);
 assert.equal(focused.split('direct · 直接前置唯一标题').length-1,1);assert.doesNotMatch(focused,/无关领域工作唯一标题/);assert.match(focused,/未展开其他目标/);
 assert.doesNotMatch(recoveryText(s,{...ctx,manager:false}),/他人下游保密标题/);
 assert.match(recoveryText(s,{...ctx,workId:undefined}),/无关领域工作唯一标题/);
});


test('focused handoff exposes cross-role transitive blockers as minimal dependency evidence, not other contracts',()=>{
 const s=replay(setup(true)),base=s.works[0];
 s.works=[{...base,id:'root',title:'真正根因',state:'cancelled',responsible:'APP',requirements:'别的完整合同不传递',dependsOn:[]},{...base,id:'left',title:'左前置',dependsOn:['root']},{...base,id:'right',title:'右前置',dependsOn:['root']},{...base,id:'target',title:'目标研究',dependsOn:['left','right']}];
 const before=JSON.stringify(s),target=s.works[3];
 assert.deepEqual(unresolvedDependencyRoots(s,target,workValid).map(w=>w.id),['root']);
 assert.deepEqual(dependencyFrontier(s,workValid).find(r=>r.work.id==='root')?.downstream.map(w=>w.id),['left','right','target']);
 const ctx={project:'项目',entry:'入口',role:'FW',manager:false,workId:'target',observation:'available' as const};
 const packet=recoveryText(s,ctx);
 assert.match(packet,/传递依赖根因（只读影响判断，不授予实施权限）/);assert.match(packet,/root · 真正根因/);assert.match(packet,/已取消，须由现行决定处理/);assert.doesNotMatch(packet,/别的完整合同不传递/);
 assert.match(recoveryText(s,{...ctx,observation:'failed'}),/历史传递依赖根因/);assert.equal(JSON.stringify(s),before);
});


test('returned professional work preserves the actual review reason through restart, progress and reassignment until a new candidate',()=>{
 let j=setup(true);j=act(j,{kind:'transition',id:'w',action:'submit',note:'首份专业成果',reference:url,version:'v1'},'worker','FW','submit-one');
 j=act(j,{kind:'transition',id:'w',action:'return',note:'必须重新验证原件的反例',},'manager','MGR','return-one');
 j=act(j,{kind:'assign',id:'w',responsible:'APP',boundary:'按退回条件核对',start:true},'manager','MGR');
 let s=replay(j);assert.equal(s.works[0].correction?.submissionId,'submit-one');assert.equal(s.works[0].correction?.id,'return-one');assert.equal(s.works[0].correction?.note,'必须重新验证原件的反例');
 const c={project:'项目',entry:'入口',observation:'available' as const,role:'APP',manager:false,workId:'w'};
 assert.match(recoveryText(s,c),/必须重新验证原件的反例/);assert.match(recoveryText(s,c),/对应历史成果：v1/);assert.doesNotMatch(recoveryText(s,{...c,role:'FW'}),/必须重新验证原件的反例/);
 j=act(j,{kind:'transition',id:'w',action:'submit',note:'按退回要求重提',reference:url,version:'v2'},'worker','APP');s=replay(j);assert.equal(s.works[0].correction,undefined);assert.equal(resultHistory(j,s).length,2);
 j=act(j,{kind:'transition',id:'w',action:'reviewAccept',note:'已检查'},'manager','MGR');j=act(j,{kind:'transition',id:'w',action:'reopen',note:'接受依据失效'},'manager','MGR','reopen-one');j=act(j,{kind:'transition',id:'w',action:'start',note:'开始复查'},'worker','APP');
 assert.match(recoveryText(replay(j),c),/接受依据失效/);assert.equal(replay(j).works[0].correction?.version,'v2');
 const next=act(j,{kind:'reviseWork',id:'w',requirements:'新合同',expected:'新成果',completion:'新条件',dependsOn:[],note:'明确变更合同'},'manager','MGR');assert.equal(replay(next).works[0].correction,undefined);assert.equal(sameHistory(j,next),true);
});


test('version history retains the actual review, return and acceptance decisions on their original submitted version',()=>{
 let j=setup(true);j=act(j,{kind:'transition',id:'w',action:'submit',note:'原版本',reference:url,version:'v1'},'worker','FW','v1');j=act(j,{kind:'transition',id:'w',action:'review',note:'开始检查'},'manager','MGR','check-v1');j=act(j,{kind:'transition',id:'w',action:'return',note:'旧结论不符合原始条件'},'manager','MGR','return-v1');j=act(j,{kind:'transition',id:'w',action:'start',note:'继续'},'worker','FW');j=act(j,{kind:'transition',id:'w',action:'submit',note:'修订版',reference:url,version:'v2'},'worker','FW','v2');j=act(j,{kind:'transition',id:'w',action:'reviewAccept',note:'新版本完成检查'},'manager','MGR','accept-v2');
 let rows=resultHistory(j,replay(j));assert.deepEqual(rows.map(r=>[r.id,r.status,r.reviews.map(e=>e.id)]),[['v2','accepted',['accept-v2']],['v1','historical',['check-v1','return-v1']]]);assert.equal(rows[1].reviews[1].note,'旧结论不符合原始条件');
 j=act(j,{kind:'transition',id:'w',action:'reopen',note:'前置环境发生变化'},'manager','MGR','reopen-v2');j=act(j,{kind:'reviseWork',id:'w',requirements:'新合同',expected:'新成果',completion:'新条件',dependsOn:[],note:'新的范围'},'manager','MGR');j=act(j,{kind:'transition',id:'w',action:'cancel',note:'新合同取消'},'manager','MGR','cancel-new-contract');
 rows=resultHistory(j,replay(j));assert.deepEqual(rows.map(r=>[r.id,r.status,r.reviews.map(e=>e.id)]),[['v2','historical',['accept-v2','reopen-v2']],['v1','historical',['check-v1','return-v1']]]);assert.ok(rows.every(r=>r.reviews.every(e=>e.id!=='cancel-new-contract')));
});


test('cold continuation orders resolved decisions by actual journal resolution, not proposal age or clock',()=>{
 let j=act(setup(true),{kind:'decision',title:'最早提出的关键限制',note:'等待负责人'},'manager','MGR','old');
 for(let i=0;i<11;i++){
  j=act(j,{kind:'decision',title:'普通决定'+i,note:'调查'},'manager','MGR','d-'+i);
  j=act(j,{kind:'resolve',id:'d-'+i,approved:true,note:'普通处理'+i},'owner','负责人','r-'+i);
 }
 j=act(j,{kind:'resolve',id:'old',approved:false,note:'最新处理：不得扩大现行范围'},'owner','负责人','last-resolution');
 const s=replay(j),before=JSON.stringify(j),ctx={project:'项目',entry:'管理入口',role:'FW',manager:false,workId:'w',observation:'available' as const};
 for(const packet of [recoveryText(s,ctx),portableRecoveryText(s,ctx),portableRecoveryText(s,{...ctx,workId:undefined,role:'MGR',manager:true,compact:true})]){
  assert.match(packet,/最早提出的关键限制 · 退回；处理事件：last-resolution；最新处理：不得扩大现行范围/);
  assert.ok(packet.indexOf('最新处理：不得扩大现行范围')<packet.indexOf('普通处理10'));
  assert.doesNotMatch(packet,/普通处理0(?:\n|$)/);assert.match(packet,/另有 2 项已处理决定/);
 }
 assert.equal(s.decisions[0].id,'old');assert.equal(s.decisions[0].resolutionEvent?.id,'last-resolution');assert.equal(JSON.stringify(j),before);
});

test('continuation names omitted pending decisions and marks stale pending state as historical',()=>{
 let j=setup();for(let i=0;i<22;i++)j=act(j,{kind:'decision',title:'待决定'+i,note:'待确认'},'manager','MGR','pending-'+i);
 const s=replay(j),ctx={project:'项目',entry:'入口',role:'MGR',manager:true,compact:true};
 const current=portableRecoveryText(s,{...ctx,observation:'available'});
 assert.match(current,/未决事项：/);assert.match(current,/另有 2 项未决事项/);assert.doesNotMatch(current,/待决定21/);
 const historical=portableRecoveryText(s,{...ctx,observation:'failed'});assert.match(historical,/历史未决事项（须核对现行状态）/);assert.match(historical,/另有 2 项未决事项/);
});


test('AI handoff retains the proposal scope separately from the actual resolution, including rejected alternatives',()=>{
 let j=act(setup(true),{kind:'decision',title:'环境无关',note:'仅允许本项目，不能认定不同模型等价'},'manager','MGR','neutral');
 j=act(j,{kind:'resolve',id:'neutral',approved:true,note:'同意按工作合同选择环境'},'owner','负责人','approved-neutral');
 j=act(j,{kind:'decision',title:'备选方案',note:'未经批准的跨仓写入方案'},'manager','MGR','alternative');
 j=act(j,{kind:'resolve',id:'alternative',approved:false,note:'禁止跨仓写入'},'owner','负责人','rejected-alternative');
 const s=replay(j),before=JSON.stringify(j),ctx={project:'项目',entry:'入口',role:'MGR',manager:true,compact:true,observation:'available' as const};
 for(const packet of [portableRecoveryText(s,ctx),portableRecoveryText(s,{...ctx,role:'FW',manager:false,workId:'w'})]){
  assert.match(packet,/处理事件：approved-neutral；同意按工作合同选择环境\n原提案依据（须与处理结论合读，不是独立授权）：仅允许本项目，不能认定不同模型等价/);
  assert.match(packet,/处理事件：rejected-alternative；禁止跨仓写入\n被退回的原提案（仅历史反证，不可作为授权）：未经批准的跨仓写入方案/);
 }
 const historical=portableRecoveryText(s,{...ctx,observation:'failed'});assert.match(historical,/历史已处理决定（当前效力未核对；提案不代表授权）/);assert.doesNotMatch(historical,/已处理的项目决定（按明确适用范围/);
 assert.equal(JSON.stringify(j),before);
});
