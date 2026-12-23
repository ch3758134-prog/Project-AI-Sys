import type {Project,RemoteSnapshot} from './types.ts';
import type {Workspace,Item} from './workspace.ts';
import type {State,Work} from './management.ts';
import {workInContext} from './continuity.ts';
import {ordinaryWorkActivity,workLabel} from './project-assets.ts';
import {submissionStatus,submissionLabels} from './result-history.ts';
import type {SubmissionStatus} from './result-history.ts';
import {compareBasis,basisKey} from './project-view.ts';
import {parseFixedAssetRoute,fixedAssetUrl,projectRepositories,projectGitObject} from './asset-format.ts';
import type {ViewTopic,ViewSource,ViewAction,StoredProjectView} from './project-view.ts';

export type Domain={route:string;title:string;parent:string;topic?:ViewTopic;area?:Item;works:Work[];records:Item[];sources:ViewSource[];actions:ViewAction[];latest?:Work;submissions:Work[]};
type BasisIntersection={title:string;path:string;sourceSha:string;url:string;relations:string[]};
type BasisChange={base:string;head:string;compareUrl:string;files:{path:string;status:string;previous?:string}[];limited:boolean;affected:BasisIntersection[];otherAffected:BasisIntersection[]};
type LinkedObject={workId:string;responsible:string;title:string;url?:string;revision?:string;location?:string;local:boolean;missing?:boolean};
export type Picture={view?:StoredProjectView;domains:Domain[];unassigned:Work[];changed:string[];unknown:string[];repositoryRefs:{repo:string;name:string;branch:string;status:'observed'|'unavailable'|'failed'|'ambiguous';sha?:string;managementRef?:string;comparison?:NonNullable<NonNullable<RemoteSnapshot['repositories']>[number]['comparison']>;comparisonUrl?:string;comparisonError?:string}[];projectionOnly?:string;basisChanges?:BasisChange;label:string;observation?:{at?:string;failed:boolean;notices?:string[];viewIncomplete?:boolean;entryAlternatives?:string[];managementProblem?:string};localGoal?:string;goalSource?:'management'|'historical-management'|'local';rootRecords?:Item[];ordinaryWorks?:Item[];pendingActions?:ViewAction[];linkedObjects?:LinkedObject[];submissionStates?:Record<string,SubmissionStatus>;closed?:boolean};
const fullSha=/^[a-f0-9]{40}$/;
/** An observed historical result remains readable but cannot establish current acceptance. */
export function pictureSubmissionLabel(status:SubmissionStatus,managementProblem?:string):string{
 return managementProblem?'上次记录的成果状态（现行来源待核对）：'+submissionLabels[status]:submissionLabels[status];
}
function issueNumber(url:string|undefined,repo:string):number|undefined{
 const prefix='https://github.com/'+repo+'/issues/';
 if(!repo||!url?.startsWith(prefix))return;
 const n=Number(url.slice(prefix.length));return Number.isSafeInteger(n)&&n>0&&url===prefix+n?n:undefined;
}
function addSource(list:ViewSource[],source:ViewSource){if(!list.some(s=>s.id===source.id||!!source.url&&s.url===source.url||!!source.itemId&&s.itemId===source.itemId))list.push(source);}
export function projectPicture(p:Project,data:Workspace,s?:State,snapshot?:RemoteSnapshot|null,syncFailed=false,managementProblem?:string):Picture{
 const stored=data.projectView,v=stored?.value;
 const view=v&&v.repo===p.repo&&v.managementRef===p.managementRef&&(p.repo||v.project===p.name)?stored:undefined;
 const structure=data.structure?.value,shared=structure?.repo===p.repo&&structure.managementRef===p.managementRef?structure.nodes:[];
 const topics=view?.value.topics||[],sources=view?.value.sources||[];
 const domains:Domain[]=shared.map(n=>({submissions:[],route:'topic:'+n.id,title:n.title,parent:n.parent?'topic:'+n.parent:'',topic:topics.find(t=>t.id===n.id),works:[],records:[],sources:[],actions:[]}));
 for(const t of topics)if(!domains.some(d=>d.route==='topic:'+t.id))domains.push({submissions:[],route:'topic:'+t.id,title:t.title,parent:t.parent?'topic:'+t.parent:'',topic:t,works:[],records:[],sources:[],actions:[]});
 for(const i of data.items.filter(i=>i.kind==='area'))domains.push({submissions:[],route:'area:'+i.id,title:i.title,parent:i.areaId?'area:'+i.areaId:i.topicId?'topic:'+i.topicId:'',area:i,works:[],records:[],sources:[],actions:[]});
 // Imported historical trees and current trees may have different ancestry.
 // Keep current structure authoritative; detach dangling or cyclic older links.
 for(const d of domains){
  const seen=new Set([d.route]);let parent=d.parent;
  while(parent){const node=domains.find(x=>x.route===parent);if(!node||seen.has(parent)){d.parent='';break;}seen.add(parent);parent=node.parent;}
 }
 for(const d of domains){
  const n=shared.find(n=>'topic:'+n.id===d.route);
  for(const id of d.topic?.evidence||[]){const src=sources.find(s=>s.id===id);if(src)addSource(d.sources,src);}
  if(n&&data.structure&&fullSha.test(data.structure.sha))for(const file of n.documents)addSource(d.sources,{id:'file:'+data.structure.sha+':'+encodeURIComponent(file),title:file,url:'https://github.com/'+p.repo+'/blob/'+data.structure.sha+'/'+file.split('/').map(encodeURIComponent).join('/')});
  d.actions=(view?.value.actions||[]).filter(a=>'topic:'+a.topic===d.route);
  d.records=data.items.filter(i=>i.kind!=='area'&&(i.areaId?'area:'+i.areaId:i.topicId?'topic:'+i.topicId:'')===d.route);
  d.works=(s?.works||[]).filter(w=>{
   if(data.workLinks?.some(l=>l.workId===w.id&&(l.route===d.route||l.route.startsWith('item:')&&d.records.some(i=>'item:'+i.id===l.route))))return true;
   // Explicit shared references win over an earlier view's inferred Issue links.
   const explicit=shared.filter(x=>x.workIds?.includes(w.id)||(w.issue!==undefined&&x.issues.includes(w.issue)));
   if(explicit.length)return explicit.some(x=>'topic:'+x.id===d.route);
   if(w.issue===undefined)return false;
   return d.sources.some(src=>issueNumber(src.url,p.repo)===w.issue)||d.records.some(i=>i.kind==='work'&&issueNumber(i.sharedIssue?.url||i.source,p.repo)===w.issue);
  });
  d.submissions=d.works.filter(w=>!!w.submission&&w.state!=='cancelled');
  for(const w of d.submissions){const sub=w.submission!;if(sub.reference.startsWith('https://github.com/'))addSource(d.sources,{id:'submission:'+sub.id,title:w.title+' · '+pictureSubmissionLabel(submissionStatus(s,w),managementProblem),url:sub.reference});}
  for(const w of d.works){const obs=w.progress;if(w.state!=='cancelled'&&obs?.reference?.startsWith('https://github.com/'))addSource(d.sources,{id:'observation:'+obs.id,title:w.title+' · 进展依据',url:obs.reference});}
  d.latest=d.works.filter(w=>w.progress&&w.state!=='cancelled'&&(!view||Date.parse(w.progress.at)>Date.parse(view.value.asOf))).sort((a,b)=>Date.parse(b.progress!.at)-Date.parse(a.progress!.at))[0];
 }
 const submissionStates=Object.fromEntries((s?.works||[]).filter(w=>w.submission).map(w=>[w.id,submissionStatus(s,w)]));
 const unassigned=(s?.works||[]).filter(w=>!domains.some(d=>d.works.some(x=>x.id===w.id)));
 const rootRecords=data.items.filter(i=>i.kind!=='area'&&!domains.some(d=>d.records.some(r=>r.id===i.id)));
 const closed=data.archived||s?.lifecycle==='ended'||s?.lifecycle==='archived';
 const ordinaryWorks=!s?.definition&&!closed?ordinaryWorkActivity(data):[];
 const pendingActions=closed?[]:unadoptedActions(view?.value.actions||[],data,s);
 const linkedObjects:LinkedObject[]=[];
 for(const link of data.workLinks||[]){
  const work=s?.works.find(w=>w.id===link.workId);if(!work)continue;
  const base={workId:work.id,responsible:work.responsible,revision:link.revision,location:link.location};
  const item=link.route.startsWith('item:')?data.items.find(i=>'item:'+i.id===link.route):undefined;
  const domain=domains.find(d=>d.route===link.route);
  const source=[...sources,...domains.flatMap(d=>d.sources)].find(x=>'source:'+x.id===link.route);
  const fixed=parseFixedAssetRoute(link.route,p.repo);
  const action=view?.value.actions.find(a=>'suggestion:'+a.id===link.route);
  const engine=/^engine-file:([^:]+):(.+)$/.exec(link.route),registered=engine&&p.engines.find(e=>e.id===engine[1]);
  if(item){const historical=!!link.revision&&link.revision!==item.updated&&link.revision!==item.version;linkedObjects.push({...base,title:item.title,url:item.attachment||historical?undefined:item.source,local:!!item.attachment||!item.source||historical});}
  else if(domain)linkedObjects.push({...base,title:domain.title,local:!!domain.area&&!domain.topic});
  else if(source)linkedObjects.push({...base,title:source.title,url:source.url,local:!!source.itemId});
  else if(fixed&&projectRepositories(p).includes(fixed.repo))linkedObjects.push({...base,title:fixed.path,url:fixedAssetUrl(fixed),revision:link.revision||fixed.sha,local:false});
  else if(action)linkedObjects.push({...base,title:action.title,local:false});
  else if(engine&&registered)linkedObjects.push({...base,title:registered.name+' / '+decodeURIComponent(engine[2]),local:true});
  else linkedObjects.push({...base,title:link.route,local:true,missing:true});
 }
 const observed:Record<string,string>=Object.create(null);
 const conflicts=new Set<string>();
 // A branch can be sampled more than once during a sync. Conflicting reads
 // cannot prove consistency; never let iteration order choose the evidence.
 function observe(key:string,sha:string){
  if(!fullSha.test(sha)||conflicts.has(key))return;
  if(Object.hasOwn(observed,key)&&observed[key]!==sha){delete observed[key];conflicts.add(key);return;}
  observed[key]=sha;
 }
 if(snapshot&&!syncFailed){
  observe(p.managementRef,snapshot.managementSha);
  for(const e of snapshot.engines)if(!e.error)observe(e.branch,e.sha);
  for(const r of snapshot.receipts){const matches=p.receipts.filter(x=>x.name===r.name);if(matches.length===1&&!r.error)observe(matches[0].branch,r.head);}
 }
 if(snapshot&&!syncFailed)for(const r of snapshot.repositories||[]){if(!r.error&&p.repositories?.some(x=>x.repo===r.repo&&x.branch===r.branch))observe(basisKey({repo:r.repo,ref:r.branch,sha:r.sha},p.repo),r.sha);}
 const repositoryRefs=(p.repositories||[]).filter(r=>r.branch).map(r=>{
  const base={repo:r.repo,name:r.name,branch:r.branch};
  if(syncFailed)return {...base,status:'unavailable' as const};
  const matches=(snapshot?.repositories||[]).filter(x=>x.repo.toLowerCase()===r.repo.toLowerCase()&&x.branch===r.branch);
  if(matches.length>1)return {...base,status:'ambiguous' as const};
  const found=matches[0];if(!found)return {...base,status:'unavailable' as const};
   if(found.error||!fullSha.test(found.sha))return {...base,status:'failed' as const};
   const sameManagementRepository=r.repo.toLowerCase()===p.repo.toLowerCase();
   const comparison=found.comparison&&found.comparison.managementSha===snapshot?.managementSha&&found.comparison.branchSha===found.sha?found.comparison:undefined;
   return {...base,status:'observed' as const,sha:found.sha,...(sameManagementRepository?{managementRef:p.managementRef,...(comparison?{comparison,comparisonUrl:'https://github.com/'+r.repo+'/compare/'+comparison.managementSha+'...'+comparison.branchSha}:{}),...(found.comparisonError?{comparisonError:found.comparisonError}:{})}:{})};
 });
 const {changed,unknown}=view?compareBasis(view.value,observed):{changed:[],unknown:[]};
 const proof=snapshot?.viewProjectionOnly;
 const basis=view?.value.basis.find(b=>basisKey(b,p.repo)===p.managementRef);
 const expectedProjection=p.index.split('/').slice(0,-1).concat('PROJECT_VIEW.json').join('/');
 const projectionOnly=view?.origin==='remote'&&!syncFailed&&snapshot?.indexPath===p.index&&snapshot.viewObservation==='available'&&JSON.stringify(snapshot.projectView)===JSON.stringify(view.value)&&proof&&basis&&proof.base===basis.sha&&proof.head===snapshot.managementSha&&observed[p.managementRef]===proof.head&&proof.path===expectedProjection&&changed.includes(p.managementRef)?p.managementRef:undefined;
 const substantiveChange=changed.some(ref=>ref!==projectionOnly);
 const comparison=snapshot?.viewBasisChanges;
 let basisChanges:BasisChange|undefined;
 if(view?.origin==='remote'&&!syncFailed&&snapshot?.indexPath===p.index&&snapshot.viewObservation==='available'&&JSON.stringify(snapshot.projectView)===JSON.stringify(view.value)&&comparison&&basis&&comparison.base===basis.sha&&comparison.head===snapshot.managementSha&&observed[p.managementRef]===comparison.head&&changed.includes(p.managementRef)&&!projectionOnly){
  const files=comparison.files,paths=new Set(files.flatMap(f=>[f.path,...(f.previous?[f.previous]:[])]));
  const firstIds=new Set([...view.value.topics.flatMap(t=>t.evidence.slice(0,2)),...(view.value.outputs||[]).flatMap(o=>o.sources.slice(0,2))]);
  // Read-priority order is not impact coverage: later evidence can be actual changed code.
  const relations=new Map<string,string[]>();
  for(const topic of view.value.topics)for(const id of topic.evidence){const list=relations.get(id)||[];list.push('topic:'+topic.id);relations.set(id,list);}
  for(const output of view.value.outputs||[])for(const id of output.sources){const list=relations.get(id)||[];list.push('output:'+output.id);relations.set(id,list);}
  const affected:BasisIntersection[]=[],otherAffected:BasisIntersection[]=[];
  for(const source of view.value.sources){
   const related=relations.get(source.id);if(!related?.length)continue;
   const obj=source.url?projectGitObject(source.url,p):null;
   if(obj?.repo.toLowerCase()!==p.repo.toLowerCase()||obj.kind!=='file'||!paths.has(obj.path))continue;
   const row={title:source.title,path:obj.path,sourceSha:obj.sha,url:source.url!,relations:[...new Set(related)]};
   (firstIds.has(source.id)?affected:otherAffected).push(row);
  }
  basisChanges={...comparison,compareUrl:'https://github.com/'+p.repo+'/compare/'+comparison.base+'...'+comparison.head,affected,otherAffected};
 }
 const notices:string[]=[];
 if(snapshot&&p.repo&&snapshot.indexPath===undefined)notices.push('旧快照没有记录准确知识入口身份，保留原资料，需核对当前来源');
 if(managementProblem)notices.push('正式管理来源：'+managementProblem);
 const wrongEntry=!!snapshot?.indexPath&&snapshot.indexPath!==p.index;
 if(wrongEntry)notices.push('本次快照与登记知识入口不一致，保留已有认识，须重新核对');
 const viewIncomplete=!!view&&view.origin==='remote'&&(wrongEntry||snapshot?.viewObservation==='failed'||snapshot?.viewObservation==='absent'||snapshot?.viewObservation==='available'&&JSON.stringify(snapshot.projectView)!==JSON.stringify(view.value));
 if(snapshot?.viewObservation==='failed')notices.push('项目认识读取失败，保留已有认识');
 if(snapshot?.viewObservation==='absent'&&view?.origin==='remote')notices.push('本次未取得共享认识文件，保留旧认识');
 if(snapshot?.viewObservation==='available'&&view?.origin==='remote'&&viewIncomplete)notices.push('本次取得的认识与本机保留版本不同，须核对原件');
 if(snapshot?.structureObservation==='failed')notices.push('项目结构读取失败，保留已有结构');
 if(snapshot?.structureObservation==='absent'&&shared.length)notices.push('本次未取得共享结构文件，保留旧结构');
 if(data.structureIssue)notices.push('项目结构未更新：'+data.structureIssue);
 if(snapshot?.issueCoverage==='partial')notices.push('共享工作索引未完整取得');
 if(snapshot?.filesTruncated)notices.push('仓库文件索引不完整');
 if(snapshot?.documentsLimited)notices.push('仅预读部分索引文档，其余从固定版本的原件入口读取');
 for(const error of (snapshot?.errors||[]).slice(0,20))notices.push(error);
 if((snapshot?.errors.length||0)>20)notices.push('其余读取异常请查看来源同步详情');
 const label=!view?'':view.origin==='archive'?'历史认识':view.origin==='local'?'本地认识':syncFailed?'共享认识 · 最近同步失败，保留历史资料':viewIncomplete?'共享认识 · 本次认识未完整核对':substantiveChange?'来源版本已变化':unknown.length?'共享认识 · 部分来源未核对':projectionOnly?'共享认识 · 仅认识投影文件变化（Git 差异已核对）':'共享认识 · 所观测版本一致';
 return {view,domains,unassigned,changed,unknown,repositoryRefs,projectionOnly,basisChanges,label,observation:{at:snapshot?.at,failed:syncFailed,notices,viewIncomplete,entryAlternatives:snapshot?.entryAlternatives,managementProblem},localGoal:s?.definition?.purpose||data.localPlan?.value.purpose||data.description,goalSource:s?.definition?(managementProblem?'historical-management':'management'):'local',rootRecords,ordinaryWorks,pendingActions,linkedObjects,submissionStates,closed};
}
export function domainsForWork(picture:Picture,id:string){return picture.domains.filter(d=>d.works.some(w=>w.id===id));}
export function understandingTitle(picture:Picture):string{
 if(!picture.view)return '项目内容与实际成果';
 if(picture.view.origin==='archive')return '历史项目认识';
 if(picture.view.origin==='local')return '本地项目认识';
 return recognitionNeedsReview(picture)?'共享项目认识（来源待核对）':'共享项目认识';
}
export function recognitionNeedsReview(picture:Picture):boolean{
 return !!picture.view&&(picture.view.origin==='archive'||!!picture.observation?.failed||!!picture.observation?.viewIncomplete||picture.changed.some(ref=>ref!==picture.projectionOnly)||picture.unknown.length>0);
}
/** Bounded excerpt of a narrative, not a derived summary or a chronological inference. */
export function narrativeExcerpt(value:string,max:number):string{
 const chars=Array.from(value);if(chars.length<=max)return value;
 const marker='…（中间省略）…',size=Array.from(marker).length;
 if(max<=size+2)return chars.slice(0,Math.max(0,max-1)).join('')+'…';
 const head=Math.ceil((max-size)/2),tail=max-size-head;
 return chars.slice(0,head).join('')+marker+chars.slice(-tail).join('');
}
/** A comparison locates possible new originals, not a verified replacement for historical evidence. */
function changedEvidenceTargets(comparison:BasisChange,repo:string,sources:BasisIntersection[],limit=3):string[]{
 if(!repo)return [];
 const urls=new Set<string>();
 for(const source of sources){
  const matches=comparison.files.filter(f=>f.path===source.path||f.previous===source.path);
  if(matches.length!==1)continue;
  const f=matches[0];
  // Removed files and unknown/type-change statuses do not establish a readable endpoint.
  if(!['added','modified','renamed','copied'].includes(f.status))continue;
  const target=parseFixedAssetRoute('source:file:'+comparison.head+':'+encodeURIComponent(f.path),repo);
  if(target)urls.add(fixedAssetUrl(target));
 }
 const rows=[...urls];
 return [...rows.slice(0,limit).map(url=>'比较终点原件入口（待回读，不替代旧依据）：'+url),rows.length>limit?'其余比较终点原件从固定比较定位。':''].filter(Boolean);
}

