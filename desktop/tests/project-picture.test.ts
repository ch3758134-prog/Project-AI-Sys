import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseStructure} from '../src/shared/project-structure.ts';
import {projectPicture,domainsForWork,pictureContext,portablePictureContext,projectAttention,groupDomainSources,unadoptedActions,understandingTitle,recognitionNeedsReview,narrativeExcerpt} from '../src/shared/project-picture.ts';
import type {Project,RemoteSnapshot} from '../src/shared/types.ts';
import type {Workspace,Item} from '../src/shared/workspace.ts';
import type {State,Work} from '../src/shared/management.ts';
const a='a'.repeat(40),b='b'.repeat(40),c='c'.repeat(40);
const p:Project={id:'p',name:'项目',repo:'a/b',managementRef:'management',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[{name:'研发',branch:'evidence',path:'receipt.json',engineeringBranch:'firmware'}]};
const work=(id:string,issue?:number):Work=>({id,title:id,goalId:'g',requirements:'研究',expected:'成果',completion:'检查',issue,dependsOn:[],responsible:id==='w'?'FW':'MGR',boundary:'研究',state:'active',note:''});
function fixture(){
 const data:Workspace={schema:1,projectId:'p',description:'',archived:false,items:[],structure:{sha:b,observedAt:'2026-12-07T05:00:00Z',value:{schema:'project-ai-sys/structure/1',repo:p.repo,managementRef:p.managementRef,nodes:[{id:'firmware',title:'固件',issues:[6],documents:['README.md']},{id:'hardware',title:'硬件',issues:[5],documents:[]}]}},projectView:{origin:'archive',value:{schema:'project-ai-sys/project-view/1',project:p.name,repo:p.repo,managementRef:p.managementRef,asOf:'2026-12-07T01:00:00Z',goal:'产品',summary:'已有基础工程',basis:[{ref:'management',sha:a},{ref:'firmware',sha:b},{ref:'evidence',sha:c}],sources:[{id:'i6',title:'固件任务',url:'https://github.com/a/b/issues/6'},{id:'i7',title:'旧研究',url:'https://github.com/a/b/issues/7'}],topics:[{id:'firmware',title:'固件旧名称',related:[],goal:'固件',understanding:'实际已有工程',state:'研究',gap:'待实测',evidence:['i6']},{id:'old',title:'历史研究',related:[],goal:'资料',understanding:'已有研究',state:'历史',gap:'待核对',evidence:['i7']}],actions:[],changes:[]}}};
 const state:State={lifecycle:'active',focus:[],goals:[],decisions:[],works:[work('w',6),work('h',5),work('old',7),work('other')]};
 const snapshot:RemoteSnapshot={at:'2026-12-07T05:00:00Z',managementSha:b,status:'',index:'',issues:[],engines:[{name:'固件',branch:'firmware',entry:'',sha:b,readme:'',message:''}],receipts:[],errors:[]};
 return {data,state,snapshot};
}
test('unifies existing understanding, explicit structure, work and fixed document links without modifying input',()=>{
 const {data,state,snapshot}=fixture(),before=JSON.stringify(data),result=projectPicture(p,data,state,snapshot);
 const fw=result.domains.find(d=>d.route==='topic:firmware')!;
 assert.equal(fw.title,'固件');assert.equal(fw.topic?.understanding,'实际已有工程');assert.equal(fw.topic?.gap,'待实测');assert.deepEqual(fw.works.map(w=>w.id),['w']);assert.equal(fw.sources.length,2);assert.ok(fw.sources.some(s=>s.url==='https://github.com/a/b/blob/'+b+'/README.md'));
 assert.deepEqual(result.domains.map(d=>d.route),['topic:firmware','topic:hardware','topic:old']);assert.deepEqual(result.unassigned.map(w=>w.id),['other']);assert.deepEqual(domainsForWork(result,'h').map(d=>d.route),['topic:hardware']);assert.equal(JSON.stringify(data),before);
});
test('historical view cannot be promoted to current and missing branch is not treated as verified',()=>{
 const {data,state,snapshot}=fixture();let r=projectPicture(p,data,state,snapshot);assert.equal(r.label,'历史认识');assert.deepEqual(r.changed,['management']);assert.deepEqual(r.unknown,['evidence']);
 data.projectView!.origin='remote';r=projectPicture(p,data,state,snapshot);assert.equal(r.label,'来源版本已变化');snapshot.managementSha=a;r=projectPicture(p,data,state,snapshot);assert.match(r.label,/部分来源未核对/);snapshot.receipts=[{name:'研发',head:c,codeRef:b,summary:'',next:'',sequence:1,aligned:true}];r=projectPicture(p,data,state,snapshot);assert.match(r.label,/所观测版本一致/);
});
test('observes a registered integration branch separately from the management branch in the same repository',()=>{
 const {data,state,snapshot}=fixture(),project={...p,repositories:[{repo:p.repo,name:'集成主线',branch:'main'}]},view=data.projectView!.value;
 view.basis.push({repo:p.repo,ref:'main',sha:a});data.projectView!.origin='remote';snapshot.managementSha=a;snapshot.engines[0].sha=b;
 snapshot.receipts=[{name:'研发',head:c,codeRef:b,summary:'',next:'',sequence:1,aligned:true}];
 snapshot.repositories=[{repo:p.repo,name:'集成主线',branch:'main',sha:b}];
 const result=projectPicture(project,data,state,snapshot);
 assert.deepEqual(result.changed,['main']);assert.deepEqual(result.unknown,[]);assert.deepEqual(result.repositoryRefs,[{repo:p.repo,name:'集成主线',branch:'main',status:'observed',sha:b,managementRef:p.managementRef}]);
 const comparison={managementSha:a,branchSha:b,mergeBaseSha:c,status:'diverged' as const,branchAhead:3,managementAhead:2};snapshot.repositories=[{repo:p.repo,name:'集成主线',branch:'main',sha:b,comparison}];
 const compared=projectPicture(project,data,state,snapshot).repositoryRefs[0];assert.deepEqual(compared.comparison,comparison);assert.equal(compared.comparisonUrl,'https://github.com/a/b/compare/'+a+'...'+b);
 snapshot.repositories=[{repo:p.repo,name:'集成主线',branch:'main',sha:b,comparison:{...comparison,managementSha:c}}];
 assert.equal(projectPicture(project,data,state,snapshot).repositoryRefs[0].comparison,undefined,'stale or mismatched management comparison is not surfaced');
 const failed=projectPicture(project,data,state,snapshot,true);assert.deepEqual(failed.repositoryRefs,[{repo:p.repo,name:'集成主线',branch:'main',status:'unavailable'}]);
});
test('new work observation adds evidence without replacing historical understanding',()=>{
 const {data,state}=fixture();state.works[0].progress={id:'obs',at:'2026-12-07T03:00:00Z',actor:'FW',finding:'完成新的研究',gap:'待复核',next:'验证'};
 let r=projectPicture(p,data,state);assert.equal(r.domains[0].latest?.id,'w');assert.equal(r.domains[0].topic?.understanding,'实际已有工程');assert.match(pictureContext(r,'FW',false),/完成新的研究/);assert.doesNotMatch(pictureContext(r,'FW',false),/历史研究/);assert.match(pictureContext(r,'MGR',true),/历史研究/);assert.match(pictureContext(r,'MGR',true,undefined,true),/其余原件、完整认识/);assert.match(pictureContext(r,'MGR',true,undefined,true),/历史研究/);
 state.works[0].progress!.at='2026-12-06T03:00:00Z';r=projectPicture(p,data,state);assert.equal(r.domains[0].latest,undefined);
});
test('cross-project sources are rejected and unlinked work is not guessed from names',()=>{
 const {data,state}=fixture();const r=projectPicture({...p,repo:'other/repo'},data,state);assert.equal(r.view,undefined);assert.equal(r.domains.length,0);assert.equal(r.unassigned.length,4);
});
test('local content works without a remote view, and mixed ancestry cannot introduce a loop',()=>{
 const {data,state}=fixture();data.projectView=undefined;data.structure=undefined;
 const area=(id:string,areaId:string):Item=>({id,kind:'area',title:id,body:'已有资料',status:'进行中',areaId,milestoneId:'',links:[],version:'',next:'',updated:'2026-12-07'});
 data.items=[area('x','y'),area('y','x'),{...area('record','x'),kind:'knowledge',status:'已记录'}];const r=projectPicture({...p,repo:'',managementRef:''},data,state);
 assert.equal(r.domains.length,2);assert.ok(r.domains.some(d=>!d.parent));assert.equal(r.domains.find(d=>d.route==='area:x')?.records[0].id,'record');assert.equal(r.unassigned.length,4);
});

