/** One authoritative management journal, shared by local and remote projects. */
import {applyContinuity} from './continuity.ts';
import {journalLimits} from './management-capacity.ts';
import type {ContinuityCommand,Progress,Priorities} from './continuity.ts';
export type Role='owner'|'manager'|'worker';
export type Lifecycle='draft'|'active'|'paused'|'ended'|'archived';
export type WorkState='planned'|'ready'|'assigned'|'active'|'blocked'|'submitted'|'review'|'accepted'|'cancelled';
export type Actor={name:string;role:Role};
export type Command=
 |ContinuityCommand
 |{kind:'define';purpose:string;scope:string;success:string;owner:string;constraints:string}
 |{kind:'goal';id?:string;title:string;expected:string;conditions:string[];dependsOn:string[]}
 |{kind:'focus';ids:string[]}
 |{kind:'work';title:string;goalId:string;requirements:string;expected:string;completion:string;issue?:number;dependsOn:string[]}
 |{kind:'reviseWork';id:string;requirements:string;expected:string;completion:string;dependsOn:string[];note:string}
 |{kind:'assign';id:string;responsible:string;boundary:string;start?:boolean}
 |{kind:'transition';id:string;action:'prepare'|'start'|'block'|'resume'|'submit'|'review'|'accept'|'reviewAccept'|'return'|'cancel'|'reopen';note:string;reference?:string;version?:string}
 |{kind:'evaluate';goalId:string;condition:number;workId:string;result:'met'|'partial'|'not_met';note:string}
 |{kind:'acceptGoal';id:string;note:string}
 |{kind:'decision';title:string;note:string}
 |{kind:'resolve';id:string;approved:boolean;note:string}
 |{kind:'lifecycle';target:Lifecycle;note:string;outcome?:'completed'|'terminated'};
