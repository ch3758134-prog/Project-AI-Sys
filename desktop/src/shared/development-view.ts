import {workValid,goalValid,conditionMet} from './management.ts';
import type {State,Work} from './management.ts';
import {currentPriorities,missingDependencies} from './continuity.ts';

export type DevelopmentRow={work:Work;finding?:string;gap?:string;next?:string;reference?:string;version?:string;basis:'observation'|'submission'|'none';reviewNeeded:boolean;dependencies:string[]};
export function developmentRows(s:State):DevelopmentRow[]{
 const p=currentPriorities(s),ordered=[...p,...s.works.filter(w=>!p.some(x=>x.id===w.id))];
 return ordered.filter(w=>w.state!=='cancelled').map(w=>{
  const progress=w.progress,submission=w.submission;
  const reference=progress?progress.reference:submission?.reference;
  const version=progress?progress.version:submission?.version;
  const valid=workValid(s,w),dependencies=missingDependencies(s,w,workValid).map(d=>d.title);
  return {work:w,finding:progress?.finding||submission?.note,gap:progress?.gap,next:progress?.next,reference,version,basis:progress?'observation':submission?'submission':'none',reviewNeeded:['submitted','review','blocked'].includes(w.state)||w.state==='accepted'&&!valid,dependencies};
 });
}
export function developmentView(s:State){
 const rows=developmentRows(s);
 return {rows,goals:s.goals.map(g=>({goal:g,accepted:goalValid(s,g),conditionsMet:g.conditions.filter((_,i)=>conditionMet(s,g,i)).length,rows:rows.filter(r=>r.work.goalId===g.id)})),review:rows.filter(r=>r.reviewNeeded),priorities:currentPriorities(s),decisions:s.decisions.filter(d=>d.state==='pending')};
}