test('formal work IDs associate without legacy Issues and remain validated',()=>{
 const {data,state}=fixture();const n=data.structure!.value.nodes[0];n.workIds=['other','other'];
 data.structure!.value=parseStructure(data.structure!.value,p.repo,p.managementRef);
 assert.deepEqual(data.structure!.value.nodes[0].workIds,['other']);
 const r=projectPicture(p,data,state);assert.deepEqual(domainsForWork(r,'other').map(d=>d.route),['topic:firmware']);assert.equal(r.unassigned.length,0);
 data.structure!.value.nodes[0].workIds=['../outside'];assert.throws(()=>parseStructure(data.structure!.value,p.repo,p.managementRef));
});
test('current submission is visible independently of historical knowledge and remains linked to its work',()=>{
 const {data,state}=fixture();const w=state.works[0];w.state='submitted';w.submission={id:'sub',note:'提交历史',version:'v2',reference:'https://github.com/a/b/blob/'+b+'/README.md'};
 let r=projectPicture(p,data,state);
 assert.equal(r.domains[0].topic?.understanding,'实际已有工程');assert.deepEqual(r.domains[0].submissions.map(w=>w.id),['w']);assert.match(pictureContext(r,'FW',false),/当前提交（非自动验收）：w · v2/);
 data.projectView=undefined;r=projectPicture(p,data,state);assert.match(pictureContext(r,'FW',false),/原件索引/);assert.match(pictureContext(r,'FW',false),/README.md/);assert.doesNotMatch(pictureContext(r,'FW',false),/历史研究/);
 w.state='cancelled';assert.equal(projectPicture(p,data,state).domains[0].submissions.length,0);
});
test('explicit domain references override an outdated issue association',()=>{
 const {data,state}=fixture();data.projectView!.value.topics[1].evidence=['i6'];
 const r=projectPicture(p,data,state);assert.deepEqual(domainsForWork(r,'w').map(d=>d.route),['topic:firmware']);
});

