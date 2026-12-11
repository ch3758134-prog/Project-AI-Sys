import {append} from './management.ts';
import type {Command,Entry,Journal} from './management.ts';
export type LocalProjectSetup={definition:Extract<Command,{kind:'define'}>;goal:Extract<Command,{kind:'goal'}>};
export type LocalCompound='start'|'accept';
export type EntryFactory=(command:Command)=>Entry;
/** One local operation, existing journal events only. No automatic acceptance. */
export function startLocalJournal(project:{id:string;name:string;repo:string},setup:LocalProjectSetup,event:EntryFactory):Journal{
    if(project.repo)throw Error('共享项目不能使用本地快速建立');
    if(!setup||setup.definition?.kind!=='define'||setup.goal?.kind!=='goal'||setup.goal.id)throw Error('需要明确项目定义和首个目标');
    let j:Journal={schema:'project-ai-sys/management/1',projectId:project.id,name:project.name,entries:[]};
    for(const command of [setup.definition,setup.goal,{kind:'lifecycle',target:'active',note:'负责人明确建立并开展项目'} as const])j=append(j,j.entries.length,event(command));
    return j;
}
/** A local owner may explicitly combine creation+start or submission+acceptance. Both still replay the same policy. */
export function appendLocalCompound(j:Journal,expected:number,entry:Entry,mode:LocalCompound,event:EntryFactory):Journal{
    if(j.source||entry.actor.role!=='owner')throw Error('组合操作仅适用于本地负责人');
    const command=entry.command;
    let second:Command;
    if(mode==='start'&&command.kind==='work')second={kind:'assign',id:entry.id,responsible:'本人',boundary:command.requirements,start:true};
    else if(mode==='accept'&&command.kind==='transition'&&command.action==='submit')second={kind:'transition',id:command.id,action:'reviewAccept',note:command.note};
    else throw Error('组合操作类型无效');
    const first=append(j,expected,entry);
    return append(first,first.entries.length,event(second));
}
