import {workValid} from './management.ts';
import type {Journal,State,Work} from './management.ts';

export type SubmissionStatus='accepted'|'review'|'historical'|'invalidated';
export function submissionStatus(s:State|undefined,w:Work,id=w.submission?.id):SubmissionStatus{
 if(!id||w.submission?.id!==id)return 'historical';
 if(w.state==='accepted')return s&&workValid(s,w)?'accepted':'invalidated';
 return ['submitted','review'].includes(w.state)?'review':'historical';
}
export const submissionLabels:Record<SubmissionStatus,string>={accepted:'有效接受（所观察记录）',review:'当前提交（非自动验收）',historical:'历史提交（非当前候选）',invalidated:'原接受需复核'};
export type ResultReview={id:string;action:'review'|'accept'|'reviewAccept'|'return'|'reopen'|'cancel';at:string;actor:string;note:string};
export const resultReviewLabels:Record<ResultReview['action'],string>={review:'开展检查',accept:'原接受决定',reviewAccept:'原检查并接受',return:'退回',reopen:'重新开展',cancel:'取消'};
export type ResultRecord={id:string;workId:string;title:string;goalId:string;version:string;reference:string;note:string;at:string;actor:string;status:SubmissionStatus;reviews:ResultReview[]};
/** Reconstruct actual submitted versions, not just the last submission slot. */
export function resultHistory(j:Journal,s:State):ResultRecord[]{
 const rows:ResultRecord[]=[],latest=new Map<string,ResultRecord>(),works=new Map(s.works.map(w=>[w.id,w]));
 for(const e of j.entries){
  const c=e.command;
  if(c.kind==='reviseWork'){latest.delete(c.id);continue;}
  if(c.kind!=='transition')continue;
  if(c.action==='submit'&&c.reference&&c.version){
   const w=works.get(c.id);if(!w)continue;
   const row:ResultRecord={id:e.id,workId:w.id,title:w.title,goalId:w.goalId,version:c.version,reference:c.reference,note:c.note,at:e.at,actor:e.actor.name,status:submissionStatus(s,w,e.id),reviews:[]};
   rows.push(row);latest.set(c.id,row);
  }else if(c.action==='review'||c.action==='accept'||c.action==='reviewAccept'||c.action==='return'||c.action==='reopen'||c.action==='cancel'){
   latest.get(c.id)?.reviews.push({id:e.id,action:c.action,at:e.at,actor:e.actor.name,note:c.note});
  }
 }
 return rows.reverse();
}
