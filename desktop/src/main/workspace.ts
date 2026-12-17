import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { emptyWorkspace, validateItem, newItem, kinds, statuses, publicationMatches } from '../shared/workspace.ts';
import type { Workspace, ItemInput, Item } from '../shared/workspace.ts';
import {RecordHistory,recordSnapshot,isRecordRevision} from './record-history.ts';
import type {RecordRevision} from './record-history.ts';
import {parseResearchReferences,notesReferencing} from '../shared/research-references.ts';
import { parseWorkLinks,changeWorkLinks,stageWorkLinks,recoverWorkLinks } from '../shared/work-context.ts';
import type { LinkCommand,WorkLink } from '../shared/work-context.ts';
import {settlePendingLinks,confirmedJournal} from '../shared/pending-context.ts';
import type {PendingResolution} from '../shared/pending-context.ts';
import {replay} from '../shared/management.ts';
import type { State,Journal } from '../shared/management.ts';
import { applyLocalPlan } from '../shared/local-plan.ts';
import type { PlanCommand } from '../shared/local-plan.ts';
import { validateLocalWork } from '../shared/local-work.ts';
import { parsePlan } from '../shared/project-plan.ts';
import { observePlan } from '../shared/plan-observation.ts';
import { parseStructure, mergeStructure } from '../shared/project-structure.ts';
import { observeIssue, newerObservation } from '../shared/project-assets.ts';
import { parseProjectView } from '../shared/project-view.ts';
import type { ViewScope, StoredProjectView } from '../shared/project-view.ts';
import type { RemoteSnapshot } from '../shared/types.ts';

