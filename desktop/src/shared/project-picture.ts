import type {Project,RemoteSnapshot} from './types.ts';
import type {Workspace,Item} from './workspace.ts';
import type {State,Work} from './management.ts';
import {compareBasis,basisKey} from './project-view.ts';
import type {ViewTopic,ViewSource,ViewAction,StoredProjectView} from './project-view.ts';

export type Domain={route:string;title:string;parent:string;topic?:ViewTopic;area?:Item;works:Work[];records:Item[];sources:ViewSource[];actions:ViewAction[];latest?:Work;submissions:Work[]};
export type Picture={view?:StoredProjectView;domains:Domain[];unassigned:Work[];changed:string[];unknown:string[];label:string;observation?:{at?:string;failed:boolean}};
const fullSha=/^[a-f0-9]{40}$/;
function issueNumber(url:string|undefined,repo:string):number|undefined{
 const prefix='https://github.com/'+repo+'/issues/';
 if(!repo||!url?.startsWith(prefix))return;
 const n=Number(url.slice(prefix.length));return Number.isSafeInteger(n)&&n>0&&url===prefix+n?n:undefined;
}
function addSource(list:ViewSource[],source:ViewSource){if(!list.some(s=>s.id===source.id||!!source.url&&s.url===source.url||!!source.itemId&&s.itemId===source.itemId))list.push(source);}
export function projectPicture(p:Project,data:Workspace,s?:State,snapshot?:RemoteSnapshot|null,syncFailed=false):Picture{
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
  for(const w of d.submissions){const sub=w.submission!;if(sub.reference.startsWith('https://github.com/'))addSource(d.sources,{id:'submission:'+sub.id,title:w.title+' · 成果原件',url:sub.reference});}
  for(const w of d.works){const obs=w.progress;if(w.state!=='cancelled'&&obs?.reference?.startsWith('https://github.com/'))addSource(d.sources,{id:'observation:'+obs.id,title:w.title+' · 进展依据',url:obs.reference});}
  d.latest=d.works.filter(w=>w.progress&&w.state!=='cancelled'&&(!view||Date.parse(w.progress.at)>Date.parse(view.value.asOf))).sort((a,b)=>Date.parse(b.progress!.at)-Date.parse(a.progress!.at))[0];
 }
 const unassigned=(s?.works||[]).filter(w=>!domains.some(d=>d.works.some(x=>x.id===w.id)));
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
 const {changed,unknown}=view?compareBasis(view.value,observed):{changed:[],unknown:[]};
 const label=!view?'':view.origin==='archive'?'历史认识':view.origin==='local'?'本地认识':syncFailed?'共享认识 · 最近同步失败，保留历史资料':changed.length?'来源版本已变化':unknown.length?'共享认识 · 部分来源未核对':'共享认识 · 所观测版本一致';
 return {view,domains,unassigned,changed,unknown,label,observation:{at:snapshot?.at,failed:syncFailed}};
}
export function domainsForWork(picture:Picture,id:string){return picture.domains.filter(d=>d.works.some(w=>w.id===id));}
export function pictureContext(picture:Picture,role:string,manager:boolean,workId?:string,compact=false):string{
 const view=picture.view?.value;
 if(!view&&!picture.domains.length)return '';
 const chosen=picture.domains.filter(d=>workId?d.works.some(w=>w.id===workId&&(manager||w.responsible===role)):manager||d.works.some(w=>w.responsible===role));
 const concise=compact&&!workId;
 const cap=(v:string,n=1500)=>v.length>n?v.slice(0,n)+'…（见原件）':v;
 return [view?'项目内容认识（'+picture.label+'；整理于 '+view.asOf+'，仅供回读，不是当前验收或授权）':'项目内容与原件索引（尚无综合认识，不构成验收或授权）',view?cap(view.summary):'',picture.observation?.failed?'最近共享资料同步失败；已保留的资料和观测仅作历史参考，不据此确认当前来源。':'',picture.observation?.at?'最近资料观测时间：'+picture.observation.at:'',...(manager?(view?.outputs||[]).slice(0,20).map(o=>'主要产出：'+o.title+'；'+cap(o.description,500)+'；'+o.sources.slice(0,concise?2:100).map(id=>{const s=view!.sources.find(x=>x.id===id);return s?s.title+' '+(s.url||'本地原件'):'';}).join('；')):[]),picture.changed.length?'已观察到来源变化：'+picture.changed.join('、'):'',picture.unknown.length?'未核对来源：'+picture.unknown.join('、'):'',concise?'其余原件、完整认识和历史证据从项目知识入口按实际问题读取；这里不复制所有资料。':'',...chosen.slice(0,20).map(d=>[d.title,d.topic?cap(d.topic.understanding,concise?500:1500):'',d.topic?.gap?'记录差距：'+cap(d.topic.gap,concise?300:1500):'',d.latest?.progress?'较新阶段记录：'+cap(d.latest.progress.finding)+'；差距：'+cap(d.latest.progress.gap)+'；下一步：'+cap(d.latest.progress.next):'',...d.submissions.slice(0,5).map(w=>'当前提交（非自动验收）：'+w.title+' · '+w.submission!.version+' · '+w.submission!.reference),...d.actions.slice(0,concise?3:10).map(a=>'研究/行动建议（非授权或已登记工作）：'+a.title+'；'+a.actor+' / '+a.kind+'；'+cap(a.reason,concise?200:600)+'；依据：'+a.evidence.slice(0,concise?1:3).map(id=>{const src=view?.sources.find(x=>x.id===id);return src?src.title+' '+(src.url||'本地原件'):id;}).join('；')),...d.sources.slice(0,concise?2:10).map(s=>s.title+'：'+(s.url||'本地原件'))].filter(Boolean).join('\n'))].filter(Boolean).join('\n\n');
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