test('explicit owner work, decisions and suggestions stay separate from engineering checks',()=>{
 const {data,state}=fixture();state.definition={kind:'define',purpose:'p',scope:'s',success:'s',owner:'负责人',constraints:''};
 state.works[0].state='blocked';state.works[1].state='submitted';state.works[2].state='active';state.works[2].responsible='负责人';
 state.works[3].state='accepted';state.decisions=[{id:'d',title:'决定',note:'依据',state:'pending'}];
 const action={id:'a',title:'待人决定',topic:'firmware',reason:'需要业务事实',actor:'负责人',kind:'决定',evidence:['i6']} as const;
 const suggestions=[{...action,evidence:[...action.evidence]},{...action,id:'b',actor:'研发' as const,evidence:[...action.evidence]}];
 const x=projectAttention(state,suggestions,()=>false);
 assert.deepEqual(x.ownerWorks.map(w=>w.id),['old']);assert.deepEqual(x.engineeringChecks.map(w=>w.id),['w','h','other']);
 assert.deepEqual(x.decisions.map(d=>d.id),['d']);assert.deepEqual(x.ownerSuggestions.map(a=>a.id),['a']);
 state.lifecycle='archived';assert.deepEqual(projectAttention(state,suggestions,()=>false),{decisions:[],ownerWorks:[],engineeringChecks:[],ownerSuggestions:[]});
 assert.equal(data.items.length,0);
});

test('domain source grouping keeps fixed evidence and project association distinct and preserves all references',()=>{
 const src=[{id:'e',title:'旧依据',url:'https://github.com/a/b/blob/'+a+'/README.md'},{id:'file:'+b+':README.md',title:'README.md',url:'https://github.com/a/b/blob/'+b+'/README.md'},{id:'other',title:'另一仓库',url:'https://github.com/a/c/blob/'+b+'/README.md'},{id:'fragment',title:'章节引用',url:'https://github.com/a/b/blob/'+a+'/README.md#L1'},{id:'local',title:'本地原件',itemId:'local-id'}];
 const before=JSON.stringify(src),groups=groupDomainSources(src);
 assert.equal(groups.length,4);assert.equal(groups[0].primary.id,src[1].id);assert.deepEqual(groups[0].versions.map(x=>x.id),['e',src[1].id]);assert.equal(groups.reduce((n,g)=>n+g.versions.length,0),src.length);assert.equal(JSON.stringify(src),before);
});

test('adopted suggestions do not create duplicate attention in other views',()=>{
 const {data,state}=fixture();
 const action={id:'a',title:'待人决定',topic:'firmware',reason:'需要业务事实',actor:'负责人',kind:'决定',evidence:['i6']} as const;
 const list=[{...action,evidence:['i6']},{...action,id:'b',evidence:['i6']},{...action,id:'c',evidence:['i6']},{...action,id:'d',evidence:['i6']}];
 data.items.push({id:'i',kind:'work',title:'已关联',body:'',status:'待准备',areaId:'',milestoneId:'',links:[],version:'',next:'',updated:'2026-12-07',suggestionId:'a'});
 data.workLinks=[{workId:'w',route:'suggestion:b'},{workId:'missing',route:'suggestion:c'}];
 assert.deepEqual(unadoptedActions(list,data,state).map(a=>a.id),['c','d']);
 assert.deepEqual(unadoptedActions(list,data).map(a=>a.id),['b','c','d']);
 assert.deepEqual(list.map(a=>a.id),['a','b','c','d']);
});

test('conflicting observations of one branch never prove project knowledge current',()=>{
 const {data,state,snapshot}=fixture();data.projectView!.origin='remote';
 snapshot.managementSha=a;
 snapshot.engines.push({name:'主线工程',branch:'management',entry:'',sha:b,readme:'',message:''},{name:'主线复读',branch:'management',entry:'',sha:a,readme:'',message:''});
 snapshot.receipts=[{name:'研发',head:c,codeRef:b,summary:'',next:'',sequence:1,aligned:true}];
 let result=projectPicture(p,data,state,snapshot);
 assert.deepEqual(result.changed,[]);assert.deepEqual(result.unknown,['management']);assert.match(result.label,/部分来源未核对/);
 snapshot.engines.reverse();result=projectPicture(p,data,state,snapshot);
 assert.deepEqual(result.unknown,['management']);
 snapshot.engines.forEach(e=>{if(e.branch==='management')e.sha=a;});
 result=projectPicture(p,data,state,snapshot);
 assert.deepEqual(result.unknown,[]);assert.match(result.label,/所观测版本一致/);
});

test('project continuation includes research actions with provenance without declaring a work or authorization',()=>{
 const {data,state}=fixture();
 data.projectView!.value.actions=[{id:'next',title:'检查真实依据',topic:'firmware',reason:'需要核对当前证据',actor:'研发',kind:'研究',evidence:['i6']},{id:'other',title:'历史主题建议',topic:'old',reason:'历史',actor:'负责人',kind:'决定',evidence:['i7']}];
 const result=projectPicture(p,data,state),brief=pictureContext(result,'MGR',true,undefined,true),focused=pictureContext(result,'FW',false,'w');
 assert.match(brief,/历史或待核对的研究\/行动建议（须重新核对，非授权或已登记工作）：检查真实依据/);assert.match(brief,/需要核对当前证据/);assert.ok(brief.includes('https://github.com/a/b/issues/6'));
 assert.match(brief,/历史主题建议/);assert.doesNotMatch(focused,/历史主题建议/);
 assert.equal(state.works.length,4);assert.equal(data.projectView!.value.actions.length,2);
});

test('focused manager context includes linked domains rather than every unrelated topic',()=>{
 const {data,state}=fixture(),result=projectPicture(p,data,state);
 const all=pictureContext(result,'MGR',true),focused=pictureContext(result,'MGR',true,'w');
 assert.match(all,/历史研究/);assert.match(focused,/实际已有工程/);assert.doesNotMatch(focused,/历史研究/);
});

