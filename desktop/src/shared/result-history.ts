import {workValid} from './management.ts';
import type {Journal,State} from './management.ts';

export type ResultRecord={id:string;workId:string;title:string;goalId:string;version:string;reference:string;note:string;at:string;actor:string;status:'accepted'|'review'|'historical'|'invalidated'};
/** Reconstruct actual submitted versions, not just the last submission slot. */
export function resultHistory(j:Journal,s:State):ResultRecord[]{
 const rows:ResultRecord[]=[];
 for(const e of j.entries){
  const c=e.command;
  if(c.kind!=='transition'||c.action!=='submit'||!c.reference||!c.version)continue;
  const w=s.works.find(x=>x.id===c.id);
  if(!w)continue;
  const current=w.submission?.id===e.id;
  const status:ResultRecord['status']=!current?'historical':workValid(s,w)?'accepted':w.state==='accepted'?'invalidated':['submitted','review'].includes(w.state)?'review':'historical';
  rows.push({id:e.id,workId:w.id,title:w.title,goalId:w.goalId,version:c.version,reference:c.reference,note:c.note,at:e.at,actor:e.actor.name,status});
 }
 return rows.reverse();
}
