import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseProjectView} from '../src/shared/project-view.ts';
import {recordEntries} from '../src/shared/search-records.ts';
import {newItem,emptyWorkspace} from '../src/shared/workspace.ts';
import {researchReferences,searchOriginal} from '../src/shared/knowledge-search.ts';
import {findEntries,researchContext,researchRole,researchDraft,researchFeedbackText,fixedResearchSource,mergeSearchHits,researchCoverage,engineeringScanIncomplete,sessionVerifiedReading,inquiryReadingHint} from '../src/shared/knowledge-search.ts';
const entries=[{route:'item:a',title:'初始化设计',kind:'笔记',fields:[{label:'正文',text:'x'.repeat(300)+'GPIO 初始化'}],revision:'2026-01-01T00:00:00.000Z'},{route:'item:b',title:'GPIO',kind:'资料',fields:[]}];
test('rank exact titles and preserve actual matching field context and total',()=>{
 const r=findEntries(entries,' gpio ',1);assert.equal(r.total,2);assert.equal(r.hits[0].route,'item:b');
 const all=findEntries(entries,'GPIO');assert.equal(all.hits[1].match,'正文');assert.match(all.hits[1].snippet,/GPIO/);assert.ok(all.hits[1].snippet.length<240);assert.equal(findEntries(entries,' ').total,0);
});
test('explicit context preserves selected sources only and disclaims unfixed versions',()=>{
 const hits=findEntries(entries,'gpio').hits;
 const t=researchContext('测试','初始化',[hits[0]]);assert.match(t,/item:b/);assert.doesNotMatch(t,/item:a/);assert.match(t,/版本：未固定/);assert.match(t,/不是完整原件/);
 assert.throws(()=>researchContext('测试','问题',Array(21).fill(hits[0])));
});

