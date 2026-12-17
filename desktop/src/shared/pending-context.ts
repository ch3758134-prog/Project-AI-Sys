import type {Workspace} from './workspace.ts';
import type {State} from './management.ts';
import {changeWorkLinks,parseWorkLinks} from './work-context.ts';
import type {WorkLink} from './work-context.ts';

export type PendingResolution={kind:'attach';workId:string;target:string}|{kind:'note';workId:string};
export function confirmedJournal<T>(view:{state:string;pending?:unknown;journal?:T}):T|undefined{
    return view.state==='available'&&!view.pending?view.journal:undefined;
}
export function requireConfirmedView(view:{state:string;pending?:unknown;journal?:unknown}):void{
    if(!confirmedJournal(view))throw Error('共享工作结果尚未核对，请先刷新或重试原操作');
}
/** Resolve local context, not shared work state. Never discard excerpts or overwrite an existing citation. */
export function settlePendingLinks(data:Workspace,state:State,repo:string,command:PendingResolution,engineIds:readonly string[]=[],repositories:readonly string[]=[]):{workLinks:WorkLink[];pendingWorkLinks:WorkLink[];note?:string;originalWork?:string}{
    if(!command||!['attach','note'].includes(command.kind)||typeof command.workId!=='string')throw Error('无效关联恢复操作');
    const pending=parseWorkLinks(data.pendingWorkLinks),group=pending.filter(l=>l.workId===command.workId);
    if(!group.length)throw Error('该关联已处理，请刷新');
    let workLinks=parseWorkLinks(data.workLinks);
    const original=state.works.find(w=>w.id===command.workId);
    const pendingWorkLinks=pending.filter(l=>l.workId!==command.workId);
    if(command.kind==='note')return {workLinks,pendingWorkLinks,note:'原工作事件：'+command.workId+'\n\n原始资料关系（本机保留）：\n\n```json\n'+JSON.stringify(group,null,2)+'\n```',originalWork:original?.id};
    if(original&&original.id!==command.target)throw Error('原正式工作已经存在，不能改关联到其他工作');
    const target=state.works.find(w=>w.id===command.target);
    if(!target||target.state==='cancelled')throw Error('请选择仍有效的正式工作');
    for(const l of group){
        const link={...l,workId:target.id},old=workLinks.find(x=>x.workId===target.id&&x.route===l.route);
        if(old&&JSON.stringify(old)!==JSON.stringify(link))throw Error('目标工作已有不同版本的引用，请保留为独立资料');
        workLinks=changeWorkLinks({...data,workLinks},state,repo,{kind:'attach',link},engineIds,repositories);
    }
    return {workLinks,pendingWorkLinks};
}