/** Clipboard continuation is narrower than in-app pictureContext.
 * Only the shared projection contributes prose and evidence, never private local records. */
export function portablePictureContext(picture:Picture,role:string,manager:boolean,workId?:string):string{
 const stored=picture.view;
 if(stored?.origin!=='remote'||picture.observation?.failed||picture.observation?.viewIncomplete)return '';
 const v=stored.value,whole=manager&&!workId;
 const scoped=new Set(picture.domains.filter(d=>d.works.some(w=>workId?w.id===workId&&workInContext(w,role,manager,workId):workInContext(w,role,manager))).map(d=>d.topic?.id));
 const topics=v.topics.filter(t=>whole||scoped.has(t.id));
 const sourceById=new Map(v.sources.map(s=>[s.id,s]));
 const evidence=(ids:string[])=>ids.slice(0,2).map(id=>{const s=sourceById.get(id);return s?.url?narrativeExcerpt(s.title,200)+'：'+s.url:'该项共享依据未提供远端原件入口';}).join('；')+(ids.length>2?'；另有 '+(ids.length-2)+' 项依据见共享认识原件。':'');
 const review=recognitionNeedsReview(picture)||!!picture.observation?.managementProblem;
 const pending=new Set((picture.pendingActions||[]).map(a=>a.id));
 const actions=review||picture.closed?[]:v.actions.filter(a=>pending.has(a.id)&&(whole||topics.some(t=>t.id===a.topic)));
 // Carry the already verified fixed comparison into the portable consumer.
 // Scoped copies expose only intersections with explicitly registered shared topic evidence.
 const comparison=picture.basisChanges;
 const topicRelations=new Set(topics.map(t=>'topic:'+t.id));
 const inScope=(s:BasisIntersection)=>whole||s.relations.some(r=>topicRelations.has(r));
 const first=comparison?.affected.filter(inScope)||[],other=comparison?.otherAffected.filter(inScope)||[];
 const paths=new Set([...first,...other].map(s=>s.path));
 const files=comparison?.files.filter(f=>whole||paths.has(f.path)||!!f.previous&&paths.has(f.previous))||[];
 const changeText=comparison&&(whole||topics.length)?[
  '实际管理分支净差异（固定依据 '+comparison.base+' → '+comparison.head+'；仅路径级观察，不推定语义或验收）：',
  comparison.compareUrl,
  ...files.slice(0,12).map(f=>f.status+' '+(f.previous?f.previous+' → ':'')+f.path),
  !whole?'仅展开当前共享领域关联的证据变化路径；其余从固定比较按需核对。':'',
  ...first.slice(0,5).map(s=>'优先证据路径与变化相交（保留原版本，须核对实际内容）：'+narrativeExcerpt(s.title,200)+' · '+s.url),
  ...other.slice(0,7).map(s=>'其他关联证据路径与变化相交（不推定结论已失效）：'+narrativeExcerpt(s.title,200)+' · '+s.url),
  ...changedEvidenceTargets(comparison,v.repo,[...first,...other]),
  comparison.limited||files.length>12||first.length>5||other.length>7?'差异清单或关联证据未完整呈现；需从固定比较及共享认识原件继续核对。':''
 ].filter(Boolean).join('\n'):'';
 const topicLimit=whole?8:5,outputLimit=8;
 return ['上次取得的共享认识（'+picture.label+'；整理于 '+v.asOf+'；仅供回读，不是新增授权或验收）',
  '共享认识中的目标：'+narrativeExcerpt(v.goal,500),
  whole?narrativeExcerpt(v.summary,1200):'',
  ...v.basis.slice(0,10).map(b=>'认识依据：'+(b.repo||v.repo)+' / '+b.ref+' @ '+b.sha),
  v.basis.length>10?'其余版本依据见共享认识原件。':'',
  changeText,
  ...topics.slice(0,topicLimit).map(t=>['共享领域：'+t.title,'认识：'+narrativeExcerpt(t.understanding,450),t.gap?'差距：'+narrativeExcerpt(t.gap,250):'',t.evidence.length?'首读依据：'+evidence(t.evidence):''].filter(Boolean).join('\n')),
  topics.length>topicLimit?'其余关联领域从共享认识原件读取。':'',
  !whole&&!topics.length?'未定位与当前责任关联的共享领域；按实际工作及项目原件调查，不推断关系。':'',
  ...(whole?(v.outputs||[]).slice(0,outputLimit).map(o=>'共享主要产出：'+o.title+'；'+narrativeExcerpt(o.description,300)+(o.sources.length?'；首读依据：'+evidence(o.sources):'')):[]),
  whole&&(v.outputs?.length||0)>outputLimit?'其余产出从共享认识原件读取。':'',
  ...actions.slice(0,2).map(a=>'待核对的建议（不增加授权）：'+a.title+(a.evidence.length?'；'+evidence(a.evidence):'')),
  actions.length>2?'其余建议从共享认识原件读取。':'',
  review?'共享认识来源仍待复核；不据其建议开展新工作。':'',
  '仅展开共享认识中的部分依据；本机私有记录和附件未附带。'
 ].filter(Boolean).join('\n\n');
}