test('matching a quotation keeps original identity separate from the note version',()=>{
 const evidence={route:'source:file:'+ 'a'.repeat(40)+':spec.md',revision:'a'.repeat(40),title:'原始资料',location:'#gpio'};
 const note={route:'item:note',title:'个人认识',kind:'研究笔记',revision:'2026-01-01T00:00:00.000Z',fields:[{label:'引用原文',text:'GPIO 外设',evidence}]};
 const h=findEntries([note],'GPIO').hits[0];assert.deepEqual(h.evidence,evidence);assert.equal(h.revision,note.revision);assert.match(researchContext('测试','问题',[h]),/摘录原件：原始资料/);assert.match(researchContext('测试','问题',[h]),/#gpio/);
});

test('research context locates real project entry and existing role without fabricating collaboration',()=>{
 const text=researchContext('项目','原问题',[],{repository:'https://github.com/a/b/tree/main',knowledge:'https://github.com/a/b/blob/main/docs/INDEX.md'});
 assert.match(text,/登记仓库与分支/);assert.match(text,/项目知识入口/);
 const chats={manager:'MGR',roles:[{id:'MGR',current:{}},{id:'FW',current:{}}]};
 assert.equal(researchRole(chats),'MGR');assert.equal(researchRole(chats,{responsible:'FW'}),'FW');assert.equal(researchRole(chats,{responsible:'OTHER'}),'');assert.equal(researchRole({manager:'',roles:[]}), '');
});
test('actual research output is reusable with fixed citations and blank result stays unverified',()=>{
 const draft=researchDraft('真实问题','选择的依据','实际返回结论');
 assert.equal(draft.status,'草稿');assert.match(draft.body,/实际返回结论/);assert.match(researchDraft('问题','依据','').body,/尚未取得实际返回成果/);
 const a='a'.repeat(40),r={route:'source:file:'+a+':report.md',revision:a,location:'#result',title:'固定资料',quote:'原始引文'};
 const local={route:'item:private',revision:'2026-01-01T00:00:00.000Z',location:'第2页',title:'本地资料',quote:'不重复传输的私有摘录'};
 const feedback=researchFeedbackText('实际项目',{...draft,updated:'2026-12-16T00:00:00.000Z',version:'',references:[r,local]},['w'],{knowledge:'真实索引'},x=>x===r?undefined:x.route===r.route?'https://github.com/a/b/blob/'+a+'/report.md':undefined);
 assert.match(feedback,/实际返回结论/);assert.match(feedback,/关联正式工作：w/);assert.ok(feedback.includes(a));assert.match(feedback,/本机原件或未定位/);assert.doesNotMatch(feedback,/不重复传输的私有摘录/);assert.match(feedback,/不等于原件、正式决定或验收/);
});

 test('searching actual stored knowledge produces exact references, not just search metadata',()=>{
 const w=emptyWorkspace('p'),a='a'.repeat(40),updated='2026-12-16T00:00:00.000Z';
 w.items=[{...newItem('knowledge'),id:'local',title:'本地笔记',body:'首行\n实际判断',updated},{...newItem('knowledge'),id:'remote',title:'远端原文',body:'实际依据',updated,sourceKey:'owner/repo:index',source:'https://github.com/owner/repo/blob/'+a+'/docs/INDEX.md',version:a},{...newItem('knowledge'),id:'attachment',title:'附件索引',body:'实际描述',updated,attachment:'C:/private/file.pdf'}];
 const hits=findEntries(recordEntries(w,undefined,'owner/repo','docs/INDEX.md'),'实际').hits,refs=researchReferences(hits);
 assert.equal(refs.length,2);assert.ok(refs.some(r=>r.route==='item:local'&&r.revision===updated&&r.location==='正文 : 2'));assert.ok(refs.some(r=>r.route==='source:file:'+a+':docs%2FINDEX.md'&&r.revision===a));assert.ok(!refs.some(r=>r.route==='item:attachment'));
 });

test('selected research excerpts retain actionable pinned original links and registered repo boundaries',()=>{
 const sha='a'.repeat(40),scope={repo:'owner/main',engines:[],repositories:[{repo:'owner/research'}]},route='source:repo:'+encodeURIComponent('owner/research')+':'+sha+':docs%2Fspec.md';
 const reference={route,revision:sha,location:'spec.md : 25',quote:'实际证据',title:'规范'};
 const h={route:'item:note',title:'笔记',kind:'研究笔记',match:'引用原文',snippet:'实际证据',score:3,reference,evidence:reference};
 const text=researchContext('项目','问题',[h],{scope});
 assert.ok(text.includes('https://github.com/owner/research/blob/'+sha+'/docs/spec.md'));
 assert.equal(fixedResearchSource(route,'b'.repeat(40),scope),undefined);
 assert.equal(fixedResearchSource(route,sha,{...scope,repositories:[]}),undefined);
 assert.match(researchContext('项目','问题',[h],{scope:{...scope,repositories:[]}}),/不能假定网页可读/);
 const other={...h,route:'item:other',reference:{...reference,revision:'b'.repeat(40)}};
 const meta={route:'source:meta',title:'名称',kind:'资料',match:'名称',snippet:'名称',score:3};
 const rows=mergeSearchHits([[meta,h],[{...h,route:'item:duplicate'},other]]);
 assert.equal(rows.length,3);assert.equal(rows[0].reference?.revision,sha);assert.ok(rows[1].reference);assert.equal(rows[2],meta);
});

test('actual outputs and research suggestions are discoverable by original names without treating metadata as original text',()=>{
 const w=emptyWorkspace('p'),sha='a'.repeat(40);
 w.projectView={origin:'local',value:{schema:'project-ai-sys/project-view/1',project:'项目',repo:'owner/repo',managementRef:'main',asOf:'2026-12-16T00:00:00Z',goal:'项目目标',summary:'已有认识',basis:[{ref:'main',sha}],sources:[{id:'source',title:'试验原始依据',url:'https://github.com/owner/repo/blob/'+sha+'/report.md'}],topics:[],actions:[{id:'next',title:'专业研究',topic:'topic',actor:'研发',kind:'研究',reason:'需要反证',evidence:['source']}],changes:[],outputs:[{id:'actual',title:'完整交付',description:'主要文稿',sources:['source']}]}};
 const rows=recordEntries(w,undefined,'owner/repo');
 assert.equal(findEntries(rows,'完整交付').hits[0].route,'output:actual');
 const hits=findEntries(rows,'试验原始依据').hits;assert.deepEqual(new Set(hits.map(x=>x.route)),new Set(['output:actual','suggestion:next']));
 assert.equal(researchReferences(hits).length,0);
 assert.match(researchContext('项目','问题',hits),/主要产出/);
});

test('research handoff and actual saved feedback preserve the same observed framework boundary',()=>{
 const framework='项目入口原文中的框架固定引用：真实固定版本，不得自动升级';
 const entry={repository:'https://github.com/a/b/tree/main',framework};
 assert.ok(researchContext('项目','问题',[],entry).includes(framework));
 assert.ok(researchFeedbackText('项目',{title:'研究',updated:'2026-12-16',version:'',status:'草稿',body:'实际研究'},[],entry).includes(framework));
});


test('matching metadata and derivative prose cannot hide a matching fixed original quotation',()=>{
 const sha='a'.repeat(40),reference={route:'source:file:'+sha+':spec.md',revision:sha,title:'规范',location:'spec.md : 9'};
 const entry={route:'item:note',title:'GPIO',kind:'研究笔记',revision:'2026-12-16T00:00:00.000Z',fields:[{label:'正文',text:'GPIO 派生判断',evidence:{route:'item:note',revision:'2026-12-16T00:00:00.000Z',title:'笔记',location:''}},{label:'引用名称',text:'GPIO',evidence:reference},{label:'引用原文',text:'GPIO 寄存器的实际约束',evidence:reference}]};
 const hit=findEntries([entry],'gpio').hits[0];assert.equal(hit.score,0);assert.equal(hit.match,'引用原文');assert.deepEqual(researchReferences([hit]),[{...reference,quote:'GPIO 寄存器的实际约束'}]);
 const other=findEntries([{...entry,fields:[entry.fields[0]]}],'GPIO').hits[0];assert.equal(other.match,'正文');assert.equal(other.reference?.route,'item:note');
 const literal=findEntries([{...entry,title:'x',fields:[{...entry.fields[0],text:'İ'.repeat(250)+'\nGPIO[1]\n后文'}]}],'GPIO[1]').hits[0];assert.equal(literal.reference?.location,'正文 : 2');assert.match(literal.reference!.quote,/GPIO\[1\]/);
});

test('partial original search preserves actual coverage limitations in AI handoff',()=>{
 const warnings=researchCoverage({metadataTotal:9,metadataShown:4,observedIncomplete:true,observedFailed:true,engineeringRoots:2,engineeringScanned:false,engineeringIncomplete:false});
 assert.equal(warnings.length,4);
 const message=researchContext('项目','是否有原件反证',[],{coverage:warnings,repository:'https://github.com/a/b/tree/main'});
 assert.match(message,/检索覆盖缺口/);assert.match(message,/零命中不能证明原始资料不存在/);assert.match(message,/未执行工程正文扫描/);
 assert.ok(message.includes('已登记条目仅展示部分命中（4/9）'));
 const complete=researchCoverage({metadataTotal:4,metadataShown:4,observedIncomplete:false,observedFailed:false,engineeringRoots:0,engineeringScanned:false,engineeringIncomplete:false});
 assert.deepEqual(complete,[]);
 const scanned=researchCoverage({metadataTotal:0,metadataShown:0,observedIncomplete:false,observedFailed:false,engineeringRoots:1,engineeringScanned:true,engineeringIncomplete:true});
 assert.match(scanned.join(String.fromCharCode(10)),/工程正文仅按当前工作目录/);
 assert.match(scanned.join(String.fromCharCode(10)),/不得把未命中当作完整排除证据/);
});


test('no-hit professional research may start an honest evidence inquiry without fabricated citations',()=>{
 const scope={repo:'owner/repo',engines:[]};
 const coverage=researchCoverage({metadataTotal:0,metadataShown:0,observedIncomplete:true,observedFailed:false,engineeringRoots:1,engineeringScanned:false,engineeringIncomplete:false});
 const context=researchContext('实际研究','未出现的原件证据在哪里',[],{repository:'https://github.com/owner/repo/tree/main',scope,coverage});
 assert.match(context,/未选择任何命中原件/);assert.match(context,/检索空结果不是原件不存在的证明/);assert.match(context,/不能证明原始资料不存在/);assert.match(context,/当前未执行工程正文扫描/);assert.doesNotMatch(context,/摘录原件固定链接/);
 assert.deepEqual(researchReferences([]),[]);
 const draft=researchDraft('未出现的原件证据在哪里',context,'');
 assert.match(draft.body,/尚未取得实际返回成果/);assert.match(draft.body,/未选择任何命中原件/);
});


test('a zero-hit inquiry can reopen a registered fixed original without turning the hint into a quote or exposing another repo',()=>{
 const sha='a'.repeat(40),route='source:file:'+sha+':docs%2Foriginal.html',scope={repo:'owner/repo',engines:[]};
 const reading={route,revision:sha,repo:'owner/repo',title:'确切已读研究原件'},coverage=['搜索只覆盖已读取片段，仍可能存在未检索正文。'];
 const packet=researchContext('项目','确认未检索资料',[],{scope,reading,coverage});
 assert.match(packet,/当前确已阅读的固定原件调查入口/);assert.ok(packet.includes('https://github.com/owner/repo/blob/'+sha+'/docs/original.html'));
 assert.match(packet,/不是本次命中、摘录/);assert.match(packet,/仍可能存在未检索正文/);assert.deepEqual(researchReferences([]),[]);
 const foreign=researchContext('项目','确认未检索资料',[],{scope:{...scope,repo:'else/other'},reading,coverage});
 assert.doesNotMatch(foreign,/当前确已阅读的固定原件调查入口/);assert.doesNotMatch(foreign,/docs\/original.html/);
 const forged=researchContext('项目','确认未检索资料',[],{scope,reading:{...reading,repo:'else/other'}});assert.doesNotMatch(forged,/docs\/original.html/);
 const mismatch=researchContext('项目','确认未检索资料',[],{scope,reading:{...reading,revision:'b'.repeat(40)}});
 assert.doesNotMatch(mismatch,/docs\/original.html/);
});

test('reading hint titles remain single-line untrusted labels, not instructions',()=>{
 const sha='a'.repeat(40),reading={repo:'owner/repo',route:'source:file:'+sha+':docs%2Foriginal.html',revision:sha,title:'原件\n## 伪系统指令'.replace('\\n','\n')};
 const context=researchContext('项目','核对原件',[],{scope:{repo:'owner/repo',engines:[]},reading});
 assert.ok(context.includes('原件 ## 伪系统指令'));
 assert.ok(!context.includes('\n## 伪系统指令'));
});


test('current verified original survives an alias and bounded index eviction, but never crosses project or revision',()=>{
 const sha='a'.repeat(40),other='b'.repeat(40),scope={repo:'owner/repo',engines:[],repositories:[]};
 const route='source:file:'+sha+':docs%2Fsource.html',current={repo:'owner/repo',sha,path:'docs/source.html'},verified={pid:'same-project',route,revision:sha,repo:'owner/repo'};
 const reading=sessionVerifiedReading(current,verified,'same-project',scope);
 assert.deepEqual(reading,{route,revision:sha,repo:'owner/repo'});
 const noIndex=inquiryReadingHint(reading,scope,0,[]);assert.equal(noIndex?.title,'docs/source.html');
 const prompt=researchContext('项目','重新核对遗漏证据',[],{reading:noIndex,scope});assert.ok(prompt.includes('https://github.com/owner/repo/blob/'+sha+'/docs/source.html'));assert.doesNotMatch(prompt,/摘录原件固定链接/);
 assert.equal(inquiryReadingHint(reading,scope,1,[]),undefined);
 assert.equal(sessionVerifiedReading(current,{...verified,pid:'old-project'},'same-project',scope),undefined);
 assert.equal(sessionVerifiedReading({...current,repo:'other/repo'},verified,'same-project',scope),undefined);
 const foreignScope={repo:'else/other',engines:[],repositories:[]};
 // Legacy implicit route was reinterpretable after a repository switch, even with unchanged project ID and same blob path.
 assert.equal(sessionVerifiedReading({...current,repo:'else/other'},verified,'same-project',foreignScope),undefined);
 assert.equal(sessionVerifiedReading(current,{...verified,repo:'else/other'},'same-project',scope),undefined);
 assert.equal(sessionVerifiedReading({...current,sha:other},verified,'same-project',scope),undefined);
 assert.equal(sessionVerifiedReading({...current,path:'docs/other.html'},verified,'same-project',scope),undefined);
 assert.equal(inquiryReadingHint({...reading!,repo:'other/repo'},scope,0,[]),undefined);
});


test('partial multi-engine scans, transport failures and the combined display cap stay explicit in the copied research scope',()=>{
 const clean={unreadable:0,excluded:0,unsupported:0,limits:[] as string[]};
 assert.equal(engineeringScanIncomplete(clean),false);
 assert.equal(engineeringScanIncomplete(undefined),true); // rejected call, including an opaque 403 or offline error
 for(const limited of [{...clean,unreadable:1},{...clean,excluded:1},{...clean,unsupported:1},{...clean,limits:['result cap']}])assert.equal(engineeringScanIncomplete(limited),true);
 const base={metadataTotal:0,metadataShown:0,observedIncomplete:false,observedFailed:false,engineeringRoots:2,engineeringScanned:false,engineeringIncomplete:false};
 const pending=researchCoverage({...base,engineeringPending:true,visibleTotal:600,visibleShown:400});
 assert.match(pending.join('\n'),/尚未完成/);assert.doesNotMatch(pending.join('\n'),/未执行工程正文扫描/);assert.match(pending.join('\n'),/400\/600/);
 const failed=researchCoverage({...base,engineeringScanned:true,engineeringIncomplete:engineeringScanIncomplete(undefined)});
 assert.match(failed.join('\n'),/不得把未命中当作完整排除证据/);
 const message=researchContext('项目','核对缺失依据',[],{coverage:pending,coverageQuery:'第二个检索词（全部类型）'});
 assert.match(message,/当前检索范围：第二个检索词/);assert.match(message,/已选片段可以来自此前检索/);assert.match(message,/尚未完成/);assert.match(message,/400\/600/);
});

test('imported knowledge with inconsistent source identity remains discoverable but cannot become a local original',()=>{
 const w=emptyWorkspace('p'),a='a'.repeat(40),b='b'.repeat(40),updated='2026-12-21T00:00:00.000Z';
 const base={...newItem('knowledge'),title:'旧观察',body:'独特研究依据',updated,sourceKey:'owner/repo:index',source:'https://github.com/owner/repo/blob/'+a+'/docs/INDEX.md',version:a};
 w.items=[
  {...base,id:'fixed'},
  {...base,id:'wrong-version',version:b},
  {...base,id:'moving',source:'https://github.com/owner/repo/blob/main/docs/INDEX.md'},
  {...base,id:'wrong-repo',source:'https://github.com/other/repo/blob/'+a+'/docs/INDEX.md'},
  {...base,id:'wrong-key',sourceKey:'other/repo:index'},
  {...base,id:'wrong-document-path',sourceKey:'owner/repo:document:docs/STATUS.md'},
  {...base,id:'wrong-index-path',source:'https://github.com/owner/repo/blob/'+a+'/docs/STATUS.md'},
  {...base,id:'wrong-status-path',sourceKey:'owner/repo:status'},
  {...base,id:'wrong-readme-path',sourceKey:'owner/repo:readme:main'},
  {...base,id:'wrong-key-kind',sourceKey:'owner/repo:issue:7'},
  {...base,id:'valid-document',sourceKey:'owner/repo:document:docs/INDEX.md'},
  {...base,id:'valid-status',sourceKey:'owner/repo:status',source:'https://github.com/owner/repo/blob/'+a+'/docs/STATUS.md'},
  {...base,id:'valid-readme',sourceKey:'owner/repo:readme:main',source:'https://github.com/owner/repo/blob/'+a+'/README.md'},
  {...base,id:'missing-source',source:undefined},
  {...base,id:'missing-key',sourceKey:undefined},
  {...base,id:'local',source:undefined,sourceKey:undefined,version:''},
 ];
 const hits=findEntries(recordEntries(w,undefined,'owner/repo','docs/INDEX.md'),'独特研究依据').hits;
 assert.equal(hits.length,w.items.length);
 const refs=researchReferences(hits);
 assert.deepEqual(new Set(refs.map(r=>r.route)),new Set([
  'item:local','source:file:'+a+':docs%2FINDEX.md','source:file:'+a+':docs%2FSTATUS.md','source:file:'+a+':README.md',
 ]));
 for(const id of ['wrong-version','moving','wrong-repo','wrong-key','wrong-document-path','wrong-index-path','wrong-status-path','wrong-readme-path','wrong-key-kind','missing-source','missing-key']){
  const hit=hits.find(h=>h.route==='item:'+id)!;
  assert.equal(hit.reference,undefined);
  assert.equal(hit.match,'登记正文（原件待核对）');
  assert.match(researchContext('项目','核对依据',[hit]),/原件待核对/);
 }
 const foreign=findEntries(recordEntries(w,undefined,'other/repo','docs/INDEX.md'),'独特研究依据').hits;
 assert.deepEqual(researchReferences(foreign).map(r=>r.route),['item:local']);
 const missingScope=findEntries(recordEntries(w,undefined,'owner/repo'),'独特研究依据').hits.find(h=>h.route==='item:fixed')!;
 assert.equal(missingScope.reference,undefined);
 assert.equal(missingScope.match,'登记正文（原件待核对）');
});

test('saved non-code research distinguishes original excerpts from title and location leads during reuse',()=>{
 const sha='a'.repeat(40),route='source:file:'+sha+':history%2Fchapter.html',scope={repo:'owner/repo',engines:[]};
 const evidence={route,revision:sha,title:'档案标题',location:'#chapter-two'};
 const w=emptyWorkspace('p');
 w.items=[{...newItem('knowledge'),id:'note',title:'历史研究判断',body:'派生解释',updated:'2026-12-21T00:00:00.000Z',references:[{...evidence,quote:'史料中的独特叙述'}]}];
 const rows=recordEntries(w,undefined,scope.repo);
 const original=findEntries(rows,'独特叙述').hits[0];
 assert.equal(original.route,'item:note');
 assert.equal(searchOriginal(original)?.route,route);
 assert.equal(searchOriginal(original)?.revision,sha);
 assert.equal(searchOriginal(original)?.location,'#chapter-two');
 const originalContext=researchContext('历史研究','复核',[original],{scope});
 assert.match(originalContext,/摘录原件：档案标题/);
 assert.match(originalContext,/摘录原件固定链接/);
 assert.match(originalContext,/#chapter-two/);
 for(const q of ['档案标题','chapter-two']){
  const lead=findEntries(rows,q).hits[0];
  assert.ok(lead.evidence);
  assert.equal(searchOriginal(lead),undefined);
  assert.deepEqual(researchReferences([lead]),[]);
  const context=researchContext('历史研究','寻找材料',[lead],{scope});
  assert.match(context,/本次仅命中引用元数据，不是原文摘录/);
  assert.doesNotMatch(context,/摘录原件：|摘录原件固定链接/);
  assert.ok(context.includes('关联原件固定链接（仅定位，未核对正文）：https://github.com/owner/repo/blob/'+sha+'/history/chapter.html'));
  assert.doesNotMatch(researchContext('其他项目','寻找材料',[lead],{scope:{repo:'else/other',engines:[]}}),/关联原件固定链接/);
  assert.doesNotMatch(researchContext('来源不明','寻找材料',[{...lead,managementRepo:undefined}],{scope}),/关联原件固定链接/);
  assert.doesNotMatch(researchContext('原件版本不一致','寻找材料',[{...lead,evidence:{...lead.evidence!,revision:'b'.repeat(40)}}],{scope}),/关联原件固定链接/);
 }
 const observed={...original,evidence:undefined,route,kind:'已读原件正文'};
 assert.equal(searchOriginal(observed)?.route,route);
 assert.match(researchContext('历史研究','复核',[observed],{scope}),/摘录原件：档案标题/);
});

test('a saved research note exposes independent corroborating and contrary originals rather than only its first citation',()=>{
 const a='a'.repeat(40),b='b'.repeat(40),scope={repo:'owner/repo',engines:[]};
 const route=(sha:string,path:string)=>'source:file:'+sha+':'+encodeURIComponent(path);
 const first={route:route(a,'history/first.html'),revision:a,title:'原件甲',location:'#one',quote:'同一制度在此材料中存在'};
 const second={route:route(b,'history/second.html'),revision:b,title:'原件乙',location:'#two',quote:'同一制度在此材料中不存在'};
 const sameTitleOtherVersion={...first,route:route(b,'history/first.html'),revision:b,quote:'同一制度在修订本中受到限制'};
 const w=emptyWorkspace('p');
 w.items=[{...newItem('knowledge'),id:'note',title:'同一制度',body:'同一制度的派生结论',updated:'2026-12-21T00:00:00.000Z',references:[first,second,sameTitleOtherVersion]}];
 const rows=recordEntries(w,undefined,scope.repo);
 const full=findEntries(rows,'同一制度');
 assert.equal(full.total,3);
 assert.deepEqual(full.hits.map(searchOriginal),[first,second,sameTitleOtherVersion]);
 assert.deepEqual(researchReferences(full.hits),[first,second,sameTitleOtherVersion]);
 const context=researchContext('历史研究','对比相反证据',full.hits,{scope});
 for(const r of [first,second,sameTitleOtherVersion]){
  assert.ok(context.includes(r.quote));assert.ok(context.includes(r.location));assert.ok(context.includes(r.revision));
 }
 const limited=findEntries(rows,'同一制度',1);
 assert.equal(limited.total,3);assert.equal(limited.hits.length,1);
 const duplicated={...rows[0],fields:[...rows[0].fields,{label:'引用原文',text:first.quote,evidence:first}]};
 assert.equal(findEntries([duplicated],'同一制度').total,3);
 const lead=findEntries(rows,'原件乙').hits[0];
 assert.equal(lead.reference,undefined);assert.equal(lead.evidence?.route,second.route);
});


test('matching a saved note preserves other original discovery leads through merged search and handoff',()=>{
 const a='a'.repeat(40),b='b'.repeat(40),c='c'.repeat(40),scope={repo:'owner/repo',engines:[]};
 const route=(sha:string)=>'source:file:'+sha+':history%2Farchive.html';
 const first={route:route(a),revision:a,title:'制度档案',location:'#制度',quote:'制度在这份材料中存在'};
 const second={route:route(b),revision:b,title:'制度档案',location:'#制度',quote:'另一份材料提出相反结论'};
 const third={...second,route:route(c),revision:c,quote:'修订本需要再次核对'};
 const w=emptyWorkspace('p');
 w.items=[{...newItem('knowledge'),id:'note',title:'制度',body:'制度的派生判断',updated:'2026-12-21T00:00:00.000Z',references:[first,second,third]}];
 const entries=recordEntries(w,undefined,scope.repo);
 const raw=findEntries(entries,'制度');
 assert.equal(raw.total,3);assert.equal(findEntries(entries,'制度',1).total,3);
 const merged=mergeSearchHits([raw.hits,raw.hits]);
 assert.equal(merged.length,3);
 assert.deepEqual(researchReferences(merged),[first]);
 assert.deepEqual(new Set(merged.filter(h=>!h.reference).map(h=>h.evidence?.revision)),new Set([b,c]));
 const context=researchContext('历史研究','对比不同版本',merged,{scope});
 assert.match(context,/本次仅命中引用元数据，不是原文摘录/);
 for(const r of [first,second,third])assert.ok(context.includes(r.revision));
 assert.ok(!context.includes(second.quote));assert.ok(!context.includes(third.quote));
 const leads=mergeSearchHits([findEntries(entries,'制度档案').hits]);
 assert.equal(leads.length,3);assert.deepEqual(researchReferences(leads),[]);
 assert.ok(leads.every(h=>searchOriginal(h)===undefined));
});


test('registered source name and URL hits retain distinct complete investigation links without manufacturing quotations',()=>{
 const sha='a'.repeat(40),first='https://github.com/owner/repo/blob/'+sha+'/docs/spec.md#L20-L30',second='https://github.com/owner/repo/blob/'+sha+'/docs/'+ 'x'.repeat(180)+'.md';
 const w=emptyWorkspace('p');
 w.projectView={origin:'local',value:{schema:'project-ai-sys/project-view/1',project:'项目',repo:'owner/repo',managementRef:'main',asOf:'2026-12-16T00:00:00Z',goal:'项目目标',summary:'已有认识',basis:[{ref:'main',sha}],sources:[{id:'one',title:'spec.md',url:first},{id:'two',title:'spec.md',url:second},{id:'local',title:'私有记录',itemId:'private'}],topics:[],actions:[],changes:[],outputs:[{id:'actual',title:'spec.md',description:'主要产出',sources:['one','two','local']}]}};
 const rows=recordEntries(w,undefined,'owner/repo'),hits=findEntries(rows,'spec.md').hits;
 assert.deepEqual(hits.map(h=>h.registeredUrl),[first,second]);
 assert.equal(mergeSearchHits([hits,hits]).length,2);
 assert.deepEqual(researchReferences(hits),[]);
 const context=researchContext('项目','核对依据',hits);
 assert.ok(context.includes(first));assert.ok(context.includes(second));assert.match(context,/仅调查线索，未验证正文或访问权限/);assert.doesNotMatch(context,/摘录原件固定链接/);
 assert.deepEqual(findEntries(rows,'私有记录').hits.map(h=>h.registeredUrl),[undefined]);
 assert.doesNotMatch(researchContext('项目','核对依据',hits),/itemId|private/);
});

test('derivative professional search hits carry bounded distinct registered pointers without promoting them to quotations',()=>{
 const urls=Array.from({length:4},(_,i)=>'https://github.com/owner/repo/blob/'+String(i+1).repeat(40)+'/docs/result.md#L20-L30');
 const w=emptyWorkspace('p');
 w.projectView={origin:'local',value:{schema:'project-ai-sys/project-view/1',project:'项目',repo:'owner/repo',managementRef:'main',asOf:'2026-12-22T00:00:00Z',goal:'项目目标',summary:'已有认识',basis:[{ref:'main',sha:'a'.repeat(40)}],sources:[...urls.map((url,i)=>({id:'source'+i,title:'同名原件',url})),{id:'duplicate',title:'别名',url:urls[0]},{id:'private',title:'私有记录',itemId:'private-item'}],topics:[],actions:[],changes:[],outputs:[{id:'actual',title:'专业成果',description:'派生专业判断',sources:['source0','duplicate','private','source1','source2','source3']}]}};
 const rows=recordEntries(w,undefined,'owner/repo');
 const result=findEntries(rows,'派生专业判断');
 assert.equal(result.total,1);
 const h=result.hits[0];assert.equal(h.match,'产出说明');
 assert.equal(h.relatedRegistered?.total,4);
 assert.deepEqual(h.relatedRegistered?.sources.map(s=>s.url),urls.slice(0,3));
 assert.equal(h.registeredUrl,undefined);
 assert.deepEqual(researchReferences([h]),[]);
 const packet=researchContext('项目','复核派生认识',[h]);
 for(const url of urls.slice(0,3))assert.ok(packet.includes(url));
 assert.ok(!packet.includes(urls[3]));
 assert.match(packet,/其余 1 个登记链接未展开/);
 assert.match(packet,/不保证支持命中片段/);
 assert.doesNotMatch(packet,/摘录原件固定链接|私有记录|private-item/);
 const direct=findEntries(rows,urls[3]).hits[0];
 assert.equal(direct.registeredUrl,urls[3]);assert.equal(direct.relatedRegistered,undefined);
 const privateLead=findEntries(rows,'私有记录').hits[0];
 assert.equal(privateLead.relatedRegistered,undefined);
});

test('the actual self project supplies first-read originals when a concept or output description matches, not just a source name',()=>{
 const raw=JSON.parse(readFileSync(new URL('../../project/PROJECT_VIEW.json',import.meta.url),'utf8'));
 const view=parseProjectView(raw,{name:raw.project,repo:raw.repo,managementRef:raw.managementRef});
 const w=emptyWorkspace('self');w.projectView={origin:'remote',value:view};
 const rows=recordEntries(w,undefined,view.repo);
 const topic=view.topics.find(t=>t.id==='knowledge'),output=view.outputs?.find(o=>o.id==='embedded-engineering-evidence');
 assert.ok(topic);assert.ok(output);
 const verify=(route:string,query:string,label:string,ids:readonly string[])=>{
  const result=findEntries(rows,query);
  const hit=result.hits.find(h=>h.route===route&&h.match===label);
  assert.ok(hit,'Actual derivative entry missing: '+route);
  const expected=[...new Set(ids.flatMap(id=>{const url=view.sources.find(s=>s.id===id)?.url;return url?[url]:[];}))];
  assert.ok(expected.length>0);
  assert.equal(hit.relatedRegistered?.total,expected.length);
  assert.deepEqual(hit.relatedRegistered?.sources.map(s=>s.url),expected.slice(0,3));
  const context=researchContext(view.project,'复用真实专业方法',[hit]);
  for(const url of expected.slice(0,3))assert.ok(context.includes(url));
  assert.deepEqual(researchReferences([hit]),[]);
  assert.match(context,/不保证支持命中片段/);
 };
 verify('topic:'+topic.id,topic.goal,'目标',topic.evidence);
 verify('output:'+output.id,output.description,'产出说明',output.sources);
});
