import type {Workspace} from './workspace.ts';
import type {State} from './management.ts';
import type {SearchEntry} from './knowledge-search.ts';
import {labels} from './workspace.ts';
import {pinnedAsset,fixedAssetRoute} from './asset-format.ts';
const field=(label:string,text?:string)=>({label,text});
export function recordEntries(data?:Workspace,managed?:State,repo=''):SearchEntry[]{
 const rows:SearchEntry[]=[];
 for(const w of managed?.works||[])rows.push({route:'managed-work:'+w.id,title:w.title,kind:'正式工作',fields:[field('要求',w.requirements),field('预期成果',w.expected),field('验收',w.completion),field('边界',w.boundary),field('负责人',w.responsible),field('说明',w.note),field('认识',w.progress?.finding),field('差距',w.progress?.gap),field('下一步',w.progress?.next),field('成果',w.submission?.note)]});
 for(const g of managed?.goals||[])rows.push({route:'managed-goal:'+g.id,title:g.title,kind:'目标',fields:[field('预期',g.expected),field('条件',g.conditions.join('\n'))]});
 for(const d of managed?.decisions||[])rows.push({route:'managed-decision:'+d.id,title:d.title,kind:'决定',fields:[field('说明',d.note),field('决议',d.resolution)]});
 for(const i of data?.items||[]){const pin=i.source&&i.sourceKey?pinnedAsset(i.source,repo):null;const route=(i.kind==='area'?'area:':'item:')+i.id;
 const evidence=i.kind==='knowledge'&&!i.attachment?(pin&&i.version===pin.sha?{route:fixedAssetRoute({...pin,repo},repo),revision:pin.sha,location:'',title:i.title.slice(0,200)}:/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(i.updated)&&Number.isFinite(Date.parse(i.updated))&&new Date(i.updated).toISOString()===i.updated?{route,revision:i.updated,location:'',title:i.title.slice(0,200)}:undefined):undefined;
 rows.push({route:(i.kind==='area'?'area:':'item:')+i.id,title:i.title,kind:i.references?.length?'研究笔记':labels[i.kind],revision:pin&&i.version===pin.sha?pin.sha:i.updated,origin:i.source||undefined,fields:[{...field('正文',i.body),evidence},field('下一步',i.next),field('验收',i.criteria),field('审查',i.review),field('原件名称',i.attachment?.split(/[\\/]/).at(-1)),...(i.references||[]).flatMap(r=>{const evidence={route:r.route,revision:r.revision,location:r.location,title:r.title};return [{...field('引用名称',r.title),evidence},{...field('引用位置',r.location),evidence},{...field('引用原文',r.quote),evidence}];})]});}
 const topics=data?.projectView?.value.topics||[];
 for(const t of topics)rows.push({route:'topic:'+t.id,title:t.title,kind:'领域',revision:data?.projectView?.value.asOf,fields:[field('目标',t.goal),field('认识',t.understanding),field('状态',t.state),field('差距',t.gap)]});
 for(const n of data?.structure?.value.nodes||[])if(!topics.some(t=>t.id===n.id))rows.push({route:'topic:'+n.id,title:n.title,kind:'领域',fields:[]});
 return rows;
}
