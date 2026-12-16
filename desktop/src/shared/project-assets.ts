import type { Item, Workspace } from './workspace.ts';
import type { RemoteSnapshot } from './types.ts';
export type RemoteIssue = RemoteSnapshot['issues'][number];
export type WorkObservation = {kind:'control'|'work'; responsibility:string; reportedState:string; platformState:'open'|'closed'};
/** Existing framework assignment headers are explicit evidence, not a title-based domain guess. */
export function observeIssue(issue:RemoteIssue):WorkObservation {
    const first=issue.body.split(/\r?\n/).find(l=>l.trim())||'';
    const header= /^assignment-id\s+[^\s/]+\s*\/\s*worker\s+([^/]+?)\s*\/\s*status\s+([a-z_]+)(?:\s*\/|\s*$)/i.exec(first);
    return {kind:/^\[CONTROL\]\s/i.test(issue.title)&&!header?'control':'work',
        responsibility:header?.[1].trim()||issue.assignees?.join('、')||'',
        reportedState:header?.[2].toLowerCase()||'',
        platformState:issue.state==='closed'?'closed':'open'};
}
const states:Record<string,string>={planned:'计划',ready:'待开展',assigned:'已分配',active:'进行中',blocked:'等待',submitted:'已提交',review:'待审查',accepted:'报告已接受',cancelled:'报告已取消',awaiting_decision:'待决定'};
export function isControl(i:Item):boolean {return !!i.sourceKey&&i.kind==='work'&&observeIssue({number:0,title:i.title,body:i.body,state:i.remoteState||'open'}).kind==='control';}
export function workFinished(i:Item):boolean {return i.sourceKey?i.remoteState==='closed':i.status==='已完成'||i.status==='已取消';}
export function workLabel(i:Item):string {
    if(i.kind!=='work'||!i.sourceKey)return i.status;
    if(i.remoteState==='closed')return '远端已关闭';
    const o=observeIssue({number:0,title:i.title,body:i.body,state:i.remoteState||'open'});
    return Object.hasOwn(states,o.reportedState)?'报告'+states[o.reportedState].replace(/^报告/,''):'远端开放';
}
export function isActualWork(i:Item):boolean {return i.kind==='work'&&!isControl(i);}
export function issueCoverage(s?:RemoteSnapshot|null):'unknown'|'partial'|'complete' {
    if(!s)return 'unknown';
    if(s.issueCoverage)return s.issueCoverage;
    return s.errors?.some(e=>e.startsWith('Issue 索引'))?'partial':'unknown';
}
export function emptyWorkMessage(w:Workspace,s:RemoteSnapshot|null,repo:string,scoped:boolean):string {
    if(repo&&issueCoverage(s)!=='complete')return scoped?'已关联工作尚未完整核对':'共享工作尚未完整核对';
    if(scoped)return '此内容下没有符合筛选的已关联工作';
    if(!repo)return '尚未建立工作';
    if(w.items.some(isActualWork))return '没有符合当前筛选的工作';
    return '本次已核对的仓库没有工作记录';
}
/** The snapshot is an observation of remote assets; do not remove old records when a page is missing. */
export function newerObservation(existingAt:string|undefined,incomingAt:string):boolean {
    return !existingAt || Date.parse(incomingAt)>=Date.parse(existingAt);
}

/** Read actual ordinary work without inventing formal assignment, progress or acceptance. */
export function ordinaryWorkActivity(w:Workspace):Item[]{
 if(w.archived)return [];
 return w.items.filter(i=>isActualWork(i)&&!workFinished(i)).sort((a,b)=>{
  const rank=(i:Item)=>i.sourceKey?2:['进行中','待审查','待验证'].includes(i.status)?0:i.status==='等待'?1:2;
  return Number(b.priority==='重点')-Number(a.priority==='重点')||rank(a)-rank(b)||Date.parse(b.updated)-Date.parse(a.updated);
 });
}

/** Framework references are observations of actual entry text, not authorization.
 * Never choose a moving branch, pick one of conflicting pins, or silently upgrade. */
export function frameworkEntry(snapshot:RemoteSnapshot|null|undefined,index:string,failed=false):{kind:'unobserved'|'historical'|'unknown'|'conflict'|'pinned';refs:string[]}{
 if(!snapshot)return {kind:'unobserved',refs:[]};
 const text=index==='AGENTS.md'?snapshot.index:snapshot.documents?.find(d=>d.path==='AGENTS.md')?.text;
 const refs=[...new Set(Array.from((text||'').matchAll(/https:\/\/github\.com\/ch3758134-prog\/Project-AI-Sys\/(?:tree|blob|commit)\/([a-f0-9]{40})(?=[/\s)\]`"'<>#]|$)/gi),m=>m[1].toLowerCase()))];
 if(failed)return {kind:'historical',refs};
 return {kind:refs.length>1?'conflict':refs.length===1?'pinned':'unknown',refs};
}
export function frameworkEntryText(snapshot:RemoteSnapshot|null|undefined,index:string,failed=false):string{
 const entry=frameworkEntry(snapshot,index,failed),links=entry.refs.map(ref=>'https://github.com/ch3758134-prog/Project-AI-Sys/tree/'+ref);
 if(entry.kind==='pinned')return '项目入口原文中的框架固定引用（仍须回读该入口及授权）：'+links[0]+'。不得用最新 main 替代。';
 if(entry.kind==='conflict')return '项目入口出现多个框架版本引用，须核对哪个为现行、哪个为历史，不自动选择：'+links.join('；');
 if(entry.kind==='historical')return '最近资料同步失败，框架引用仅为历史观察，须回读当前项目入口。'+links.join('；');
 return '尚未从实际入口取得唯一框架固定引用；按项目声明核对，不自动加载或升级。';
}