test('failed refresh retains readable knowledge but cannot prove any current source basis',()=>{
 const {data,state,snapshot}=fixture();data.projectView!.origin='remote';snapshot.managementSha=a;
 snapshot.receipts=[{name:'研发',head:c,codeRef:b,summary:'',next:'',sequence:1,aligned:true}];
 const good=projectPicture(p,data,state,snapshot);assert.match(good.label,/所观测版本一致/);
 const failed=projectPicture(p,data,state,snapshot,true);assert.equal(failed.view,good.view);assert.deepEqual(failed.unknown,['management','firmware','evidence']);assert.deepEqual(failed.changed,[]);assert.match(failed.label,/最近同步失败/);
 assert.match(pictureContext(failed,'MGR',true,undefined,true),/历史参考/);assert.match(pictureContext(failed,'MGR',true,undefined,true),/最近资料观测时间/);
 assert.match(projectPicture(p,data,state,snapshot,false).label,/所观测版本一致/);
});

test('non-M2 local project has usable goal and existing record context without inventing an overall assessment',()=>{
 const {data}=fixture();data.projectView=undefined;data.structure=undefined;data.description='研究实际问题';
 const area:Item={id:'local-area',kind:'area',title:'专题',body:'研究方向',status:'进行中',areaId:'',milestoneId:'',links:[],version:'',next:'',updated:'2026-12-07'};
 const rec:Item={...area,id:'note',kind:'knowledge',title:'实际原件',body:'不得自动复制的原文',status:'已记录',areaId:area.id,attachment:'C:\\private\\original.pdf'};
 data.items=[area,rec,{...rec,id:'root-note',title:'根资料',areaId:''}];
 const picture=projectPicture({...p,repo:'',managementRef:''},data);
 const text=pictureContext(picture,'',true,undefined,true);
 assert.match(text,/已登记项目目标（与认识原件分别保留）：研究实际问题/);assert.match(text,/尚无综合认识/);assert.match(text,/研究方向/);assert.match(text,/实际原件/);assert.match(text,/根资料/);assert.match(text,/未自动传输正文或附件/);assert.doesNotMatch(text,/private|不得自动复制/);
});
test('focused work retains direct original and exact revision even when not assigned a topic',()=>{
 const {data,state}=fixture();
 data.workLinks=[{workId:'other',route:'source:file:'+a+':'+encodeURIComponent('docs/report.md'),revision:a,location:'第2节'}];
 const result=projectPicture(p,data,state),text=pictureContext(result,'MGR',true,'other');
 assert.match(text,/本次工作的实际关联对象/);assert.ok(text.includes('https://github.com/a/b/blob/'+a+'/docs/report.md'));assert.match(text,/位置：第2节/);assert.doesNotMatch(text,/历史研究/);
 assert.doesNotMatch(pictureContext(result,'FW',false,'other'),/report.md/);
});
test('adopted and archived suggestions remain readable but are not repeated as next actions',()=>{
 const {data,state}=fixture();data.projectView!.value.actions=[{id:'a',title:'已关联建议',topic:'firmware',reason:'原因',actor:'研发',kind:'研究',evidence:['i6']}];
 data.workLinks=[{workId:'w',route:'suggestion:a'}];let result=projectPicture(p,data,state);
 assert.equal(result.domains[0].actions.length,1);assert.equal(result.pendingActions?.length,0);assert.doesNotMatch(pictureContext(result,'MGR',true),/已关联建议/);
 data.workLinks=[];data.archived=true;result=projectPicture(p,data,state);
 assert.equal(result.pendingActions?.length,0);assert.match(pictureContext(result,'MGR',true),/项目已结束或归档/);
});

 test('partial refresh does not turn retained knowledge or structure into current verified files',()=>{
 const {data,state,snapshot}=fixture();data.projectView!.origin='remote';snapshot.managementSha=a;snapshot.receipts=[{name:'研发',head:c,codeRef:b,summary:'',next:'',sequence:1,aligned:true}];
 snapshot.viewObservation='failed';snapshot.structureObservation='absent';snapshot.issueCoverage='partial';snapshot.errors=['项目认识：读取失败'];
 const result=projectPicture(p,data,state,snapshot);assert.equal(result.view,data.projectView);assert.match(result.label,/本次认识未完整核对/);assert.ok(result.observation?.viewIncomplete);assert.ok(result.observation?.notices?.some(x=>x.includes('保留旧结构')));assert.match(pictureContext(result,'MGR',true),/本次资料核对存在未完成项/);
 snapshot.viewObservation='available';snapshot.projectView=data.projectView!.value;snapshot.structureObservation='available';snapshot.errors=[];snapshot.issueCoverage='complete';
 assert.match(projectPicture(p,data,state,snapshot).label,/所观测版本一致/);
 });

 test('returned or reopened work retains original but never calls it a current candidate',()=>{
 const {data,state}=fixture(),w=state.works[0];w.submission={id:'old',version:'v1',reference:'https://github.com/a/b/blob/'+a+'/README.md',note:'原提交'};w.state='assigned';
 let picture=projectPicture(p,data,state);assert.equal(picture.submissionStates?.w,'historical');assert.match(pictureContext(picture,'FW',false),/历史提交（非当前候选）：w · v1/);assert.doesNotMatch(pictureContext(picture,'FW',false),/当前提交（非自动验收）：w/);assert.ok(picture.domains[0].sources.some(s=>s.url===w.submission!.reference));
 w.state='submitted';picture=projectPicture(p,data,state);assert.equal(picture.submissionStates?.w,'review');assert.match(pictureContext(picture,'FW',false),/当前提交（非自动验收）：w/);
 });

