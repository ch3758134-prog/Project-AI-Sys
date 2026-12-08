import type {Journal,Entry,State} from './management.ts';
import {replay,workValid,goalValid} from './management.ts';

export type ReviewCursor={projectId:string;source:string;eventId:string;revision:number};
export type ChangeRow={id:string;at:string;actor:string;title:string;detail:string;route:string;reference?:string;category:'work'|'goal'|'decision'|'project'};
const identity=(j:Journal)=>j.source?j.source.repo+'@'+j.source.ref:'local';
export function reviewCursor(j:Journal):ReviewCursor|undefined{
 const last=j.entries.at(-1);return last?{projectId:j.projectId,source:identity(j),eventId:last.id,revision:j.entries.length}:undefined;
}
export function reviewedCount(j:Journal,c?:ReviewCursor):number{
 if(!c||c.projectId!==j.projectId||c.source!==identity(j)||!Number.isSafeInteger(c.revision)||c.revision<1||j.entries[c.revision-1]?.id!==c.eventId)return 0;
 return c.revision;
}
function describe(e:Entry,s:State):ChangeRow{
 const c=e.command,w=(id:string)=>s.works.find(x=>x.id===id)?.title||id,g=(id:string)=>s.goals.find(x=>x.id===id)?.title||id;
 const base={id:e.id,at:e.at,actor:e.actor.name};
 const work=(id:string,title:string,detail:string,reference?:string):ChangeRow=>({...base,category:'work',title:title+' · '+w(id),detail,route:'managed-work:'+id,reference});
 const goal=(id:string,title:string,detail:string):ChangeRow=>({...base,category:'goal',title:title+' · '+g(id),detail,route:'plan'});
 const project=(title:string,detail:string,route='plan'):ChangeRow=>({...base,category:'project',title,detail,route});
 switch(c.kind){
 case 'define':return project('项目定义',c.purpose);
 case 'enablePlanning':return project('启用滚动规划',c.note);
 case 'focus':return project('当前关注目标',c.ids.map(g).join('、'));
 case 'priorities':return project('调整近期重点',c.ids.map(w).join(' → ')+'；'+c.note);
 case 'goal':return goal(c.id||e.id,c.id?'调整目标':'建立目标',c.expected);
 case 'work':return work(e.id,'建立工作',c.expected);
 case 'reviseWork':return work(c.id,'调整工作并撤销原授权',c.note);
 case 'assign':return work(c.id,c.start?'分配并开展':'分配责任',c.responsible+'；'+c.boundary);
 case 'checkpoint':return work(c.id,'研发进展',c.finding+'\n差距：'+c.gap+'\n下一步：'+c.next,c.reference);
 case 'transition':return work(c.id,({prepare:'准备工作',start:'开始工作',block:'记录等待',resume:'恢复工作',submit:'提交成果',review:'开展检查',accept:'接受成果',reviewAccept:'检查并接受',return:'退回成果',cancel:'取消工作',reopen:'重新开展'})[c.action],c.note+(c.version?'\n版本：'+c.version:''),c.reference);
 case 'evaluate':return goal(c.goalId,'条件评价',({met:'满足',partial:'部分满足',not_met:'不满足'})[c.result]+'；'+c.note);
 case 'acceptGoal':return goal(c.id,'接受目标',c.note);
 case 'decision':return {...base,category:'decision',title:'提出决定 · '+c.title,detail:c.note,route:'results'};
 case 'resolve':return {...base,category:'decision',title:(c.approved?'同意':'退回')+' · '+(s.decisions.find(d=>d.id===c.id)?.title||c.id),detail:c.note,route:'results'};
 case 'lifecycle':return project('项目状态 · '+({draft:'草拟',active:'开展中',paused:'暂停',ended:'结束',archived:'归档'})[c.target],c.note);
 }
}
export function reviewChanges(j:Journal,c?:ReviewCursor){
 const from=reviewedCount(j,c),s=replay(j);
 const rows=j.entries.slice(from).map(e=>describe(e,s)).reverse();
 return {from,total:j.entries.length,rows,initial:from===0,invalidatedWorks:s.works.filter(w=>w.state==='accepted'&&!workValid(s,w)),invalidatedGoals:s.goals.filter(g=>g.acceptance&&!goalValid(s,g))};
}
