import {workValid} from './management.ts';
import type {Journal,State,Work} from './management.ts';

export type SubmissionStatus='accepted'|'review'|'historical'|'invalidated';
export function submissionStatus(s:State|undefined,w:Work,id=w.submission?.id):SubmissionStatus{
 if(!id||w.submission?.id!==id)return 'historical';
 if(w.state==='accepted')return s&&workValid(s,w)?'accepted':'invalidated';
 return ['submitted','review'].includes(w.state)?'review':'historical';
}
export const submissionLabels:Record<SubmissionStatus,string>={accepted:'有效接受（所观察记录）',review:'当前提交（非自动验收）',historical:'历史提交（非当前候选）',invalidated:'原接受需复核'};
export type ResultRecord={id:string;workId:string;title:string;goalId:string;version:string;reference:string;note:string;at:string;actor:string;status:SubmissionStatus};
/** Reconstruct actual submitted versions, not just the last submission slot. */
export function resultHistory(j:Journal,s:State):ResultRecord[]{
 const rows:ResultRecord[]=[];
 for(const e of j.entries){
  const c=e.command;
  if(c.kind!=='transition'||c.action!=='submit'||!c.reference||!c.version)continue;
  const w=s.works.find(x=>x.id===c.id);
  if(!w)continue;
  const status=submissionStatus(s,w,e.id);
  rows.push({id:e.id,workId:w.id,title:w.title,goalId:w.goalId,version:c.version,reference:c.reference,note:c.note,at:e.at,actor:e.actor.name,status});
 }
 return rows.reverse();
}