test('unassigned selected work does not collect every unassigned domain or unrelated linked object',()=>{
 const {data,state}=fixture();state.works[0].responsible='';state.works[2].responsible='';
 data.workLinks=[{workId:'w',route:'source:file:'+a+':chosen.md'},{workId:'old',route:'source:file:'+a+':unrelated.md'}];
 const picture=projectPicture(p,data,state),text=pictureContext(picture,'',false,'w');
 assert.match(text,/chosen.md/);assert.doesNotMatch(text,/unrelated.md|历史研究/);
 assert.doesNotMatch(pictureContext(picture,'',false),/实际已有工程|历史研究|chosen.md/);
});

test('deliberately bounded document pre-reading is visible in context without misrepresenting a network failure',()=>{
 const {data,state,snapshot}=fixture();snapshot.documentsLimited=true;
 const result=projectPicture(p,data,state,snapshot);
 assert.match(pictureContext(result,'MGR',true),/仅预读部分索引文档/);assert.equal(result.observation?.failed,false);
});

test('ordinary project shows actual work across domains even without formal management or an understanding file',()=>{
 const {data}=fixture();data.projectView=undefined;data.structure=undefined;data.description='实际研究';
 const area:Item={id:'a1',kind:'area',title:'专题',body:'研究范围',status:'进行中',areaId:'',milestoneId:'',links:[],version:'',next:'',updated:'2026-12-07'};
 const work:Item={...area,id:'local-work',kind:'work',title:'实际研究工作',areaId:'a1',next:'查证原件',assignee:'本人'};
 data.items=[area,work,{...work,id:'completed',title:'已完成的历史工作',status:'已完成'}];
 const picture=projectPicture({...p,repo:'',managementRef:''},data);
 assert.deepEqual(picture.ordinaryWorks?.map(i=>i.id),['local-work']);
 const text=pictureContext(picture,'',true,undefined,true);
 assert.match(text,/实际普通项目工作/);assert.match(text,/实际研究工作/);assert.match(text,/查证原件/);assert.match(text,/不等于正式分配或接受/);
 data.archived=true;assert.deepEqual(projectPicture({...p,repo:'',managementRef:''},data).ordinaryWorks,[]);
});

 test('compact knowledge prioritizes active domains and groups duplicate historical versions',()=>{
 const {data,state}=fixture();const picture=projectPicture(p,data,state);const domain=picture.domains.find(d=>d.works.some(w=>w.id==='w'))!;assert.ok(domain);
 domain.sources=[{id:'historical',title:'历史同一文件',url:'https://github.com/a/b/blob/'+a+'/same.md'},{id:'file:current',title:'当前同一文件',url:'https://github.com/a/b/blob/'+b+'/same.md'},{id:'other-source',title:'另一原件',url:'https://github.com/a/b/blob/'+b+'/other.md'}];
 picture.domains=[...Array.from({length:25},(_,i)=>({route:'empty:'+i,title:'空领域'+i,parent:'',works:[],records:[],sources:[],actions:[],submissions:[]})),domain];
 const brief=pictureContext(picture,'MGR',true,undefined,true);assert.match(brief,/当前同一文件/);assert.match(brief,/另一原件/);assert.doesNotMatch(brief,/历史同一文件/);assert.match(brief,/其余领域从项目知识入口读取/);
 });

test('an unresolved empty observation is not omitted from AI context',()=>{
 const {data,snapshot}=fixture();data.description='';data.items=[];data.projectView=undefined;data.structure=undefined;
 const result=projectPicture(p,data,undefined,{...snapshot,projectView:undefined,structure:undefined,entryAlternatives:['project/INDEX.md'],errors:['实际登记位置错误']},false,'登记位置找不到正式记录');
 const text=pictureContext(result,'',true,undefined,true);
 assert.match(text,/不能将登记位置缺失当作空项目/);assert.match(text,/登记位置找不到正式记录/);
});

test('historical understanding does not replace the registered project purpose or present old research as current',()=>{
 const {data,state,snapshot}=fixture();data.description='旧本地简介';state.definition={purpose:'现行正式项目目标',success:'可验证成果',owner:'负责人'} as State['definition'];
 const picture=projectPicture(p,data,state,snapshot);assert.equal(understandingTitle(picture),'历史项目认识');assert.equal(picture.localGoal,'现行正式项目目标');const context=pictureContext(picture,'MGR',true);assert.match(context,/正式管理记录中的项目目标：现行正式项目目标/);assert.match(context,/历史认识中的项目目标（仅供回顾）：产品/);assert.doesNotMatch(context,/旧本地简介/);
 data.projectView!.origin='remote';assert.equal(understandingTitle(projectPicture(p,data,state,snapshot)),'共享项目认识（来源待核对）');data.projectView!.origin='local';assert.equal(understandingTitle(projectPicture(p,data,state,snapshot)),'本地项目认识');
});