/** 独立数据文件，不迁移或覆盖原 projects.json、源码及远端缓存。 */
export class Workspaces {
    private readonly directory: string;
    private readonly records:RecordHistory;
    constructor(directory: string) { this.directory = directory; this.records=new RecordHistory(path.join(directory,'record-revisions')); }
    private filename(id: string) {
        if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,120}$/.test(id)) throw new Error('无效项目 ID');
        return path.join(this.directory, id + '.workspace.json');
    }
    async load(id: string): Promise<Workspace> {
        try {
            const value = JSON.parse(await fs.readFile(this.filename(id), 'utf8')) as Workspace;
            if (value.schema !== 1 || value.projectId !== id || typeof value.description !== 'string' || typeof value.archived !== 'boolean' || !Array.isArray(value.items) || value.items.some(x => !x || typeof x.id !== 'string' || !kinds.includes(x.kind) || typeof x.title !== 'string' || typeof x.body !== 'string' || !statuses[x.kind].includes(x.status) || !Array.isArray(x.links)))
                throw new Error('项目工作空间数据无效，保留原文件');
            for(const item of value.items)if(item.references!==undefined)item.references=parseResearchReferences(item.references);
            if(value.workLinks!==undefined)value.workLinks=parseWorkLinks(value.workLinks);
            if(value.pendingWorkLinks!==undefined)value.pendingWorkLinks=parseWorkLinks(value.pendingWorkLinks);
            if(value.localPlan){
                const p=value.localPlan;
                p.value=parsePlan(p.value);
                if(p.value.source||p.value.projectId!==id||!Number.isSafeInteger(p.revision)||p.revision<1||!Array.isArray(p.events)||p.events.length!==p.revision||!['draft','active','paused','ended','archived'].includes(p.lifecycle)||value.archived!==(p.lifecycle==='archived'))throw Error('本地计划数据无效，保留原文件');
            }
            if(value.plan){
                const p=value.plan;
                if(!['available','absent','failed'].includes(p.state)||!p.observedAt||!Number.isFinite(Date.parse(p.observedAt))||p.value&&!/^[a-f0-9]{40}$/.test(p.sha||'')||p.state==='available'&&!p.value)throw Error('项目计划缓存格式无效，保留原文件');
                if(p.value)p.value=parsePlan(p.value);
            }
            if(value.structure){const v=value.structure;if(!/^[a-f0-9]{40}$/.test(v.sha)||!Number.isFinite(Date.parse(v.observedAt)))throw Error('项目结构版本无效');v.value=parseStructure(v.value,v.value.repo,v.value.managementRef);}
            if (value.projectView) {
                const stored = value.projectView;
                if (!['archive','remote','local'].includes(stored.origin)) throw new Error('项目认识来源无效，保留原文件');
                const v = stored.value;
                stored.value = parseProjectView(v, { name: v.project, repo: v.repo, managementRef: v.managementRef });
                if (stored.value.sources.some(x => x.itemId && !value.items.some(i => i.id === x.itemId))) throw new Error('项目认识的本地引用已失效，保留原文件');
            }
            return value;
        } catch (e) {
            if ((e as NodeJS.ErrnoException).code === 'ENOENT') return emptyWorkspace(id);
            throw e;
        }
    }
    private async save(w: Workspace): Promise<Workspace> {
        await fs.mkdir(this.directory, { recursive: true });
        const file = this.filename(w.projectId), temp = file + '.' + randomUUID() + '.tmp';
        const json = JSON.stringify(w, null, 2) + '\n';
        try {
            await fs.writeFile(temp, json, { flag: 'wx' });
            await fs.rename(temp, file);
        } finally { await fs.rm(temp, { force: true }); }
        // Item records have the same optional fields in memory and after reload.
        return { ...w, items: (JSON.parse(json) as Workspace).items };
    }
    /** 数据目录内保存综合认识，旧记录不删除。自动导入不得覆盖较新的本地认识。 */
    async installView(id: string, scope: ViewScope, raw: unknown, origin: StoredProjectView['origin']): Promise<Workspace> {
        const value = parseProjectView(raw, scope), w = await this.load(id);
        if (value.sources.some(x => x.itemId && (origin !== 'local' || !w.items.some(i => i.id === x.itemId)))) throw new Error('本地资料引用不存在或来源不允许');
        if (origin === 'archive' && w.projectView) return w;
        if (origin === 'remote' && w.projectView && (w.projectView.origin === 'local' || Date.parse(w.projectView.value.asOf) > Date.parse(value.asOf))) return w;
        if (origin === 'local' && w.projectView && Date.parse(w.projectView.value.asOf) > Date.parse(value.asOf)) throw new Error('导入资料早于当前认识，保留当前版本');
        return this.save({ ...w, projectView: { value, origin } });
    }
    async manageLocalPlan(id:string,name:string,revision:number,command:PlanCommand):Promise<Workspace>{
        const w=await this.load(id);
        if(w.plan)throw Error('共享计划不能通过本地操作修改');
        if(w.archived&&!w.localPlan)throw Error('请先恢复旧项目');
        w.localPlan=applyLocalPlan(w.localPlan,revision,command,{projectId:id,name,items:w.items,eventId:randomUUID(),at:new Date().toISOString()});
        w.archived=w.localPlan.lifecycle==='archived';
        return this.save(w);
    }
    private assertWritable(w:Workspace){if(w.localPlan&&['ended','archived'].includes(w.localPlan.lifecycle))throw Error('项目已结束，请先恢复项目');}
    async update(id: string, description: string, archived: boolean): Promise<Workspace> {
        if (typeof description !== 'string' || description.length > 100000 || typeof archived !== 'boolean') throw new Error('项目设置无效');
        const w=await this.load(id);
        if(w.localPlan&&w.archived!==archived)throw Error('请在目标与计划中管理项目生命周期');
        return this.save({ ...w, description, archived });
    }
    async put(id: string, input: ItemInput): Promise<Workspace> {
        const w = await this.load(id);
        this.assertWritable(w);
        validateItem(input, w);
        const old = input.id ? w.items.find(x => x.id === input.id) : undefined;
        if (input.id && (!old || old.kind !== input.kind)) throw new Error('事项不存在或类型已变更');
        if (input.status === '远端记录') throw new Error('远端记录状态由来源导入');
        if (old?.sourceKey) throw new Error('远端原文不可直接覆盖，请建立本地工作或笔记');
        validateLocalWork(input,old);
        const item: Item = { id: old?.id ?? randomUUID(), kind: input.kind, title: input.title.trim(), body: input.body,
            status: input.status, areaId: input.areaId, milestoneId: input.milestoneId, links: [...new Set(input.links)],
            version: input.version, next: input.next, updated: new Date(Math.max(Date.now(),old&&Number.isFinite(Date.parse(old.updated))?Date.parse(old.updated)+1:0)).toISOString(),
            topicId: input.areaId?undefined:input.topicId, suggestionId: input.suggestionId, assignee: input.assignee, priority: input.priority,
            due: input.due, criteria: input.criteria, review: old?.status==='已完成'&&input.status==='进行中'?undefined:input.review, history: old?.history || [],
            references: input.references===undefined?old?.references:parseResearchReferences(input.references),
            publicationRequested: old?.publicationRequested || input.publicationRequested, sharedIssue: old?.sharedIssue };
        if (!old || old.status !== item.status || old.review !== item.review || old.next !== item.next || old.assignee !== item.assignee || old.priority !== item.priority || old.due !== item.due) {
            item.history = [...(old?.history || []), {at:item.updated, status:item.status, note: [
                old && old.status !== item.status ? old.status + ' → ' + item.status : !old ? '新建' : '更新',
                old?.assignee !== item.assignee && item.assignee ? '责任：'+item.assignee : '',
                old?.priority !== item.priority && item.priority ? '优先级：'+item.priority : '',
                old?.due !== item.due && item.due ? '期限：'+item.due : '',
                old?.status==='已完成'&&item.status==='进行中'&&old.review?'原检查结论：'+old.review:old?.review !== item.review ? item.review : '', old?.next !== item.next ? item.next : ''
            ].filter(Boolean).join('；')}];
        }
        if (old?.attachment) item.attachment = old.attachment;
        if (old) w.items = w.items.map(x => x.id === old.id ? item : x); else w.items.push(item);
        for (const delivery of w.items.filter(x => x.kind === 'delivery' && x.status === '已确认'))
            validateItem(delivery, w);
        if(old&&!old.attachment&&isRecordRevision(old.updated))await this.records.capture(id,old);
        return this.save(w);
    }
    async readRecordRevision(id:string,itemId:string,revision:string):Promise<RecordRevision>{
        const w=await this.load(id),item=w.items.find(x=>x.id===itemId);
        if(!item||item.attachment)throw Error('原始记录未登记或为外部附件');
        if(!isRecordRevision(revision))throw Error('需要确切记录版本，产品版本不能代替正文版本');
        if(item.updated===revision)return recordSnapshot(item);
        return this.records.read(id,itemId,revision);
    }
    async pinRecordEvidence(id:string,itemId:string,revision:string):Promise<void>{
        const w=await this.load(id),item=w.items.find(x=>x.id===itemId);
        if(!item||item.attachment||!['knowledge','validation','decision','delivery'].includes(item.kind)||!isRecordRevision(revision))throw Error('请选择本项目的可版本化成果记录');
        if(item.updated===revision)await this.records.capture(id,item);
        else await this.records.read(id,itemId,revision);
    }
    private async captureLinkedRecord(w:Workspace,link:Omit<WorkLink,'workId'>){
        if(!link.route.startsWith('item:')||!isRecordRevision(link.revision))return;
        const item=w.items.find(i=>i.id===link.route.slice(5));
        if(!item||item.attachment)return;
        if(item.updated===link.revision)await this.records.capture(w.projectId,item);
        else await this.records.read(w.projectId,item.id,link.revision);
    }
    async stageFormalLinks(id:string,workId:string,links:Omit<WorkLink,'workId'>[],repo:string,engineIds:readonly string[],repositories:readonly string[]=[]):Promise<void>{
        const w=await this.load(id);
        w.pendingWorkLinks=stageWorkLinks(w,workId,links,repo,engineIds,repositories);
        for(const link of links)await this.captureLinkedRecord(w,link);
        await this.save(w);
    }
    async recoverFormalLinks(id:string,view:{state:string;pending?:unknown;journal?:Journal},repo:string,engineIds:readonly string[],repositories:readonly string[]=[]):Promise<Workspace>{
        const w=await this.load(id),journal=confirmedJournal(view);
        if(!journal)return w;
        const next=recoverWorkLinks(w,replay(journal),repo,engineIds,repositories);
        if(!next.changed)return w;
        w.workLinks=next.workLinks;w.pendingWorkLinks=next.pendingWorkLinks;
        return this.save(w);
    }
    async resolvePendingLinks(id:string,state:State,repo:string,command:PendingResolution,engineIds:readonly string[],repositories:readonly string[]=[]):Promise<Workspace>{
        const w=await this.load(id),next=settlePendingLinks(w,state,repo,command,engineIds,repositories);
        w.workLinks=next.workLinks;w.pendingWorkLinks=next.pendingWorkLinks;
        if(next.note){
            const input={...newItem('knowledge'),title:'工作资料恢复记录',body:next.note,status:'已记录'};
            validateItem(input,w);
            const item:Item={...input,id:randomUUID(),updated:new Date().toISOString()};
            w.items.push(item);
            if(next.originalWork)w.workLinks=changeWorkLinks(w,state,repo,{kind:'attach',link:{workId:next.originalWork,route:'item:'+item.id,revision:item.updated}},engineIds);
        }
        return this.save(w);
    }
    async linkFormalWork(id:string,state:State,repo:string,command:LinkCommand,engineIds:readonly string[]=[],repositories:readonly string[]=[]):Promise<Workspace>{
        const w=await this.load(id);
        w.workLinks=changeWorkLinks(w,state,repo,command,engineIds,repositories);
        if(command.kind==='attach')await this.captureLinkedRecord(w,command.link);
        return this.save(w);
    }
    async associateWork(id:string,itemId:string,areaId:string,topicId:string):Promise<Workspace> {
        const w=await this.load(id), i=w.items.find(x=>x.id===itemId);
        if(!i||i.kind!=='work'||!i.sourceKey)throw new Error('请选择远端工作');
        if(areaId&&topicId)throw new Error('请选择一个主要归属');
        validateItem({...i,areaId,topicId},w);
        i.areaId=areaId;i.topicId=topicId;
        return this.save(w);
    }
    async historicalReference(id:string,route:string,prefix=false):Promise<boolean>{const w=await this.load(id);return this.records.referencesTo(id,w.items.filter(i=>i.kind==='knowledge'&&!i.attachment).map(i=>i.id),route,prefix);}
    async remove(id: string, itemId: string): Promise<Workspace> {
        const w = await this.load(id), item = w.items.find(x => x.id === itemId);
        this.assertWritable(w);
        if(w.localPlan?.value.goals.some(g=>g.workRefs.includes('local:'+itemId)))throw Error('工作仍被目标关联，请先解除关联');
        if (!item || item.sourceKey) throw new Error('仅可删除本地创建的事项');
        if([...(w.workLinks||[]),...(w.pendingWorkLinks||[])].some(l=>l.route==='item:'+itemId||l.route==='area:'+itemId))throw Error('该对象仍关联正式工作，请先解除关联');
        if(notesReferencing(w.items,'item:'+itemId).some(n=>n.id!==itemId)||await this.records.referencesTo(id,w.items.filter(i=>i.id!==itemId&&i.kind==='knowledge'&&!i.attachment).map(i=>i.id),'item:'+itemId))throw Error('该原件仍被研究笔记或其历史版本引用');
        if (w.projectView?.value.sources.some(s => s.itemId === itemId)) throw new Error('该资料仍被项目认识引用');
        if (w.items.some(x => x.id !== itemId && (x.areaId === itemId || x.milestoneId === itemId || x.links.includes(itemId))))
            throw new Error('该事项仍被其他记录引用，请先解除关联');
        w.items = w.items.filter(x => x.id !== itemId);
        return this.save(w);
    }
    async importAttachment(id: string, title: string, body: string, attachment: string): Promise<Workspace> {
        return this.importAttachments(id,[{title,body,attachment}]);
    }
    async importAttachments(id:string,files:{title:string;body:string;attachment:string}[],areaId='',topicId=''):Promise<Workspace>{
        const w=await this.load(id);
        this.assertWritable(w);
        if(!Array.isArray(files)||files.length>100)throw Error('资料数量无效');
        const known=(file:string)=>process.platform==='win32'?file.toLowerCase():file;
        let added=false;
        for(const file of files){
            if(w.items.some(i=>i.attachment&&known(i.attachment)===known(file.attachment)&&(i.areaId||'')===areaId&&(i.topicId||'')===topicId))continue;
            const input={...newItem('knowledge'),title:file.title,body:file.body,status:'已记录',areaId,topicId};
            validateItem(input,w);
            w.items.push({...input,id:randomUUID(),updated:new Date().toISOString(),attachment:file.attachment});
            added=true;
        }
        return added?this.save(w):w;
    }
    /** 只导入实际来源内容。开放 Issue 是原始事项，不推断完成状态。 */
    async importSnapshot(id: string, repo: string, s: RemoteSnapshot, indexPath = 'docs/INDEX.md', managementRef?:string): Promise<Workspace> {
        if(s.indexPath!==undefined&&s.indexPath!==indexPath)throw Error('资料快照对应旧项目入口，保留原资料，不能作为当前入口导入');
        const w = await this.load(id);
        if(!Number.isFinite(Date.parse(s.at))||!(/^[a-f0-9]{40}$/.test(s.managementSha)))throw new Error('远端观测时间或版本无效');
        if(s.projectView&&managementRef){
            const value=parseProjectView(s.projectView,{name:'',repo,managementRef});
            if(value.sources.some(x=>x.itemId))throw Error('远程认识不得引用本机资料 ID');
            const old=w.projectView;
            if(!old||old.origin!=='local'&&Date.parse(old.value.asOf)<=Date.parse(value.asOf))w.projectView={value,origin:'remote'};
        }
        if(s.plan&&managementRef)w.plan=observePlan(w.plan,s.plan,repo,managementRef,s.managementSha,s.at);
        if(s.structure){try{w.structure=mergeStructure(w.structure,{value:parseStructure(s.structure,repo,managementRef||s.structure.managementRef),sha:s.managementSha,observedAt:s.at});w.structureIssue=undefined;}catch(e){w.structureIssue=String(e);}}
        const upsert = async (key: string, input: ItemInput, url: string, remoteState?: 'open'|'closed') => {
            const old = w.items.find(x => x.sourceKey === key);
            if(old&&!newerObservation(old.observedAt||old.updated,s.at))return;
            const observedAt=new Date(s.at).toISOString();
            // A repeated observation is not a new text revision. Preserve exact evidence when the source changes.
            const unchanged=old&&old.title===input.title&&old.body===input.body&&old.version===input.version&&old.source===url&&old.status===input.status&&old.assignee===input.assignee&&old.remoteState===remoteState;
            if(unchanged){old.observedAt=observedAt;return;}
            const updated=new Date(Math.max(Date.parse(observedAt),old&&Number.isFinite(Date.parse(old.updated))?Date.parse(old.updated)+1:0)).toISOString();
            if(old&&!old.attachment&&isRecordRevision(old.updated))await this.records.capture(id,old);
            const row: Item = { ...input, id: old?.id ?? randomUUID(), updated, observedAt, source: url, sourceKey: key, remoteState, areaId:old?.areaId||input.areaId, milestoneId:old?.milestoneId||input.milestoneId, links:old?.links||input.links, topicId: old?.topicId, history: old?.history };
            if (old) w.items = w.items.map(x => x.id === old.id ? row : x); else w.items.push(row);
        };
        const matchIndex=new Map<string,number[]>();
        for(const i of w.items)if(i.kind==='work'&&!i.sourceKey&&!i.sharedIssue&&i.publicationRequested)matchIndex.set(i.id,publicationMatches(i,s.issues));
        for (const issue of s.issues) {
            const url='https://github.com/'+repo+'/issues/'+issue.number;
            const candidates=w.items.filter(i=>!i.sourceKey&&i.kind==='work'&&(i.sharedIssue?.number===issue.number&&i.sharedIssue.url===url||!i.sharedIssue&&matchIndex.get(i.id)?.length===1&&matchIndex.get(i.id)?.[0]===issue.number));
            const existing=w.items.find(i=>i.sourceKey===repo+':issue:'+issue.number);
            if(candidates.length===1&&!existing){
                const i=candidates[0],previous=i.sharedIssue;
                if(previous&&!newerObservation(previous.observedAt,s.at))continue;
                i.sharedIssue={number:issue.number,url,title:issue.title,body:issue.body,state:issue.state==='closed'?'closed':'open',observedAt:s.at};
                if(!previous||previous.state!==i.sharedIssue.state)i.history=[...(i.history||[]),{at:s.at,status:i.status,note:previous?'远端 Issue '+i.sharedIssue.state:'已关联远端 Issue #'+issue.number}];
                continue;
            }
            const observation=observeIssue(issue);
            await upsert(repo + ':issue:' + issue.number, { ...newItem('work'), title: issue.title, body: issue.body, status: '远端记录', assignee:observation.responsibility }, 'https://github.com/' + repo + '/issues/' + issue.number, issue.state === 'closed' ? 'closed' : 'open');
        }
        if (s.status) await upsert(repo + ':status', { ...newItem('knowledge'), status: '已记录', title: '项目状态原文', body: s.status, version: s.managementSha }, 'https://github.com/' + repo + '/blob/' + s.managementSha + '/' + (s.statusPath || 'docs/STATUS.md'));
        if (s.index) await upsert(repo + ':index', { ...newItem('knowledge'), status: '已记录', title: '项目知识索引', body: s.index, version: s.managementSha }, 'https://github.com/' + repo + '/blob/' + s.managementSha + '/' + indexPath);
        for (const engine of s.engines) if (engine.sha && engine.readme)
            await upsert(repo + ':readme:' + engine.branch, { ...newItem('knowledge'), status: '已记录', title: engine.name + ' · 工程说明', body: engine.readme, version: engine.sha }, 'https://github.com/' + repo + '/blob/' + engine.sha + '/README.md');
        for (const d of s.documents ?? []) {
            await upsert(repo + ':document:' + d.path, { ...newItem('knowledge'), status: '已记录', title: d.title, body: d.text, version: s.managementSha }, 'https://github.com/' + repo + '/blob/' + s.managementSha + '/' + d.path);
        }
        // 不从专业文档的标题或版本表猜测通用项目目标和阶段。
        for (const e of s.engines) if (e.sha) {
            await upsert(repo + ':area:' + e.branch, { ...newItem('area'), title: e.name, body: e.readme || e.entry, status: '已登记', version: e.sha }, 'https://github.com/' + repo + '/tree/' + e.sha);
        }
        return this.save(w);
    }
}
