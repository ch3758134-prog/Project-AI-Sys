import type {State,Work,Entry} from './management.ts';

export type ContinuityCommand=
 |{kind:'enablePlanning';note:string}
 |{kind:'checkpoint';id:string;finding:string;gap:string;next:string;reference?:string;version?:string}
 |{kind:'priorities';ids:string[];note:string};
export type Progress={id:string;at:string;actor:string;finding:string;gap:string;next:string;reference?:string;version?:string};
export type Priorities={id:string;at:string;note:string;ids:string[]};
function check(ok:unknown,msg:string):asserts ok{if(!ok)throw Error(msg);}
function str(x:unknown,empty=false){check(typeof x==='string'&&x.length<=20000&&(empty||x.trim()),'进展或计划必要信息缺失');return x;}
export function applyContinuity(s:State,e:Entry,c:ContinuityCommand,shared:boolean):void{
 if(c.kind==='enablePlanning'){
  check(e.actor.role==='owner','启用扩展需负责人确认');
  check(!s.planning,'滚动规划已启用');str(c.note);s.planning=true;return;
 }
 check(s.planning,'尚未启用滚动规划');
 if(c.kind==='priorities'){
  check(e.actor.role!=='worker','近期重点需管理权限');
  check(Array.isArray(c.ids)&&c.ids.length<=1000&&new Set(c.ids).size===c.ids.length,'近期重点列表无效');
  for(const id of c.ids){const w=s.works.find(w=>w.id===id);check(w&&!['accepted','cancelled'].includes(w.state),'请选择尚未结束的实际工作');}
  s.priorities={id:e.id,at:e.at,ids:[...c.ids],note:str(c.note)};return;
 }
 check(s.lifecycle==='active'||s.lifecycle==='paused','项目尚未开展');
 const w=s.works.find(w=>w.id===c.id);
 check(w&&['active','blocked','submitted','review'].includes(w.state),'当前工作不能记录研发进展');
 check(w.responsible&&w.boundary,'工作缺少当前授权');
 check(e.actor.role!=='worker'||e.actor.name===w.responsible,'专项未被分配此工作');
 const reference=c.reference===undefined?undefined:str(c.reference),version=c.version===undefined?undefined:str(c.version);
 check(!!reference===!!version,'实际依据与版本须同时提供');
 if(shared&&reference)check(/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/(?:commit\/[a-f0-9]{40}|blob\/[a-f0-9]{40}\/.+)$/.test(reference),'共享依据须引用确切 Git 提交或文件版本');
 w.progress={id:e.id,at:e.at,actor:e.actor.name,finding:str(c.finding),gap:str(c.gap),next:str(c.next),reference,version};
}
export function currentPriorities(s:State):Work[]{
 return (s.priorities?.ids||[]).map(id=>s.works.find(w=>w.id===id)).filter((w):w is Work=>!!w&&!['accepted','cancelled'].includes(w.state));
}
export function missingDependencies(s:State,w:Work,valid:(s:State,w:Work)=>boolean):Work[]{
 return w.dependsOn.map(id=>s.works.find(x=>x.id===id)).filter((x):x is Work=>!!x&&!valid(s,x));
}

/** Read-only work discovery from actual focus/assignment. Not a priority decision or authorization. */
export function observedWorkFocus(s:State,valid:(s:State,w:Work)=>boolean):{explicit:Work[];inProgress:Work[];toPrepare:Work[];review:Work[];waiting:Work[];closed:boolean}{
 const closed=s.lifecycle==='ended'||s.lifecycle==='archived';
 const empty={explicit:[],inProgress:[],toPrepare:[],review:[],waiting:[],closed};if(closed)return empty;
 const actual=s.works.filter(w=>w.state!=='cancelled'&&!valid(s,w));
 const explicit=currentPriorities(s),selected=new Set(explicit.map(w=>w.id));
 const rest=actual.filter(w=>!selected.has(w.id));
 const focused=(w:Work)=>s.focus.includes(w.goalId);
 const order=(rows:Work[])=>[...rows.filter(focused),...rows.filter(w=>!focused(w))];
 return {explicit,inProgress:order(rest.filter(w=>w.state==='active'||w.state==='assigned')),toPrepare:order(rest.filter(w=>w.state==='planned'||w.state==='ready')),review:order(rest.filter(w=>['submitted','review','accepted'].includes(w.state))),waiting:order(rest.filter(w=>w.state==='blocked')),closed};
}

/** Context selection is a reading aid, not authority. Unassigned work never implies an empty role owns all unassigned work. */
export function workInContext(w:Pick<Work,'id'|'responsible'>,role:string,manager:boolean,selected?:string):boolean{
 return manager||!!role&&w.responsible===role||!role&&!w.responsible&&w.id===selected;
}