test('formal purpose and cached management status remain distinct from historical and unverified understanding',()=>{
 const {data,state,snapshot}=fixture();state.definition={kind:'define',purpose:'正式目的',scope:'范围',success:'条件',owner:'负责人',constraints:'边界'};data.description='旧本地简介';data.projectView!.origin='remote';data.projectView!.value.actions=[{id:'a',title:'待查建议',topic:'firmware',reason:'依据',actor:'研发',kind:'研究',evidence:['i6']}];
 const stale=projectPicture(p,data,state,snapshot,false,'登记来源未核对');const packet=pictureContext(stale,'MGR',true);
 assert.match(packet,/历史正式管理记录中的项目目标（现行来源未核对）：正式目的/);assert.match(packet,/只能作为历史记录，不代表当前授权或接受/);assert.match(packet,/历史或待核对的研究\/行动建议/);assert.doesNotMatch(packet,/旧本地简介/);
 snapshot.managementSha=a;snapshot.receipts=[{name:'研发',head:c,codeRef:b,summary:'',next:'',sequence:1,aligned:true}];const fresh=pictureContext(projectPicture(p,data,state,snapshot),'MGR',true);assert.match(fresh,/正式管理记录中的项目目标：正式目的/);assert.match(fresh,/研究\/行动建议（非授权或已登记工作）：待查建议/);assert.doesNotMatch(fresh,/历史或待核对的研究/);
});


test('projection-only change does not force self-invalidating review, but original SHA and other unknown sources remain visible',()=>{
 const {data,state,snapshot}=fixture();data.projectView!.origin='remote';snapshot.indexPath=p.index;snapshot.viewObservation='available';snapshot.projectView=data.projectView!.value;snapshot.viewProjectionOnly={base:a,head:b,path:'docs/PROJECT_VIEW.json'};
 let r=projectPicture(p,data,state,snapshot);assert.equal(r.projectionOnly,'management');assert.deepEqual(r.changed,['management']);assert.equal(recognitionNeedsReview(r),true);
 snapshot.receipts=[{name:'研发',head:c,codeRef:b,summary:'',next:'',sequence:1,aligned:true}];r=projectPicture(p,data,state,snapshot);assert.match(r.label,/仅认识投影文件变化/);assert.equal(recognitionNeedsReview(r),false);assert.match(pictureContext(r,'MGR',true),/保留原依据 SHA/);assert.equal(data.projectView!.value.basis[0].sha,a);
 snapshot.viewProjectionOnly.head=c;r=projectPicture(p,data,state,snapshot);assert.equal(recognitionNeedsReview(r),true);assert.equal(r.projectionOnly,undefined);
 snapshot.viewProjectionOnly.head=b;snapshot.indexPath='other/INDEX.md';r=projectPicture(p,data,state,snapshot);assert.equal(recognitionNeedsReview(r),true);assert.equal(r.projectionOnly,undefined);
});


test('wrong knowledge entry cannot establish shared recognition even when branch SHA agrees',()=>{
 const {data,state,snapshot}=fixture();data.projectView!.origin='remote';snapshot.managementSha=a;snapshot.indexPath='other/INDEX.md';snapshot.viewObservation='available';snapshot.projectView=data.projectView!.value;snapshot.receipts=[{name:'研发',head:c,codeRef:b,summary:'',next:'',sequence:1,aligned:true}];
 const result=projectPicture(p,data,state,snapshot);assert.equal(recognitionNeedsReview(result),true);assert.match(result.label,/本次认识未完整核对/);assert.match(pictureContext(result,'MGR',true),/快照与登记知识入口不一致/);
});

test('cached formal result is explicitly historical in domain sources and AI context',()=>{
 const {data,state,snapshot}=fixture();const w=state.works[0];w.state='submitted';w.submission={id:'sub',version:'v1',reference:'https://github.com/a/b/commit/'+a,note:'证据'} as NonNullable<typeof w.submission>;
 const result=projectPicture(p,data,state,snapshot,false,'正式来源读取失败');assert.match(pictureContext(result,'MGR',true),/上次记录的成果状态（现行来源待核对）：当前提交/);assert.ok(result.domains.some(d=>d.sources.some(s=>s.title.includes('上次记录的成果状态'))));assert.equal(result.submissionStates?.[w.id],'review');
});


test('bounded domain continuation preserves prioritized fixed judgment evidence instead of replacing it with browse association',()=>{
 const {data,state}=fixture();const view=data.projectView!.value;
 const old='https://github.com/a/b/blob/'+a+'/README.md',current='https://github.com/a/b/blob/'+b+'/README.md',proof='https://github.com/a/b/commit/'+c;
 view.sources.push({id:'fixed',title:'本判断的固定原件',url:old},{id:'proof',title:'本判断的实际证据',url:proof});view.topics[0].evidence=['fixed','proof','i6'];
 const result=projectPicture(p,data,state),brief=pictureContext(result,'MGR',true,undefined,true),focused=pictureContext(result,'FW',false,'w');
 assert.ok(result.domains[0].sources.some(s=>s.url===current));assert.ok(brief.includes(old));assert.ok(brief.includes(proof));assert.ok(!brief.includes(current));assert.ok(focused.includes(old));assert.ok(focused.includes(current));
 assert.deepEqual(view.topics[0].evidence,['fixed','proof','i6']);
});


test('long evolving recognition retains both edges and explicit omission within a bounded reading packet',()=>{
 const {data,state}=fixture();const view=data.projectView!.value;
 view.summary='目标和业务边界'+ '中间历史'.repeat(800)+'实际后续修订仍未完成现场验证';
 view.topics[0].understanding='原始认识'+'背景'.repeat(400)+'新的实际成果';
 view.topics[0].gap='前置缺口'+'背景'.repeat(200)+'最终验证未执行';
 const result=projectPicture(p,data,state),brief=pictureContext(result,'MGR',true,undefined,true);
 for(const term of ['目标和业务边界','实际后续修订仍未完成现场验证','原始认识','新的实际成果','前置缺口','最终验证未执行','中间省略'])assert.ok(brief.includes(term),term);
 assert.ok(Array.from(narrativeExcerpt('😀'.repeat(1500),160)).length<=160);
 assert.ok(!narrativeExcerpt('😀'.repeat(1500),160).includes('\uFFFD'));
 assert.equal(narrativeExcerpt('完整原件',160),'完整原件');
});


