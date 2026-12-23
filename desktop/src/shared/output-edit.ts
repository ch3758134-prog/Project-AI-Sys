import {parseProjectView,projectViewSchema} from './project-view.ts';
import type {ProjectView,ViewScope,ViewSource,ViewOutput,ViewOutputComparison} from './project-view.ts';
import {projectGitObject} from './asset-format.ts';
export type OutputCommand={kind:'put';id?:string;title:string;description:string;sources:string[];newSources:{title:string;url:string}[];comparison?:ViewOutputComparison|null}|{kind:'remove';id:string};
type Scope=ViewScope&{engines:readonly {repo:string}[];repositories?:readonly {repo:string}[]};
export function editOutputs(raw:unknown,scope:Scope,command:OutputCommand,id:()=>string):{value:ProjectView;raw:Record<string,unknown>}{
 const v=parseProjectView(raw,scope);
 if(!command||typeof command!=='object')throw Error('产出操作无效');
 let outputs:ViewOutput[]=[...(v.outputs||[])],sources:ViewSource[]=[...v.sources];
 if(command.kind==='remove'){
  if(!outputs.some(o=>o.id===command.id))throw Error('产出已不存在，请刷新');
  outputs=outputs.filter(o=>o.id!==command.id);
 }else if(command.kind==='put'){
  if(command.id!==undefined&&!outputs.some(o=>o.id===command.id))throw Error('产出已不存在，请刷新');
  if(typeof command.title!=='string'||typeof command.description!=='string'||!Array.isArray(command.sources)||command.sources.length>100||!Array.isArray(command.newSources)||command.newSources.length>20)throw Error('产出字段无效');
  const chosen=[...command.sources];
  if(chosen.some(key=>typeof key!=='string'||!sources.some(s=>s.id===key)))throw Error('原件已变化，请刷新');
  for(const n of command.newSources){
   if(!n||typeof n.title!=='string'||!n.title.trim()||n.title.length>300||typeof n.url!=='string'||n.url.length>2048||!projectGitObject(n.url,scope))throw Error('新原件需要已关联仓库中的确切提交链接');
   const url=new URL(n.url).href;
   let source=sources.find(s=>s.url===url);
   if(!source){source={id:id(),title:n.title.trim(),url};sources.push(source);}
   chosen.push(source.id);
  }
  const selected=[...new Set(chosen)],prior=command.id?outputs.find(o=>o.id===command.id):undefined;
  const requestedComparison=command.comparison===undefined?prior?.comparison:command.comparison||undefined;
  if(command.comparison&&(!selected.includes(command.comparison.baseSource)||!selected.includes(command.comparison.headSource)))throw Error('固定版本比较来源必须包含在产出原件中');
  const comparison=requestedComparison&&selected.includes(requestedComparison.baseSource)&&selected.includes(requestedComparison.headSource)?requestedComparison:undefined;
  const output:ViewOutput={id:command.id||id(),title:command.title.trim(),description:command.description,sources:selected,...(comparison?{comparison}:{})};
  outputs=command.id?outputs.map(o=>o.id===command.id?output:o):[...outputs,output];
 }else throw Error('未知产出操作');
 // Preserve all unrelated fields, timestamps and existing raw source objects, including unknown extensions.
 const original=raw as Record<string,unknown>;
 const oldSources=original.sources as unknown[];
 const oldOutputs=(original.outputs||[]) as Record<string,unknown>[];
 const rawOutputs=outputs.map(o=>{const prior=oldOutputs.find(x=>x.id===o.id);if(!prior||command.kind!=='put'||command.id!==o.id)return prior||o;const updated={...prior,...o};if(!o.comparison)delete updated.comparison;return updated;});
 const next={...original,sources:[...oldSources,...sources.slice(v.sources.length)],outputs:rawOutputs};
 return {value:parseProjectView(next,scope),raw:next};
}

/** An initial registration records no inferred knowledge or acceptance. */
export function initialOutputView(scope:ViewScope,at:string,head?:string):ProjectView{
 return parseProjectView({schema:projectViewSchema,project:scope.name,repo:scope.repo,managementRef:scope.managementRef,asOf:at,goal:'尚未记录项目目标',summary:'尚未整理项目认识。此记录仅用于登记实际产出。',basis:scope.repo?[{ref:scope.managementRef,sha:head}]:[],sources:[],topics:[],actions:[],changes:[],outputs:[]},scope);
}
