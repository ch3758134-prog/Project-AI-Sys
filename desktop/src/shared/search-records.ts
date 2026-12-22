import type {Workspace} from './workspace.ts';
import type {State} from './management.ts';
import type {SearchEntry} from './knowledge-search.ts';
import {labels} from './workspace.ts';
import {pinnedAsset,fixedAssetRoute} from './asset-format.ts';
const field=(label:string,text?:string)=>({label,text});
const sourceFields=(titleLabel:string,urlLabel:string,source:{title:string;url?:string})=>[{...field(titleLabel,source.title),registeredUrl:source.url},{...field(urlLabel,source.url),registeredUrl:source.url}];
function importedPin(sourceKey:string|undefined,source:string|undefined,version:string,repo:string,indexPath:string):ReturnType<typeof pinnedAsset>{
 if(!sourceKey||!source||!repo||!sourceKey.toLowerCase().startsWith(repo.toLowerCase()+':'))return null;
 const identity=sourceKey.slice(repo.length+1),pin=pinnedAsset(source,repo);
 if(!pin||pin.sha!==version)return null;
 if(identity==='index')return pin.path===indexPath?pin:null;
 if(identity==='status'){
  if(!indexPath)return null;
  const slash=indexPath.lastIndexOf('/'),statusPath=(slash<0?'':indexPath.slice(0,slash+1))+'STATUS.md';
  return pin.path===statusPath?pin:null;
 }
 if(identity.startsWith('document:'))return pin.path===identity.slice('document:'.length)?pin:null;
 if(identity.startsWith('readme:'))return identity.length>'readme:'.length&&pin.path==='README.md'?pin:null;
 return null;
}
export function recordEntries(data?:Workspace,managed?:State,repo='',indexPath=''):SearchEntry[]{
 const rows:SearchEntry[]=[];
 for(const w of managed?.works||[])rows.push({route:'managed-work:'+w.id,title:w.title,kind:'正式工作',fields:[field('要求',w.requirements),field('预期成果',w.expected),field('验收',w.completion),field('边界',w.boundary),field('负责人',w.responsible),field('说明',w.note),field('退回/重开依据',w.correction?.note),field('认识',w.progress?.finding),field('差距',w.progress?.gap),field('下一步',w.progress?.next),field('成果',w.submission?.note)]});
 for(const g of managed?.goals||[])rows.push({route:'managed-goal:'+g.id,title:g.title,kind:'目标',fields:[field('预期',g.expected),field('条件',g.conditions.join('\n'))]});
 for(const d of managed?.decisions||[])rows.push({route:'managed-decision:'+d.id,title:d.title,kind:'决定',fields:[field('说明',d.note),field('决议',d.resolution)]});
 for(const i of data?.items||[]){
 // An imported record is not an independent local original. If its source identity
 // cannot be resolved, keep it searchable as a lead instead of manufacturing a local citation.
 const imported=!!(i.sourceKey||i.source),fixed=importedPin(i.sourceKey,i.source,i.version,repo,indexPath),route=(i.kind==='area'?'area:':'item:')+i.id;
 const evidence=i.kind==='knowledge'&&!i.attachment?(fixed?{route:fixedAssetRoute({...fixed,repo},repo),revision:fixed.sha,location:'',title:i.title.slice(0,200)}:!imported&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(i.updated)&&Number.isFinite(Date.parse(i.updated))&&new Date(i.updated).toISOString()===i.updated?{route,revision:i.updated,location:'',title:i.title.slice(0,200)}:undefined):undefined;
 rows.push({route:(i.kind==='area'?'area:':'item:')+i.id,title:i.title,kind:i.references?.length?'研究笔记':labels[i.kind],revision:fixed?fixed.sha:i.updated,origin:i.source||undefined,...(repo?{managementRepo:repo.toLowerCase()}:{}),fields:[{...field(imported&&!fixed?'登记正文（原件待核对）':'正文',i.body),evidence},field('下一步',i.next),field('验收',i.criteria),field('审查',i.review),field('原件名称',i.attachment?.split(/[\\/]/).at(-1)),...(i.references||[]).flatMap(r=>{const evidence={route:r.route,revision:r.revision,location:r.location,title:r.title};return [{...field('引用名称',r.title),evidence},{...field('引用位置',r.location),evidence},{...field('引用原文',r.quote),evidence}];})]});}
 const view=data?.projectView?.value,topics=view?.topics||[];
 const sources=new Map(view?.sources.map(s=>[s.id,s] as const));
 const registeredFields=(ids:readonly string[],titleLabel:string,urlLabel:string)=>ids.flatMap(id=>{const src=sources.get(id);return src?sourceFields(titleLabel,urlLabel,src):[];});
 for(const t of topics)rows.push({route:'topic:'+t.id,title:t.title,kind:'领域',revision:data?.projectView?.value.asOf,fields:[field('目标',t.goal),field('认识',t.understanding),field('状态',t.state),field('差距',t.gap),...registeredFields(t.evidence,'依据名称','依据链接')]});
 for(const a of view?.actions||[])rows.push({route:'suggestion:'+a.id,title:a.title,kind:'研究建议',revision:view?.asOf,fields:[field('理由',a.reason),field('责任',a.actor),field('类型',a.kind),...registeredFields(a.evidence,'依据名称','依据链接')]});
 for(const o of view?.outputs||[])rows.push({route:'output:'+o.id,title:o.title,kind:'主要产出',revision:view?.asOf,fields:[field('产出说明',o.description),...registeredFields(o.sources,'原件名称','原件链接')]});
 for(const n of data?.structure?.value.nodes||[])if(!topics.some(t=>t.id===n.id))rows.push({route:'topic:'+n.id,title:n.title,kind:'领域',fields:[]});
 return rows;
}