export function pictureContext(picture:Picture,role:string,manager:boolean,workId?:string,compact=false):string{
 const view=picture.view?.value;
 if(!view&&!picture.domains.length&&!picture.localGoal&&!picture.rootRecords?.length&&!picture.linkedObjects?.length&&!picture.ordinaryWorks?.length&&!picture.observation?.failed&&!picture.observation?.notices?.length&&!picture.observation?.entryAlternatives?.length)return '';
 const relevant=picture.domains.filter(d=>workId?d.works.some(w=>w.id===workId&&workInContext(w,role,manager,workId)):manager||d.works.some(w=>workInContext(w,role,false)));
 const activeDomain=(d:Domain)=>d.works.some(w=>!['accepted','cancelled'].includes(w.state)||picture.submissionStates?.[w.id]==='invalidated')||d.actions.some(a=>picture.pendingActions?.some(x=>x.id===a.id))||d.records.some(i=>picture.ordinaryWorks?.some(w=>w.id===i.id));
 const chosen=compact&&!workId?[...relevant.filter(activeDomain),...relevant.filter(d=>!activeDomain(d))]:relevant;
 const concise=compact&&!workId;
 const reviewRecognition=recognitionNeedsReview(picture);
 const historicalManagement=!!picture.observation?.managementProblem;
 const cap=(v:string,n=1500)=>v.length>n?v.slice(0,n)+'…（见原件）':v;
 const pending=new Set((picture.pendingActions||picture.domains.flatMap(d=>d.actions)).map(a=>a.id));
 const sourceText=(id:string)=>{const s=view?.sources.find(x=>x.id===id);return s?s.title+' '+(s.url||'本地原件，需实际取得'):id+'（未找到依据）';};
 const recordText=(i:Item)=>[i.title+' ['+workLabel(i)+']',i.version?'记录版本：'+cap(i.version,100):'',i.next?'记录的下一步：'+cap(i.next,150):'',i.source&&!i.attachment?i.source:'本地记录；未自动传输正文或附件'].filter(Boolean).join('；');
 const records=(rows:Item[],limit:number)=>[...rows].sort((a,b)=>Number(!!a.sourceKey)-Number(!!b.sourceKey)||Date.parse(b.updated)-Date.parse(a.updated)).slice(0,limit).map(recordText);
 const links=(picture.linkedObjects||[]).filter(x=>workId===x.workId&&workInContext({id:x.workId,responsible:x.responsible},role,manager,workId));
 const comparison=picture.basisChanges;
 const globalComparison=manager&&!workId;
 // Project-level scope is useful as a pointer, not permission to copy unrelated roles' evidence.
 const relatedUrls=new Set(chosen.flatMap(d=>d.sources.flatMap(s=>s.url?[s.url]:[])));
 const scopedAffected=comparison?.affected.filter(s=>globalComparison||relatedUrls.has(s.url))||[];
 const scopedOtherAffected=comparison?.otherAffected.filter(s=>globalComparison||relatedUrls.has(s.url))||[];
 const scopedPaths=new Set([...scopedAffected,...scopedOtherAffected].map(s=>s.path));
 const scopedFiles=comparison?.files.filter(f=>globalComparison||scopedPaths.has(f.path)||!!f.previous&&scopedPaths.has(f.previous))||[];
 const compareText=comparison?['实际管理分支净差异（固定依据 '+comparison.base+' → '+comparison.head+'；仅路径级观察，不推定语义或验收）：',comparison.compareUrl,...scopedFiles.slice(0,concise?12:30).map(f=>f.status+' '+(f.previous?f.previous+' → ':'')+f.path),!globalComparison?'指定责任范围只展开关联原件的变化路径；其他变化从固定比较按需核对。':'',comparison.limited||scopedFiles.length>(concise?12:30)?'差异清单未完整呈现；需从固定比较原件继续核对。':'',...scopedAffected.slice(0,concise?5:15).map(s=>'优先证据路径与变化相交（保留原版本，须核对实际内容）：'+s.title+' · '+s.url),...scopedOtherAffected.slice(0,concise?7:20).map(s=>'其他关联证据路径与变化相交（不推定结论已失效）：'+s.title+' · '+s.url),...changedEvidenceTargets(comparison,view?.repo||'',[...scopedAffected,...scopedOtherAffected]),scopedAffected.length>(concise?5:15)||scopedOtherAffected.length>(concise?7:20)?'其余相交证据从项目认识原件核对。':''].filter(Boolean).join('\n'):'';
 const domainText=(d:Domain)=>{
  // Explicit recognition evidence is ordered by relevance to this judgment.
  // A browse group's current association must not silently substitute for its fixed evidence.
  const selectedSources:ViewSource[]=[];
  for(const id of d.topic?.evidence||[]){const source=d.sources.find(s=>s.id===id);if(source)addSource(selectedSources,source);}
  for(const source of concise?groupDomainSources(d.sources).map(g=>g.primary):d.sources)addSource(selectedSources,source);
  const own=d.actions.filter(a=>pending.has(a.id));
  const related=view?.topics.filter(t=>d.topic?.related.includes(t.id)).map(t=>t.title)||[];
  return [d.title,d.topic?'领域目标：'+narrativeExcerpt(d.topic.goal,concise?250:800):'',d.topic?narrativeExcerpt(d.topic.understanding,concise?500:1500):d.area?.body?'已有本地内容：'+cap(d.area.body,concise?250:800):'',d.topic?.gap?'记录差距：'+narrativeExcerpt(d.topic.gap,concise?300:1500):'',related.length?'关联领域（按需读取）：'+related.join('、'):'',d.latest?.progress?'较新阶段记录：'+cap(d.latest.progress.finding)+'；差距：'+cap(d.latest.progress.gap)+'；下一步：'+cap(d.latest.progress.next):'',...d.submissions.slice(0,5).map(w=>pictureSubmissionLabel(picture.submissionStates?.[w.id]||'historical',picture.observation?.managementProblem)+'：'+w.title+' · '+w.submission!.version+' · '+w.submission!.reference),...own.slice(0,concise?3:10).map(a=>(reviewRecognition?'历史或待核对的研究/行动建议（须重新核对，非授权或已登记工作）：':'研究/行动建议（非授权或已登记工作）：')+a.title+'；'+a.actor+' / '+a.kind+'；'+cap(a.reason,concise?200:600)+'；依据：'+a.evidence.slice(0,concise?1:3).map(sourceText).join('；')),...selectedSources.slice(0,concise?2:10).map(s=>s.title+'：'+(s.url||'本地原件，需实际取得')),...records(d.records.filter(i=>!i.sourceKey),concise?3:8),own.length>(concise?3:10)||d.sources.length>(concise?2:10)||d.records.filter(i=>!i.sourceKey).length>(concise?3:8)?'其余关联原件及建议从项目知识入口或本机阅读。':''].filter(Boolean).join('\n');
 };
 return [view?'项目内容认识（'+picture.label+'；整理于 '+view.asOf+'，仅供回读，不是当前验收或授权）':(picture.observation?.managementProblem||picture.observation?.entryAlternatives?.length?'项目实际来源待核对；不能将登记位置缺失当作空项目':'项目内容与原件索引（尚无综合认识，不构成验收或授权）'),picture.localGoal?(picture.goalSource==='management'?'正式管理记录中的项目目标：':picture.goalSource==='historical-management'?'历史正式管理记录中的项目目标（现行来源未核对）：':'已登记项目目标（与认识原件分别保留）：')+cap(picture.localGoal,800):'',view?(picture.view?.origin==='archive'?'历史认识中的项目目标（仅供回顾）：':'认识中的项目目标：')+cap(view.goal,800):'',view?narrativeExcerpt(view.summary,1500):'',picture.closed?'项目已结束或归档，原有工作与建议仅供回顾。':'',historicalManagement?'正式管理来源未核对；以下管理目标、工作、决定及成果状态只能作为历史记录，不代表当前授权或接受。':'',picture.observation?.failed?'最近共享资料同步失败；已保留的资料和观测仅作历史参考，不据此确认当前来源。':'',picture.observation?.at?'最近资料观测时间：'+picture.observation.at:'',picture.observation?.notices?.length?'本次资料核对存在未完成项：'+picture.observation.notices.slice(0,5).map(n=>cap(n,200)).join('；'):'',picture.changed.length?'已观察到来源变化：'+picture.changed.join('、'):'',compareText,picture.projectionOnly?'固定 Git 差异核对：'+picture.projectionOnly+' 仅认识投影文件变化，保留原依据 SHA，不据此确认认识正确或正式验收。':'',picture.unknown.length?'未核对来源：'+picture.unknown.join('、'):'',...(manager&&!workId?(view?.outputs||[]).slice(0,concise?8:20).map(o=>'主要产出：'+o.title+'；'+narrativeExcerpt(o.description,500)+'；'+o.sources.slice(0,concise?2:10).map(sourceText).join('；')+(o.sources.length>(concise?2:10)?'；另有 '+(o.sources.length-(concise?2:10))+' 项依据未展开，从该产出原件索引回读。':'')):[]),...(links.length?['本次工作的实际关联对象（原件须回读）：',...links.slice(0,20).map(l=>[l.title,l.missing?'关联对象未能定位':l.url|| (l.local?'本机对象；网页不能假定可读':'项目内关联对象'),l.revision?'关联版本：'+l.revision:'',l.location?'位置：'+cap(l.location,500):''].filter(Boolean).join('；')),links.length>20?'其余工作关联请从实际工作读取。':'']:[]),...(manager&&!workId&&picture.ordinaryWorks?.length?['实际普通项目工作（本地记录或远端观测，不等于正式分配或接受）：',...picture.ordinaryWorks.slice(0,8).map(i=>[recordText(i),i.assignee?'记录责任：'+i.assignee:''].filter(Boolean).join('；')),picture.ordinaryWorks.length>8?'其余工作从实际项目记录读取。':'']:[]),...(manager&&!workId&&picture.rootRecords?.length?['项目根下实际记录（非自动验收）：',...records(picture.rootRecords.filter(i=>!picture.ordinaryWorks?.some(w=>w.id===i.id)),concise?6:12),picture.rootRecords.length>(concise?6:12)?'其余根记录从项目原件索引读取。':'']:[]),concise?'其余原件、完整认识和历史证据从项目知识入口按实际问题读取；这里不复制所有资料。':'',...chosen.slice(0,20).map(domainText),chosen.length>20?'其余领域从项目知识入口读取。':''].filter(Boolean).join('\n\n');
}

