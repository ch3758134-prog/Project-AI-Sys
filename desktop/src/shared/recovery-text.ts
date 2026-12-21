import {goalValid,workValid,conditionMet,workStatus,acceptanceIssues} from './management.ts';
import type {State,Work} from './management.ts';
import {submissionStatus,submissionLabels} from './result-history.ts';
import {currentPriorities,observedWorkFocus,workInContext,readinessLabel,dependencyFrontier,workReadiness,unresolvedDependencyRoots} from './continuity.ts';

type Context={project:string;entry:string;revision?:number;observation:'available'|'missing'|'failed'|'unobserved';observedAt?:string;role:string;manager:boolean;generation?:number;workId?:string;previous?:string;compact?:boolean;knowledgeEntry?:string;repositoryEntry?:string;observedSha?:string;managementToken?:string;managementError?:string;entryAlternatives?:string[]};
const cut=(s:string,max=3000)=>s.length>max?s.slice(0,max)+'…（此处截断，请读原件）':s;
function workText(s:State,w:Work,focused=false){
 const contract=(value:string)=>focused?value:cut(value);
 const readiness=workReadiness(s,w,workValid).kind;
 return [w.id+' · '+w.title+' ['+workStatus(s,w)+']','责任：'+(w.responsible||'尚未分配'),readinessLabel(s,w,workValid),'要求：'+contract(w.requirements),'预期成果：'+contract(w.expected),'完成条件：'+contract(w.completion),'记录的授权边界（须核对现行有效性）：'+(w.boundary?contract(w.boundary):'未分配，不据此开展实施'),readiness==='active'||readiness==='ready'?'':w.boundary?'当前状态不表示可以继续实施；先核对项目、依赖与实际授权。':'',w.dependsOn.length?'前置工作：'+w.dependsOn.join('、'):'',...acceptanceIssues(s,w).map(x=>'接受需复核依据：'+x.title+' · '+x.reason),w.note?'最近操作记录：'+cut(w.note):'',w.correction&&w.state!=='cancelled'?['尚待新成果核对的'+(w.correction.action==='return'?'退回':'重开')+'依据（原管理事件，不是新增授权）：'+w.correction.id+' · '+w.correction.actor+' · '+w.correction.at,contract(w.correction.note),w.correction.reference?'对应历史成果：'+w.correction.version+' · '+w.correction.reference:''].filter(Boolean).join('\n'):'',w.progress?['阶段记录（不等于验收）：'+cut(w.progress.finding),'差距：'+cut(w.progress.gap),'下一步：'+cut(w.progress.next),'依据：'+(w.progress.reference?w.progress.reference+' · '+w.progress.version:'记录者陈述，未附版本原件')].join('\n'):'',w.submission?submissionLabels[submissionStatus(s,w)]+'：'+w.submission.reference+' · '+w.submission.version+'；'+cut(w.submission.note):''].filter(Boolean).join('\n');
}
export function recoveryText(s:State|undefined,c:Context):string{
 const compact=!!c.compact&&!c.workId;
 const ordinary=c.observation==='missing'&&!s;
 const lines=['接续 '+c.project+' / '+(c.role||(c.workId?'未分配工作':'项目接续'))+(c.generation?'（本地第 '+c.generation+' 代对话）':''),...(c.repositoryEntry?['实际仓库入口：'+c.repositoryEntry]:[]),...(ordinary?(c.repositoryEntry?['未发现正式管理记录；候选路径（未确认存在）：'+c.entry]:['本地项目，没有已取得的正式管理记录']):[(c.observation==='available'?'项目管理入口：':'登记的管理记录候选入口（尚未核对）：')+c.entry]),...(c.knowledgeEntry?['项目知识入口：'+c.knowledgeEntry]:[]),...(c.observedSha&&/^[a-f0-9]{40}$/.test(c.observedSha)?['最近观测资料提交：'+c.observedSha+'（须重新核对当前分支）']:[]),'本机观察修订：'+(c.revision??'未知')+'；读取状态：'+({available:'已取得记录',missing:'没有管理记录',failed:'刷新失败，可能为旧缓存',unobserved:'尚未核对共享管理记录'}[c.observation])+(c.observedAt?'；记录观测时间：'+c.observedAt:''),ordinary?'这是接续材料，不是新的授权或验收。先从实际仓库入口（如有）、AGENTS.md、README 或现有项目规范定位目标、原件和约束；无需为了研究先建立正式管理记录或专项分工。仅在现有授权内行动，不据未发现记录推定权限。':'这是接续材料，不是新的授权或验收。先核对最新实际管理记录、项目规范、工程版本及成果通道；仅采用独立工作单元协议时核对授权 epoch，正式事件管理核对当前分配和依赖。对话代次不能代替远端授权。'];
 if(c.managementToken&&/^[a-f0-9]{40}$/.test(c.managementToken))lines.push('最近取得的管理文件 blob：'+c.managementToken+'（不是源码提交 SHA）');
 if(c.managementError)lines.push('管理来源核对问题：'+cut(c.managementError,2000)+'。保留已取得历史；不得据此新建替代管理记录或推定授权。');
 if(c.entryAlternatives?.length)lines.push('其他已观测项目入口候选（须回读现行入口，不自动切换权威）：',...c.entryAlternatives.slice(0,20),c.entryAlternatives.length>20?'其余候选查实际树。':'');
 if(s){
  const historical=c.observation!=='available';
  if(historical)lines.push('以下为已保留的管理记录历史快照；目标、分配、依赖、接受和决定均未确认仍有效。可用于调查，不据此继续实施、提交、写入或接受；先重新取得现行权威并核对实际授权。');
  const relevant=s.works.filter(w=>workInContext(w,c.role,c.manager,c.workId));
  const focused=c.workId?relevant.find(w=>w.id===c.workId):undefined;
  // Same-goal context and actual ancestor/descendant relations, not all manager-visible work.
  const related=new Set<string>();
  if(focused){
   const byId=new Map(s.works.map(w=>[w.id,w]));
   const downstream=new Map<string,string[]>();
   for(const w of s.works)for(const id of w.dependsOn){const list=downstream.get(id)||[];list.push(w.id);downstream.set(id,list);}
   const traverse=(next:(id:string)=>string[])=>{const seen=new Set<string>(),pending=[focused.id];while(pending.length){const id=pending.pop()!;if(seen.has(id))continue;seen.add(id);related.add(id);for(const n of next(id))if(!seen.has(n))pending.push(n);}};
   traverse(id=>byId.get(id)?.dependsOn||[]);traverse(id=>downstream.get(id)||[]);
   for(const w of s.works)if(w.goalId===focused.goalId)related.add(w.id);
  }
  const scoped=c.workId?relevant.filter(w=>related.has(w.id)):relevant;
  const p=currentPriorities(s);
  const activity=observedWorkFocus(s,workValid);
  const orderedBase=[...activity.explicit,...activity.inProgress,...activity.review,...activity.waiting,...activity.toPrepare,...activity.dependency,...activity.paused];
  if(activity.closed)lines.push('项目已经结束或归档：以下只用于历史回顾，不能据此开展新工作。');
  else if(s.lifecycle==='paused'||s.lifecycle==='draft')lines.push('项目当前未处于正式开展状态：工作索引不授予开工权限。');
  if(c.workId){
   if(focused){
    lines.push(historical?'历史指定工作（完整记录；当前授权未核对）：':'本次指定工作（完整要求；不代表新增授权）：',workText(s,focused,true));
    if(focused.dependsOn.length)lines.push('直接前置工作（观察状态，须回查）：',...focused.dependsOn.map(id=>{const w=s.works.find(x=>x.id===id);return w?[id+' · '+w.title+' ['+workStatus(s,w)+'] · '+(workValid(s,w)?'有效接受':'尚未有效接受'),w.submission?submissionLabels[submissionStatus(s,w)]+'：'+w.submission.reference+' · '+w.submission.version:'',w.progress?.reference?'阶段依据：'+w.progress.reference+' · '+w.progress.version:''].filter(Boolean).join('；'):id+' · 未找到';}));
     const roots=unresolvedDependencyRoots(s,focused,workValid).filter(w=>!focused.dependsOn.includes(w.id));
    if(roots.length)lines.push(historical?'历史传递依赖根因（当前未核对）：':'传递依赖根因（只读影响判断，不授予实施权限）：',...roots.slice(0,20).map(w=>[w.id+' · '+w.title+' ['+workStatus(s,w)+']',w.state==='cancelled'?'已取消，须由现行决定处理，不能直接开展':w.responsible?'记录责任：'+w.responsible:'尚未分配',w.submission?'原成果依据：'+w.submission.reference+' · '+w.submission.version:''].filter(Boolean).join('；')),roots.length>20?'其余根因请从实际管理记录读取。':'');
   }else lines.push('指定工作未在当前责任范围或记录中找到：'+c.workId+'；不得据此推定权限。');
  }
  if(compact){
   const active=relevant.filter(w=>w.state==='active');
   const scope=active[0]?.boundary;
   if(scope&&active.every(w=>w.boundary===scope))lines.push((historical?'历史快照中的':'记录中')+'进行中工作共用的分配边界（须逐项核实）：'+cut(scope));
  }
  // Show the selected assignment and resolutions before the definition. Text alone cannot settle conflicts.
  const resolved=s.decisions.filter(d=>d.state!=='pending').reverse().sort((a,b)=>(b.resolutionEvent?.order??0)-(a.resolutionEvent?.order??0));
  if(resolved.length)lines.push(historical?'历史已处理决定（当前效力未核对；提案不代表授权）：':'已处理的项目决定（按明确适用范围与工作分配、项目定义合读；提案原文仅用于理解适用范围及反证，不单独授予权限）：',
   ...resolved.slice(0,10).map(d=>d.id+' · '+d.title+' · '+(d.state==='approved'?'同意':'退回')+(d.resolutionEvent?'；处理事件：'+d.resolutionEvent.id:'')+'；'+cut(d.resolution||'',1500)+'\n'+(d.state==='approved'?'原提案依据（须与处理结论合读，不是独立授权）：':'被退回的原提案（仅历史反证，不可作为授权）：')+cut(d.note,1500)),
   ...(resolved.length>10?['另有 '+(resolved.length-10)+' 项已处理决定，请回读管理原件。']:[]));
  if(s.definition)lines.push('项目定义原文（部分内容可能经明确决定调整，冲突未核清时先做不受影响的工作）：',
   '项目目的：'+cut(s.definition.purpose),'范围：'+cut(s.definition.scope),'整体成功条件：'+cut(s.definition.success),
   '记录的项目负责人：'+cut(s.definition.owner,500),'定义中的约束：'+cut(s.definition.constraints,6000));
  if(s.priorities&&s.lifecycle!=='ended'&&s.lifecycle!=='archived')lines.push('近期重点依据：'+cut(s.priorities.note),'近期重点（仍未结束；不等于可开展）：'+(p.slice(0,20).map(w=>w.id+' · '+cut(w.title,300)).join(' → ')||'无')+(p.length>20?'；另有 '+(p.length-20)+' 项，请读管理记录。':''));
  const goalOrder=[...s.goals.filter(g=>g.id===focused?.goalId),...s.goals.filter(g=>g.id!==focused?.goalId&&s.focus.includes(g.id)),...s.goals.filter(g=>g.id!==focused?.goalId&&!s.focus.includes(g.id))];
  lines.push('目标路线：',...goalOrder.slice(0,20).map(g=>g.id+' · '+g.title+' · '+(s.focus.includes(g.id)?'当前关注；':'')+(goalValid(s,g)?'已接受':g.acceptance?'原接受需复核':'尚未接受')+(compact||!!c.workId&&g.id!==focused?.goalId?'':('\n预期成果：'+cut(g.expected,1500)+'\n接受条件：'+g.conditions.slice(0,20).map((condition,i)=>(conditionMet(s,g,i)?'已记录满足：':'待满足或核对：')+cut(condition,600)).join('；')+(g.conditions.length>20?'；另有 '+(g.conditions.length-20)+' 项接受条件，须查完整目标原件。':'')))));
  if(goalOrder.length>20)lines.push('另有 '+(goalOrder.length-20)+' 个目标，按管理入口读取。');
  if(c.manager&&!c.workId){const roots=dependencyFrontier(s,workValid);if(roots.length)lines.push(historical?'历史依赖瓶颈（当前未核对）：':'实际依赖瓶颈（派生影响范围，不是新增优先级或授权）：',...roots.slice(0,8).map(row=>row.work.id+' · '+row.work.title+' ['+workStatus(s,row.work)+']；影响 '+row.downstream.length+' 项工作：'+row.downstream.slice(0,5).map(w=>w.title).join('、')));}
  const ordered=[...relevant.filter(w=>w.id===c.workId),...orderedBase.filter(w=>relevant.includes(w)&&w.id!==c.workId&&w.state!=='cancelled'&&!workValid(s,w))];
  const briefWork=(w:Work)=>[w.id+' · '+w.title+' ['+workStatus(s,w)+']',w.responsible?'责任：'+w.responsible:'尚未分配',readinessLabel(s,w,workValid),w.correction?'退回/重开依据：'+cut(w.correction.note,250)+'（'+w.correction.id+'）':'',w.progress?'阶段记录：'+cut(w.progress.finding,250):'',w.submission?submissionLabels[submissionStatus(s,w)]+'：'+w.submission.reference+' · '+w.submission.version:''].filter(Boolean).join('；');
  if(c.workId){
   const other=ordered.filter(w=>w.id!==c.workId&&related.has(w.id)&&!focused?.dependsOn.includes(w.id));
   if(other.length)lines.push('其他相关工作索引（同目标或实际依赖，'+other.length+' 项，按需读完整合同）：',...other.slice(0,20).map(briefWork));
   if(focused&&ordered.some(w=>w.id!==c.workId&&!related.has(w.id)))lines.push('未展开其他目标下无直接或传递依赖关系的工作；全项目原件仍可查阅。');
   if(other.length>20)lines.push('其余相关工作请读实际管理记录。');
  }else lines.push((historical?'历史责任工作（':'当前责任工作（')+ordered.length+' 项）：',...ordered.slice(0,20).map(w=>compact?briefWork(w):workText(s,w)));
  if(compact)lines.push('这是项目接续索引。开始具体工作前从管理入口核对其完整要求、授权、依赖和完成条件；不要求先登记即时研究，不由摘要推定授权。');
  if(!c.workId&&ordered.length>20)lines.push('其余工作请读实际管理记录。');
  const invalidated=scoped.filter(w=>w.state==='accepted'&&!workValid(s,w));
  if(invalidated.length)lines.push('原接受已失效、需要复核（不自动重开或扩大授权）：',...invalidated.slice(0,20).map(w=>w.id+' · '+w.title+'；'+acceptanceIssues(s,w).map(x=>x.title+'：'+x.reason).join('；')));
  const done=scoped.filter(w=>w.submission&&workValid(s,w)&&(!focused||w.id===focused.id||focused.dependsOn.includes(w.id))).slice(-10);
  if(done.length)lines.push('在所观察记录中有效接受的工作：',...done.map(w=>w.id+' · '+w.title+' · '+w.submission!.version+' · '+w.submission!.reference));
  const decisions=s.decisions.filter(d=>d.state==='pending');if(decisions.length)lines.push(historical?'历史未决事项（须核对现行状态）：':'未决事项：',...decisions.slice(0,20).map(d=>d.id+' · '+d.title+'：'+cut(d.note,1000)),...(decisions.length>20?['另有 '+(decisions.length-20)+' 项未决事项，请回读管理原件。']:[]));
 }
 if(c.previous)lines.push('上一代本地交接原文（仅历史参考，不代表当前授权）：'+cut(c.previous,compact?600:2000));
 lines.push('开始工作前确认实际变化；自主研究获准范围内的问题，保存真实成果及有效认识；重大变化按项目决定机制处理。');
 const packet=lines.join('\n\n');
 return packet.length<=900000?packet:packet.slice(0,899800)+'\n\n【接续材料超出容量，后续内容未完整呈现；必须读取实际管理入口及原件，不得以此摘要代替授权、约束或验收。】';
}