test('actual basis paths help locate changed evidence without substituting the original or asserting semantic change',()=>{
 const {data,state,snapshot}=fixture();data.projectView!.origin='remote';const v=data.projectView!.value;
 v.sources.push({id:'fixed',title:'原始固件证据',url:'https://github.com/a/b/blob/'+a+'/src/old.ts'});v.topics[0].evidence.unshift('fixed');snapshot.indexPath=p.index;snapshot.viewObservation='available';snapshot.projectView=v;
 v.sources.push({id:'other-fixed',title:'无关历史证据',url:'https://github.com/a/b/blob/'+a+'/other/file.ts'});v.topics[1].evidence.unshift('other-fixed');
 snapshot.viewBasisChanges={base:a,head:b,limited:false,files:[{path:'src/new.ts',previous:'src/old.ts',status:'renamed'},{path:'other/file.ts',status:'modified'}]};
 const result=projectPicture(p,data,state,snapshot);assert.equal(result.basisChanges?.affected[0].sourceSha,a);assert.match(result.basisChanges!.affected[0].url,new RegExp(a+'/src/old.ts'));
 const packet=pictureContext(result,'MGR',true,undefined,true);assert.match(packet,/src\/old.ts → src\/new.ts/);assert.match(packet,/路径与变化相交（保留原版本/);assert.match(packet,/不推定语义或验收/);assert.ok(packet.includes('https://github.com/a/b/compare/'+a+'...'+b));assert.match(packet,/other\/file.ts/);
 const focused=pictureContext(result,'FW',false,'w');assert.match(focused,/src\/old.ts → src\/new.ts/);assert.doesNotMatch(focused,/other\/file.ts/);assert.match(focused,/指定责任范围/);
 const newUrl='https://github.com/a/b/blob/'+b+'/src/new.ts',oldUrl='https://github.com/a/b/blob/'+a+'/src/old.ts';
 for(const context of [focused,portablePictureContext(result,'FW',false,'w')]){
  assert.ok(context.includes(oldUrl));assert.ok(context.includes('比较终点原件入口（待回读，不替代旧依据）：'+newUrl));
  assert.doesNotMatch(context,/other\/file.ts/);assert.ok(!context.includes('https://github.com/a/b/blob/'+b+'/src/old.ts'));
 }
 assert.equal(projectPicture(p,data,state,snapshot,true).basisChanges,undefined);snapshot.indexPath='other/INDEX.md';assert.equal(projectPicture(p,data,state,snapshot).basisChanges,undefined);
});


test('changed evidence endpoint pointers are bounded, deduplicated and never fabricated for removed or ambiguous paths',()=>{
 const {data,state,snapshot}=fixture(),v=data.projectView!.value;data.projectView!.origin='remote';
 const names=['removed.md','renamed old.md','duplicate.md','duplicate.md','ambiguous.md','third.md','fourth.md'];
 v.topics[0].evidence=names.map((path,i)=>{const id='fixed-'+i;v.sources.push({id,title:id,url:'https://github.com/a/b/blob/'+a+'/'+encodeURIComponent(path)});return id;});
 snapshot.indexPath=p.index;snapshot.viewObservation='available';snapshot.projectView=v;
 snapshot.viewBasisChanges={base:a,head:b,limited:false,files:[{path:'removed.md',status:'removed'},{path:'renamed new.md',previous:'renamed old.md',status:'renamed'},{path:'duplicate.md',status:'modified'},{path:'ambiguous.md',status:'added'},{path:'moved.md',previous:'ambiguous.md',status:'renamed'},{path:'third.md',status:'modified'},{path:'fourth.md',status:'modified'}]};
 const picture=projectPicture(p,data,state,snapshot);
 for(const context of [portablePictureContext(picture,'FW',false,'w'),pictureContext(picture,'FW',false,'w')]){
  const links=context.split('\n').filter(line=>line.startsWith('比较终点原件入口'));
  assert.equal(links.length,3);assert.ok(links.some(l=>l.endsWith('/renamed%20new.md')));assert.ok(links.some(l=>l.endsWith('/duplicate.md')));assert.ok(links.some(l=>l.endsWith('/third.md')));
  assert.ok(!links.some(l=>/removed\.md|ambiguous\.md|moved\.md|fourth\.md/.test(l)));assert.match(context,/其余比较终点原件从固定比较定位/);
 }
});

test('converging active domain evidence must preserve existing saved source identities and fixed links',()=>{
 const {data,state}=fixture(),v=data.projectView!.value,url='https://github.com/a/b/blob/'+a+'/history.md';
 v.sources.push({id:'historical-id',title:'完整旧原件',url},{id:'current-id',title:'当前判断依据',url:'https://github.com/a/b/blob/'+b+'/current.md'});
 v.topics[0].evidence=['historical-id','current-id'];data.workLinks=[{workId:'w',route:'source:historical-id',revision:a,location:'第2节'}];
 const prior=projectPicture(p,data,state);assert.equal(prior.linkedObjects?.[0].url,url);
 // Current reading priority is no longer the old evidence, but existing local object routes still resolve.
 v.topics[0].evidence=['current-id'];const next=projectPicture(p,data,state);
 assert.equal(next.linkedObjects?.[0].url,url);assert.equal(next.linkedObjects?.[0].revision,a);assert.equal(next.linkedObjects?.[0].missing,undefined);assert.match(pictureContext(next,'FW',false,'w'),/完整旧原件/);
});


