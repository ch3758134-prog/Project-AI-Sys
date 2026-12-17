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

/** Read-only dependency and activity assessment: distinguish recorded state from actual readiness.
 *  The result never grants authorization, changes priorities or rewrites history. */
export function workReadiness(s:State,w:Work,valid:(s:State,w:Work)=>boolean):{kind:'history'|'complete'|'review'|'dependency'|'paused'|'waiting'|'prepare'|'ready'|'active';blockers:Work[]}{
 const blockers=missingDependencies(s,w,valid);
 if(s.lifecycle==='ended'||s.lifecycle==='archived'||w.state==='cancelled')return {kind:'history',blockers};
 if(valid(s,w))return {kind:'complete',blockers};
 if(['submitted','review','accepted'].includes(w.state))return {kind:'review',blockers};
 if(blockers.length)return {kind:'dependency',blockers};
 if(s.lifecycle!=='active')return {kind:'paused',blockers};
 if(w.state==='blocked')return {kind:'waiting',blockers};
 if(w.state==='planned'||w.state==='ready'||!w.responsible||!w.boundary)return {kind:'prepare',blockers};
 return {kind:w.state==='active'?'active':'ready',blockers};
}
export function readinessLabel(s:State,w:Work,valid:(s:State,w:Work)=>boolean):string{
 const r=workReadiness(s,w,valid);
 return r.kind==='dependency'?'依赖待满足：'+r.blockers.map(x=>x.title).join('、'):r.kind==='paused'?'项目未开展或已暂停':r.kind==='review'&&r.blockers.length?'成果复核 · 前置失效：'+r.blockers.map(x=>x.title).join('、'):'';
}
/** Actual unresolved root dependencies. Cancelled predecessors remain decisions, not runnable tasks. */
function rootsFor(target:Work,byId:Map<string,Work>,validity:Map<string,boolean>):Work[]{
 const seen=new Set<string>(),roots:Work[]=[],pending=[...target.dependsOn].reverse();
 while(pending.length){
  const id=pending.pop()!;if(seen.has(id)||validity.get(id))continue;seen.add(id);
  const w=byId.get(id);if(!w)continue;
  const parents=w.dependsOn.filter(d=>!validity.get(d));
  if(w.state==='cancelled'||!parents.length){roots.push(w);continue;}
  for(const parent of [...parents].reverse())pending.push(parent);
 }
 return roots;
}
export function unresolvedDependencyRoots(s:State,target:Work,valid:(s:State,w:Work)=>boolean):Work[]{
 return rootsFor(target,new Map(s.works.map(w=>[w.id,w])),new Map(s.works.map(w=>[w.id,valid(s,w)])));
}
/** Show dependency roots, not a made-up priority. A diamond is counted once per downstream work. */
export function dependencyFrontier(s:State,valid:(s:State,w:Work)=>boolean):{work:Work;downstream:Work[]}[]{
 if(s.lifecycle==='ended'||s.lifecycle==='archived')return [];
 const byId=new Map(s.works.map(w=>[w.id,w])),roots=new Map<string,{work:Work;downstream:Work[]}>();
 const validity=new Map(s.works.map(w=>[w.id,valid(s,w)]));
 for(const target of s.works){
  if(target.state==='cancelled'||validity.get(target.id))continue;
  for(const w of rootsFor(target,byId,validity)){const row=roots.get(w.id)||{work:w,downstream:[]};row.downstream.push(target);roots.set(w.id,row);}
 }
 return [...roots.values()].sort((a,b)=>b.downstream.length-a.downstream.length);
}
export function observedWorkFocus(s:State,valid:(s:State,w:Work)=>boolean):{explicit:Work[];inProgress:Work[];toPrepare:Work[];review:Work[];waiting:Work[];dependency:Work[];paused:Work[];closed:boolean}{
 const closed=s.lifecycle==='ended'||s.lifecycle==='archived';
 const empty={explicit:[],inProgress:[],toPrepare:[],review:[],waiting:[],dependency:[],paused:[],closed};if(closed)return empty;
 const actual=s.works.filter(w=>w.state!=='cancelled'&&!valid(s,w));
 const explicit=currentPriorities(s),selected=new Set(explicit.map(w=>w.id));
 const rest=actual.filter(w=>!selected.has(w.id));
 const focused=(w:Work)=>s.focus.includes(w.goalId);
 const order=(rows:Work[])=>[...rows.filter(focused),...rows.filter(w=>!focused(w))];
 const kinds=new Map(rest.map(w=>[w.id,workReadiness(s,w,valid).kind]));
 const of=(...ks:ReturnType<typeof workReadiness>['kind'][])=>order(rest.filter(w=>ks.includes(kinds.get(w.id)!)));
 return {explicit,inProgress:of('active','ready'),toPrepare:of('prepare'),review:of('review'),waiting:of('waiting'),dependency:of('dependency'),paused:of('paused'),closed};
}

/** Context selection is a reading aid, not authority. Unassigned work never implies an empty role owns all unassigned work. */
export function workInContext(w:Pick<Work,'id'|'responsible'>,role:string,manager:boolean,selected?:string):boolean{
 return manager||!!role&&w.responsible===role||!role&&!w.responsible&&w.id===selected;
}
