import {goalValid,workValid,conditionMet} from './management.ts';
import type {State,Work} from './management.ts';
import {currentPriorities} from './continuity.ts';

type Context={project:string;entry:string;revision?:number;observation:'available'|'missing'|'failed';role:string;manager:boolean;generation?:number;workId?:string;previous?:string};
const cut=(s:string,max=3000)=>s.length>max?s.slice(0,max)+'…（此处截断，请读原件）':s;
function workText(w:Work){
 return [w.id+' · '+w.title+' ['+w.state+']','责任：'+(w.responsible||'尚未分配'),'要求：'+cut(w.requirements),'预期成果：'+cut(w.expected),'完成条件：'+cut(w.completion),'当前授权：'+(w.boundary?cut(w.boundary):'未分配，不据此开展实施'),w.dependsOn.length?'前置工作：'+w.dependsOn.join('、'):'',w.note?'最近操作记录：'+cut(w.note):'',w.progress?['阶段记录（不等于验收）：'+cut(w.progress.finding),'差距：'+cut(w.progress.gap),'下一步：'+cut(w.progress.next),'依据：'+(w.progress.reference?w.progress.reference+' · '+w.progress.version:'记录者陈述，未附版本原件')].join('\n'):'',w.submission?'最近提交（是否有效须核对当前状态与依赖）：'+w.submission.reference+' · '+w.submission.version+'；'+cut(w.submission.note):''].filter(Boolean).join('\n');
}
export function recoveryText(s:State|undefined,c:Context):string{
 const lines=['接续 '+c.project+' / '+c.role+(c.generation?'（本地第 '+c.generation+' 代对话）':''),'项目管理入口：'+c.entry,'本机观察修订：'+(c.revision??'未知')+'；读取状态：'+({available:'已取得记录',missing:'没有管理记录',failed:'刷新失败，可能为旧缓存'}[c.observation]),'这是接续材料，不是新的授权或验收。先核对最新共享管理记录、项目规范、实际工程版本、授权 epoch 和成果通道；对话代次不能代替远端授权。'];
 if(s){
  if(s.definition)lines.push('项目目的：'+cut(s.definition.purpose),'范围：'+cut(s.definition.scope),'约束：'+cut(s.definition.constraints,6000));
  lines.push('目标路线：',...s.goals.slice(0,20).map(g=>g.id+' · '+g.title+' · '+(s.focus.includes(g.id)?'当前关注；':'')+(goalValid(s,g)?'已接受':g.acceptance?'原接受需复核':'尚未接受')+'\n预期成果：'+cut(g.expected,1500)+'\n接受条件：'+g.conditions.slice(0,20).map((c,i)=>(conditionMet(s,g,i)?'已记录满足：':'待满足或核对：')+cut(c,600)).join('；')));
  const p=currentPriorities(s);if(s.priorities)lines.push('近期重点依据：'+cut(s.priorities.note),'近期重点（仍未结束）：'+(p.map(w=>w.id+' · '+w.title).join(' → ')||'无'));
  const relevant=s.works.filter(w=>c.manager||w.responsible===c.role);
  const orderedBase=[...p,...s.works.filter(w=>!p.some(x=>x.id===w.id))];
  const ordered=[...relevant.filter(w=>w.id===c.workId),...orderedBase.filter(w=>relevant.includes(w)&&w.id!==c.workId&&w.state!=='cancelled'&&!workValid(s,w))];
  lines.push('当前责任工作（'+ordered.length+' 项）：',...ordered.slice(0,20).map(workText));
  if(ordered.length>20)lines.push('其余工作请读实际管理记录。');
  const done=relevant.filter(w=>w.submission&&workValid(s,w)).slice(-10);
  if(done.length)lines.push('在所观察记录中有效接受的工作：',...done.map(w=>w.id+' · '+w.title+' · '+w.submission!.version+' · '+w.submission!.reference));
  const resolved=s.decisions.filter(d=>d.state!=='pending').slice(-10);if(resolved.length)lines.push('近期已处理决定（仍需回读最新约束）：',...resolved.map(d=>d.id+' · '+d.title+' · '+(d.state==='approved'?'同意':'退回')+'；'+cut(d.resolution||'',1500)));
  const decisions=s.decisions.filter(d=>d.state==='pending');if(decisions.length)lines.push('未决事项：',...decisions.slice(0,20).map(d=>d.id+' · '+d.title+'：'+cut(d.note,1000)));
 }
 if(c.previous)lines.push('上一代本地交接原文（仅历史参考，不代表当前授权）：'+cut(c.previous,2000));
 lines.push('开始工作前确认实际变化；自主研究获准范围内的问题，保存真实成果及有效认识；重大变化按项目决定机制处理。');
 return lines.join('\n\n').slice(0,900000);
}