/** 已经进入现有工作路径的建议不再作为独立待办；原件仍保留。 */
export function unadoptedActions(actions:readonly ViewAction[],data:Pick<Workspace,'items'|'workLinks'>,state?:State):ViewAction[]{
 return actions.filter(a=>!data.items.some(i=>i.suggestionId===a.id)&&!(data.workLinks||[]).some(l=>l.route==='suggestion:'+a.id&&state?.works.some(w=>w.id===l.workId)));
}

/** 人的行动是显式责任或建议，不由普通研发状态推断。 */
export function projectAttention(state:State|undefined,actions:readonly ViewAction[],valid:(s:State,w:Work)=>boolean){
 const closed=state?.lifecycle==='ended'||state?.lifecycle==='archived';
 const works=closed?[]:state?.works||[],owner=state?.definition?.owner;
 const ownerWorks=works.filter(w=>!['accepted','cancelled','submitted','review'].includes(w.state)&&(w.responsible==='本人'||!!owner&&w.responsible===owner));
 const engineeringChecks=works.filter(w=>!ownerWorks.includes(w)&&(['submitted','review','blocked'].includes(w.state)||w.state==='accepted'&&!!state&&!valid(state,w)));
 return {decisions:closed?[]:state?.decisions.filter(d=>d.state==='pending')||[],ownerWorks,engineeringChecks,ownerSuggestions:closed?[]:actions.filter(a=>a.actor==='负责人')};
}