/** A portable copy omits private chat history, local error details and workspace notes. */
export function portableRecoveryText(s:State|undefined,c:Context,sharedSummary?:string):string{
 const text=recoveryText(s,{...c,previous:undefined,generation:undefined,managementError:c.managementError?'读取异常，先在原环境核对。':undefined});
 const summary=c.observation==='available'&&sharedSummary?'上次取得的共享认识（仅供查找，须核对当前版本）\n'+cut(sharedSummary,1200):'';
 return [text,summary,c.repositoryEntry?'请从现有本地工程或共享仓库核对当前分支、工作树和项目入口，按已授权范围继续。无需绑定对话。':'请在原项目核对本地资料和实际授权，未附带本机文件。'].filter(Boolean).join('\n\n');
}
/** A focused discussion starts from the actual object, not a generated task or full project dump. */
export function objectDiscussionText(c:{project:string;entry?:string;title:string;scope?:string;source?:string;revision?:string;location?:string;local?:boolean;context?:string;repository?:string;framework?:string;references?:readonly {title:string;url:string}[]}):string{
 const lines=['项目：'+cut(c.project,200),'讨论对象：'+cut(c.title,300)];
 if(c.repository)lines.push('实际仓库入口：'+c.repository);
 if(c.entry)lines.push('项目知识入口：'+c.entry);
 if(c.framework)lines.push(c.framework);
 if(c.scope)lines.push('关联内容：'+cut(c.scope,300));
 if(c.context)lines.push('当前对象的整理内容（须回查原件，不是新授权）：\n'+cut(c.context,4000));
 if(c.source)lines.push((c.local?'关联来源（不代表当前本地正文）：':'原件或来源引用：')+c.source);
 if(c.revision)lines.push('已定位版本：'+c.revision+'（用于定位，不表示已完成原件验证）');
 if(c.location)lines.push('已定位位置：'+cut(c.location,1000));
 if(c.local)lines.push('这是本地对象；当前对话不一定能访问原件。未实际取得内容时，请要求必要资料，不以其他版本代替。');
 if(c.references?.length)lines.push('相关原件入口（按需读取）：',...c.references.slice(0,8).map(r=>cut(r.title,300)+'：'+r.url));
 lines.push('请先核对实际对象和项目的有效约束，再围绕我接下来提出的问题开展讨论或研究。上述对象信息不是新的实施授权，不要求先创建工作条目；重要认识与决定按既有项目方法保存。');
 return lines.join('\n');
}