test('all linked professional sources contribute to change impact, beyond first-read priorities',()=>{
 const {data,state,snapshot}=fixture(),v=data.projectView!.value;
 data.projectView!.origin='remote';
 v.sources.push({id:'priority',title:'优先但未变',url:'https://github.com/a/b/blob/'+a+'/intro.md'},{id:'later',title:'后位专业源码',url:'https://github.com/a/b/blob/'+a+'/src/logic.ts'},{id:'separate',title:'另一个领域的资料',url:'https://github.com/a/b/blob/'+a+'/src/other.ts'},{id:'unlinked',title:'没有关联的旧来源',url:'https://github.com/a/b/blob/'+a+'/src/forgotten.ts'});
 v.topics[0].evidence=['i6','priority','later'];v.topics[1].evidence=['i7','separate'];
 snapshot.indexPath=p.index;snapshot.viewObservation='available';snapshot.projectView=v;
 snapshot.viewBasisChanges={base:a,head:b,limited:false,files:[{path:'src/logic.ts',status:'modified'},{path:'src/other.ts',status:'modified'},{path:'src/forgotten.ts',status:'modified'}]};
 const picture=projectPicture(p,data,state,snapshot);
 assert.deepEqual(picture.basisChanges?.affected.map(x=>x.path),['src/other.ts']);
 assert.deepEqual(picture.basisChanges?.otherAffected.map(x=>x.path),['src/logic.ts']);
 assert.deepEqual(picture.basisChanges?.otherAffected[0].relations,['topic:firmware']);
 const focused=pictureContext(picture,'FW',false,'w');assert.match(focused,/其他关联证据路径与变化相交/);assert.match(focused,/src\/logic.ts/);assert.doesNotMatch(focused,/src\/other.ts/);assert.doesNotMatch(focused,/src\/forgotten.ts/);
 assert.match(pictureContext(picture,'MGR',true),/src\/other.ts/);
 const portable=portablePictureContext(picture,'FW',false,'w');
 assert.ok(portable.includes('https://github.com/a/b/compare/'+a+'...'+b));
 assert.match(portable,/其他关联证据路径与变化相交/);assert.match(portable,/src\/logic.ts/);
 assert.doesNotMatch(portable,/src\/other.ts|src\/forgotten.ts/);
 assert.doesNotMatch(portablePictureContext(picture,'OTHER',false,'w'),/compare\/|src\/logic.ts/);
 const allPortable=portablePictureContext(picture,'MGR',true);
 assert.match(allPortable,/src\/other.ts/);assert.match(allPortable,/src\/forgotten.ts/);
 assert.ok(allPortable.includes('https://github.com/a/b/blob/'+a+'/src/logic.ts'));
 snapshot.viewBasisChanges.limited=true;
 const partial=projectPicture(p,data,state,snapshot);
 assert.match(pictureContext(partial,'MGR',true),/差异清单未完整呈现/);
 assert.match(portablePictureContext(partial,'MGR',true),/差异清单或关联证据未完整呈现/);
 assert.equal(portablePictureContext(projectPicture(p,data,state,snapshot,true),'MGR',true),'');
});

test('portable shared context delivers fixed professional evidence without exporting local material or unrelated work',()=>{
 const {data,state,snapshot}=fixture(),v=data.projectView!.value;
 data.projectView!.origin='remote';
 const original='https://github.com/a/b/blob/'+a+'/research.md';
 v.sources.unshift({id:'professional',title:'固定专业原件',url:original},{id:'privateItem',title:'不应导出的本机标题',itemId:'private'});
 v.topics[0].evidence=['professional','privateItem','i6'];
 v.outputs=[{id:'deliverable',title:'专业产出',description:'专业方法与实际验证',sources:['professional','i6']}];
 v.actions=[{id:'suggest',title:'尚待研究',topic:'firmware',reason:'反例',actor:'研发',kind:'研究',evidence:['professional']}];
 const picture=projectPicture(p,data,state,snapshot);
 picture.rootRecords=[{title:'LOCAL_PRIVATE_SENTINEL',body:'LOCAL_PRIVATE_SENTINEL'} as Item];
 picture.linkedObjects=[{workId:'w',responsible:'FW',title:'LOCAL_PRIVATE_SENTINEL',local:true}];
 const all=portablePictureContext(picture,'MGR',true);
 assert.ok(all.includes(original));assert.match(all,/共享主要产出：专业产出/);assert.match(all,/另有 1 项依据/);assert.match(all,/来源仍待复核/);
 assert.doesNotMatch(all,/LOCAL_PRIVATE_SENTINEL|不应导出的本机标题|尚待研究/);
 const focused=portablePictureContext(picture,'FW',false,'w');
 assert.ok(focused.includes(original));assert.match(focused,/实际已有工程/);assert.doesNotMatch(focused,/历史研究|专业产出|LOCAL_PRIVATE_SENTINEL/);
 assert.doesNotMatch(portablePictureContext(picture,'OTHER',false,'w'),/固定专业原件/);
 assert.equal(portablePictureContext({...picture,observation:{failed:true}},'MGR',true),'');
 assert.equal(portablePictureContext({...picture,view:{...data.projectView!,origin:'local'}},'MGR',true),'');
});