/** 只归组可确定的 Git 文件逻辑身份；不合并引用片段、不同仓库或路径。 */
export function groupDomainSources(sources:readonly ViewSource[]){
 const groups=new Map<string,{key:string;primary:ViewSource;versions:ViewSource[];path?:string}>();
 for(const source of sources){
  let key='source:'+source.id,path:string|undefined;
  try{
   const u=new URL(source.url||''),p=u.pathname.slice(1).split('/');
   if(u.origin==='https://github.com'&&!u.username&&!u.password&&!u.search&&!u.hash&&/^[A-Za-z0-9_.-]+$/.test(p[0]||'')&&/^[A-Za-z0-9_.-]+$/.test(p[1]||'')&&p[2]==='blob'&&fullSha.test(p[3]||'')&&p.length>4){
    const parts=p.slice(4).map(decodeURIComponent);
    if(parts.every(x=>!!x&&x!=='.'&&x!=='..'&&!x.includes('/')&&!x.includes('\\'))){
     path=parts.join('/');key='git:'+p.slice(0,2).join('/').toLowerCase()+'/'+path;
    }
   }
  }catch{/* Non-Git sources retain their independent identity. */}
  const group=groups.get(key);
  if(!group)groups.set(key,{key,primary:source,versions:[source],path});
  else{
   group.versions.push(source);
   if(source.id.startsWith('file:')&&!group.primary.id.startsWith('file:'))group.primary=source;
  }
 }
 return [...groups.values()];
}