export type Entry={id:string;at:string;actor:Actor;command:Command};
export type Journal={schema:'project-ai-sys/management/1';projectId:string;name:string;source?:{repo:string;ref:string};entries:Entry[]};
type Evaluation={condition:number;workId:string;acceptance:string;result:'met'|'partial'|'not_met';note:string};
export type Goal={id:string;title:string;expected:string;conditions:string[];dependsOn:string[];evaluations:Evaluation[];acceptance?:{id:string;prerequisites:Record<string,string>}};
export type Correction={id:string;at:string;actor:string;action:'return'|'reopen';note:string;submissionId?:string;version?:string;reference?:string};
export type Work={correction?:Correction;progress?:Progress;id:string;title:string;goalId:string;requirements:string;expected:string;completion:string;issue?:number;dependsOn:string[];responsible:string;boundary:string;state:WorkState;note:string;submission?:{id:string;reference:string;version:string;note:string};acceptance?:string;prerequisites?:Record<string,string>};
export type Decision={id:string;title:string;note:string;state:'pending'|'approved'|'rejected';resolution?:string;resolutionEvent?:{id:string;order:number}};
export type State={planning?:true;priorities?:Priorities;definition?:Extract<Command,{kind:'define'}>;lifecycle:Lifecycle;outcome?:'completed'|'terminated';goals:Goal[];focus:string[];works:Work[];decisions:Decision[]};
function check(ok:unknown,msg:string):asserts ok{if(!ok)throw Error(msg);}
function obj(x:unknown):Record<string,unknown>{check(x&&typeof x==='object'&&!Array.isArray(x),'管理记录格式错误');return x as Record<string,unknown>;}
function str(x:unknown,empty=false):string{check(typeof x==='string'&&x.length<=20000&&(empty||x.trim()),'必要信息缺失或过长');return x;}
function id(x:unknown):string{const s=str(x);check(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,119}$/.test(s),'记录身份无效');return s;}
function arr<T>(x:unknown,f:(v:unknown)=>T):T[]{check(Array.isArray(x)&&x.length<=1000,'列表无效');return x.map(f);}
function ids(x:unknown):string[]{const a=arr(x,id);check(new Set(a).size===a.length,'重复引用');return a;}
function one<T extends string>(x:unknown,values:readonly T[]):T{check(typeof x==='string'&&values.includes(x as T),'操作或状态无效');return x as T;}
/** A replayed graph can contain shared prerequisite paths. Avoid exponential re-walks; no cache survives a call. */
function validity(s:State){
 const works=new Map(s.works.map(w=>[w.id,w])),goals=new Map(s.goals.map(g=>[g.id,g]));
 const wm=new Map<Work,boolean>(),gm=new Map<Goal,boolean>();
 function work(w:Work):boolean{
  if(wm.has(w))return wm.get(w)!;
  wm.set(w,false);
  const ok=w.state==='accepted'&&!!w.acceptance&&w.dependsOn.every(d=>{const p=works.get(d);return !!p&&work(p)&&p.acceptance===w.prerequisites?.[d];});
  wm.set(w,ok);return ok;
 }
 function condition(g:Goal,i:number):boolean{const e=g.evaluations.find(x=>x.condition===i),w=e?works.get(e.workId):undefined;return e?.result==='met'&&!!w&&work(w)&&w.acceptance===e.acceptance;}
 function goal(g:Goal):boolean{
  if(gm.has(g))return gm.get(g)!;
  gm.set(g,false);
  const ok=!!g.acceptance&&g.conditions.every((_,i)=>condition(g,i))&&g.dependsOn.every(d=>{const p=goals.get(d);return !!p&&goal(p)&&p.acceptance?.id===g.acceptance?.prerequisites[d];});
  gm.set(g,ok);return ok;
 }
 return {work,goal,condition};
}
export function goalValid(s:State,g:Goal):boolean{return validity(s).goal(g);}
export function workValid(s:State,w:Work):boolean{return validity(s).work(w);}
/** Derived presentation only. A former acceptance is not a current valid acceptance. */
export function workStatus(s:State|undefined,w:Work):string{
 if(w.state==='accepted'&&(!s||!workValid(s,w)))return '接受需复核';
 return ({planned:'待准备',ready:'待分配',assigned:'待开展',active:'进行中',blocked:'等待',submitted:'已提交',review:'检查中',accepted:'已接受',cancelled:'取消'} as const)[w.state];
}
export function acceptanceIssues(s:State,w:Work):{id:string;title:string;reason:string}[]{
 if(w.state!=='accepted')return [];
 const result:{id:string;title:string;reason:string}[]=[];
 if(!w.acceptance)result.push({id:w.id,title:w.title,reason:'缺少原接受记录'});
 for(const id of w.dependsOn){
  const p=s.works.find(x=>x.id===id);
  if(!p)result.push({id,title:id,reason:'前置工作未找到'});
  else if(!workValid(s,p))result.push({id,title:p.title,reason:'前置工作尚未有效接受'});
  else if(p.acceptance!==w.prerequisites?.[id])result.push({id,title:p.title,reason:'前置接受版本已变化'});
 }
 return result;
}
export function conditionMet(s:State,g:Goal,i:number):boolean{return validity(s).condition(g,i);}
function acyclic<T extends {id:string;dependsOn:string[]}>(rows:T[]){const done=new Set<string>(),stack=new Set<string>();function visit(k:string){if(done.has(k))return;const r=rows.find(x=>x.id===k);check(r&&!stack.has(k),'依赖循环或不存在');stack.add(k);r.dependsOn.forEach(visit);stack.delete(k);done.add(k);}rows.forEach(r=>visit(r.id));}
export function replay(j:Journal):State{
 const s:State={lifecycle:'draft',goals:[],focus:[],works:[],decisions:[]},seen=new Set<string>();
 for(const e of j.entries){
  id(e.id);check(!seen.has(e.id),'操作身份重复');seen.add(e.id);check(Number.isFinite(Date.parse(e.at)),'操作时间无效');
  const role=one(e.actor.role,['owner','manager','worker'] as const);str(e.actor.name);const c=e.command;
  check(c&&typeof c==='object','管理命令无效');
  const owner=()=>check(role==='owner','此操作需负责人决定');
  const manager=()=>check(role!=='worker','此操作需管理权限');
  const goal=(k:string)=>{const g=s.goals.find(x=>x.id===k);check(g,'目标不存在');return g;};
  const work=(k:string)=>{const w=s.works.find(x=>x.id===k);check(w,'工作不存在');return w;};
  const invalidate=(g:Goal)=>{g.acceptance=undefined;};
  check(s.definition||c.kind==='define','先定义项目');
  check(!['ended','archived'].includes(s.lifecycle)||c.kind==='lifecycle','项目已结束，请先恢复');
  switch(c.kind){
   case 'enablePlanning':case 'checkpoint':case 'priorities':applyContinuity(s,e,c,!!j.source);break;
   case 'define':if(s.definition)owner();else manager();str(c.purpose);str(c.scope);str(c.success);str(c.owner);str(c.constraints,true);if(s.definition){s.priorities=undefined;for(const w of s.works)w.progress=undefined;for(const g of s.goals){g.evaluations=[];invalidate(g);}if(s.lifecycle==='active')s.lifecycle='paused';}s.definition={...c};break;
   case 'goal':{manager();const old=c.id?goal(c.id):undefined;if(old)owner();str(c.title);str(c.expected);const conditions=arr(c.conditions,x=>str(x));check(conditions.length&&new Set(conditions).size===conditions.length,'需要明确且不重复的接受条件');const g:Goal={id:old?.id||e.id,title:c.title,expected:c.expected,conditions,dependsOn:ids(c.dependsOn),evaluations:[]};if(old)s.goals=s.goals.map(x=>x.id===old.id?g:x);else {s.goals.push(g);if(!s.focus.length)s.focus=[g.id];}acyclic(s.goals);break;}
   case 'focus':manager();s.focus=ids(c.ids);s.focus.forEach(goal);break;
   case 'work':manager();goal(c.goalId);str(c.title);str(c.requirements);str(c.expected);str(c.completion);if(c.issue!==undefined)check(Number.isSafeInteger(c.issue)&&c.issue>0&&!s.works.some(w=>w.issue===c.issue),'Issue 编号无效或已关联');s.works.push({id:e.id,title:c.title,goalId:c.goalId,requirements:c.requirements,expected:c.expected,completion:c.completion,issue:c.issue,dependsOn:ids(c.dependsOn),responsible:'',boundary:'',state:'planned',note:''});acyclic(s.works);break;
   case 'reviseWork':{manager();const w=work(c.id);check(['planned','ready','assigned','active','blocked'].includes(w.state),'先退回或重开已提交工作');w.requirements=str(c.requirements);w.expected=str(c.expected);w.completion=str(c.completion);w.dependsOn=ids(c.dependsOn);acyclic(s.works);w.note=str(c.note);w.progress=undefined;w.correction=undefined;w.responsible='';w.boundary='';w.state='planned';w.submission=undefined;w.acceptance=undefined;w.prerequisites=undefined;break;}
   case 'assign':{manager();const w=work(c.id);check(['planned','ready','assigned'].includes(w.state),'先准备工作或明确返工');check(w.dependsOn.every(d=>workValid(s,work(d))),'前置工作尚未接受');w.progress=undefined;w.responsible=str(c.responsible);w.boundary=str(c.boundary);check(c.start===undefined||typeof c.start==='boolean','开展选项无效');if(c.start){check(s.lifecycle==='active','项目未正式开展');w.state='active';}else w.state='assigned';break;}
   case 'transition':{const w=work(c.id);str(c.note);const allowed=(...states:WorkState[])=>check(states.includes(w.state),'当前工作状态不允许此操作');const assigned=()=>{check(role!=='worker'||w.responsible===e.actor.name,'专项未被分配此工作');check(w.responsible&&w.boundary,'缺少实际分配及授权');};switch(c.action){
    case 'prepare':manager();allowed('planned');check(w.dependsOn.every(d=>workValid(s,work(d))),'前置工作尚未接受');w.state='ready';break;
    case 'start':assigned();allowed('assigned');check(s.lifecycle==='active','项目未正式开展');check(w.dependsOn.every(d=>workValid(s,work(d))),'前置工作尚未接受');w.state='active';break;
    case 'block':assigned();allowed('assigned','active');w.state='blocked';break;
    case 'resume':assigned();allowed('blocked');check(s.lifecycle==='active'&&w.dependsOn.every(d=>workValid(s,work(d))),'项目暂停或依赖未满足');w.state='active';break;
    case 'submit':assigned();allowed('active');const reference=str(c.reference),version=str(c.version);if(j.source)check(/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/(?:commit\/[a-f0-9]{40}|blob\/[a-f0-9]{40}\/.+)$/.test(reference),'共享成果须引用确切 Git 提交或文件版本');w.submission={id:e.id,reference,version,note:c.note};w.correction=undefined;w.acceptance=undefined;w.state='submitted';break;
    case 'review':manager();allowed('submitted');w.state='review';break;
    case 'reviewAccept':case 'accept':manager();if(c.action==='reviewAccept')allowed('submitted');else allowed('review');check(w.submission&&w.dependsOn.every(d=>workValid(s,work(d))),'缺少成果或前置工作失效');w.acceptance=e.id;w.prerequisites=Object.fromEntries(w.dependsOn.map(d=>[d,work(d).acceptance!]));w.state='accepted';break;
    case 'return':manager();allowed('submitted','review');w.correction={id:e.id,at:e.at,actor:e.actor.name,action:'return',note:c.note,submissionId:w.submission?.id,version:w.submission?.version,reference:w.submission?.reference};w.progress=undefined;w.acceptance=undefined;w.state='assigned';break;
    case 'cancel':manager();allowed('planned','ready','assigned','active','blocked','submitted','review');w.acceptance=undefined;w.state='cancelled';break;
    case 'reopen':manager();allowed('accepted','cancelled');w.correction={id:e.id,at:e.at,actor:e.actor.name,action:'reopen',note:c.note,submissionId:w.submission?.id,version:w.submission?.version,reference:w.submission?.reference};w.progress=undefined;w.acceptance=undefined;w.state=w.responsible?'assigned':'planned';break;
    default:throw Error('未知工作操作');
   }w.note=c.note;break;}
   case 'evaluate':{manager();const g=goal(c.goalId),w=work(c.workId);check(Number.isInteger(c.condition)&&c.condition>=0&&c.condition<g.conditions.length,'接受条件不存在');check(w.goalId===g.id&&workValid(s,w)&&w.acceptance,'请选择该目标已接受的实际工作成果');g.evaluations=g.evaluations.filter(x=>x.condition!==c.condition);g.evaluations.push({condition:c.condition,workId:w.id,acceptance:w.acceptance,result:one(c.result,['met','partial','not_met'] as const),note:str(c.note)});invalidate(g);break;}
   case 'acceptGoal':{owner();check(s.lifecycle==='active','项目未开展');const g=goal(c.id);str(c.note);check(g.conditions.every((_,i)=>conditionMet(s,g,i))&&g.dependsOn.every(d=>goalValid(s,goal(d))),'目标条件或前置目标尚未满足');g.acceptance={id:e.id,prerequisites:Object.fromEntries(g.dependsOn.map(d=>[d,goal(d).acceptance!.id]))};break;}
   case 'decision':str(c.title);str(c.note);s.decisions.push({id:e.id,title:c.title,note:c.note,state:'pending'});break;
   case 'resolve':{owner();const d=s.decisions.find(x=>x.id===c.id);check(d?.state==='pending'&&typeof c.approved==='boolean','决定不存在或已处理');d.state=c.approved?'approved':'rejected';d.resolution=str(c.note);d.resolutionEvent={id:e.id,order:seen.size};break;}
   case 'lifecycle':{owner();str(c.note);const routes:Record<Lifecycle,Lifecycle[]>={draft:['active','ended'],active:['paused','ended'],paused:['active','ended'],ended:['archived','active'],archived:['ended']};check(routes[s.lifecycle].includes(c.target),'项目状态转换无效');if(c.target==='active'){check(s.goals.length&&s.focus.length,'先建立目标与当前关注');s.outcome=undefined;}if(c.target==='ended'&&s.lifecycle!=='archived'){s.outcome=one(c.outcome,['completed','terminated'] as const);if(s.outcome==='completed')check(s.goals.length&&s.goals.every(g=>goalValid(s,g)),'仍有目标未接受');}s.lifecycle=c.target;break;}
   default:throw Error('未知管理操作');
  }
 }
 return s;
}
export function parseJournal(raw:unknown):Journal{
 const r=obj(raw);check(r.schema==='project-ai-sys/management/1','管理合同版本不支持');
 const source=r.source===undefined?undefined:obj(r.source);if(source)check(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(str(source.repo))&&str(source.ref),'共享来源无效');
 check(Array.isArray(r.entries)&&r.entries.length<=journalLimits.entries,'管理记录超过上限或格式无效');
 const j:Journal={schema:'project-ai-sys/management/1',projectId:id(r.projectId),name:str(r.name),source:source?{repo:str(source.repo),ref:str(source.ref)}:undefined,entries:r.entries.map(v=>{const e=obj(v),a=obj(e.actor);return {id:id(e.id),at:str(e.at),actor:{name:str(a.name),role:one(a.role,['owner','manager','worker'] as const)},command:obj(e.command) as unknown as Command};})};
 replay(j);return j;
}
export function append(j:Journal,expected:number,e:Entry):Journal{
 check(j.entries.length===expected,'管理记录已变化，请刷新');
 return parseJournal({...j,entries:[...j.entries,e]});
}
export function sameHistory(old:Journal,next:Journal):boolean{
 return old.projectId===next.projectId&&old.name===next.name&&JSON.stringify(old.source)===JSON.stringify(next.source)&&old.entries.length<=next.entries.length&&old.entries.every((e,i)=>JSON.stringify(e)===JSON.stringify(next.entries[i]));
}