/** Ordinary work is a real object. Explicit discussion shares its record, not a new assignment. */
export function ordinaryWorkDiscussionText(c:{project:string;repository?:string;entry?:string;framework?:string;title:string;id:string;body:string;status:string;responsible?:string;source?:string;updated:string;observedAt?:string;version?:string;next?:string;criteria?:string;review?:string;local:boolean;observationFailed?:boolean}):string{
 return ['接续项目工作：'+c.project,c.repository?'实际仓库入口：'+c.repository:'',c.entry?'项目知识入口：'+c.entry:'',c.framework||'','当前选定工作：'+c.title+'（'+c.id+'）','记录状态：'+c.status+(c.responsible?'；记录责任：'+c.responsible:''),'记录修订：'+c.updated,c.observedAt?'远端记录观测时间：'+c.observedAt:'',c.observationFailed?'最近共享资料同步失败，此远端记录只能作历史参考。':'',c.source?'原始工作入口（须回读当前）：'+c.source:'',c.version?'记录版本（须核对其适用性）：'+c.version:'',c.local?'这是用户主动选择的本地工作正文，不自动传输其他资料、附件或本机路径。':'远端工作状态是已有记录，不等于正式接受。','工作正文：\n'+cut(c.body,20000),c.criteria?'完成条件：'+cut(c.criteria,20000):'',c.next?'下一步或等待条件：'+cut(c.next,20000):'',c.review?'既有检查结论（须核对）：'+cut(c.review,20000):'','请以该工作及其真实依据接续。不是新的授权、正式分配或验收；不需要先创建角色、正式管理记录或重复工作。'].filter(Boolean).join('\n\n');
}
