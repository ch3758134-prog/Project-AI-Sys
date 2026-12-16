import {parseResearchReferences} from './research-references.ts';
import type {ResearchReference} from './research-references.ts';
import type { WorkLink } from './work-context.ts';
import type { LocalPlan } from './local-plan.ts';
import type { PlanCache } from './plan-observation.ts';
import type { StoredStructure } from './project-structure.ts';
import type { StoredProjectView } from './project-view.ts';
/** 项目业务模型独立于 Git、文件目录与远端任务格式。 */
export const kinds = ['milestone', 'area', 'work', 'knowledge', 'decision', 'validation', 'delivery'] as const;
export type Kind = typeof kinds[number];
export const labels: Record<Kind, string> = {
    milestone: '阶段目标', area: '项目内容', work: '工作', knowledge: '资料',
    decision: '决策', validation: '验证', delivery: '交付',
};
export const statuses: Record<Kind, readonly string[]> = {
    milestone: ['待开展', '进行中', '已完成', '计划'], area: ['进行中', '暂停', '已登记'],
    work: ['待开展', '进行中', '等待', '待审查', '待验证', '已完成', '已取消', '远端记录'],
    knowledge: ['草稿', '已记录'], decision: ['待决定', '已决定', '已替代'],
    validation: ['未执行', '通过', '失败', '跳过'], delivery: ['未确认', '已确认'],
};
export type ItemEvent = { at: string; status: string; note: string };
export type Item = {
    id: string; kind: Kind; title: string; body: string; status: string;
    areaId: string; milestoneId: string; links: string[];
    version: string; next: string; updated: string; observedAt?:string; source?: string; sourceKey?: string; attachment?: string;
    topicId?: string; suggestionId?: string; assignee?: string; priority?: '普通'|'重点'; due?: string;
    criteria?: string; review?: string; remoteState?: 'open'|'closed'; history?: ItemEvent[];
    references?: ResearchReference[];
    publicationRequested?: boolean; sharedIssue?: {number:number;url:string;title:string;body:string;state:'open'|'closed';observedAt:string};
};
export type Workspace = { schema: 1; projectId: string; description: string; archived: boolean; items: Item[]; workLinks?: WorkLink[]; pendingWorkLinks?: WorkLink[]; projectView?: StoredProjectView; structure?: StoredStructure; structureIssue?: string; plan?: PlanCache; localPlan?: LocalPlan; restoreIssue?: string };
export type ItemInput = Omit<Item, 'id' | 'updated' | 'observedAt' | 'source' | 'sourceKey' | 'attachment' | 'remoteState' | 'history' | 'sharedIssue'> & { id?: string };
export function emptyWorkspace(projectId: string): Workspace {
    return { schema: 1, projectId, description: '', archived: false, items: [] };
}
export function newItem(kind: Kind): ItemInput {
    return { kind, title: '', body: '', status: statuses[kind][0], areaId: '', milestoneId: '', links: [], version: '', next: '' };
}
export function validateItem(input: ItemInput, workspace: Workspace): void {
    if (!input || !kinds.includes(input.kind) || typeof input.title !== 'string' || !input.title.trim() || input.title.length > 200)
        throw new Error('事项名称或类型无效');
    if (!statuses[input.kind].includes(input.status)) throw new Error('无效状态');
    for (const [s, limit] of [[input.body, 1000000], [input.version, 300], [input.next, 2000]] as const)
        if (typeof s !== 'string' || s.length > limit) throw new Error('内容格式错误或超出限制');
    for (const [id, kind] of [[input.areaId, 'area'], [input.milestoneId, 'milestone']] as const)
        if (typeof id !== 'string' || (id && !workspace.items.some(x => x.id === id && x.kind === kind))) throw new Error('关联对象不存在');
    if (!Array.isArray(input.links) || input.links.length > 100 || input.links.some(id => typeof id !== 'string' || id === input.id || !workspace.items.some(x => x.id === id)))
        throw new Error('无效关联');
    if (input.topicId !== undefined && (typeof input.topicId !== 'string' || input.topicId.length > 120 || (input.topicId && !workspace.projectView?.value.topics.some(t => t.id === input.topicId) && !workspace.structure?.value.nodes.some(t => t.id === input.topicId) && workspace.items.find(i => i.id === input.id)?.topicId !== input.topicId))) throw new Error('项目主题不存在');
    if (input.suggestionId !== undefined && (typeof input.suggestionId !== 'string' || input.suggestionId.length > 120 || (input.suggestionId && !workspace.projectView?.value.actions.some(a => a.id === input.suggestionId) && workspace.items.find(i=>i.id===input.id)?.suggestionId !== input.suggestionId))) throw new Error('行动建议不存在');
    if (input.suggestionId && workspace.items.some(i=>i.id!==input.id && i.suggestionId===input.suggestionId)) throw new Error('该建议已关联工作');
    for (const [v,limit] of [[input.assignee,120],[input.criteria,10000],[input.review,10000]] as const) if(v!==undefined&&(typeof v!=='string'||v.length>limit)) throw new Error('工作字段无效');
    if(input.publicationRequested!==undefined && typeof input.publicationRequested!=='boolean') throw new Error('发布状态无效');
    if(input.priority!==undefined && !['普通','重点'].includes(input.priority)) throw new Error('优先级无效');
    if(input.due!==undefined && (typeof input.due!=='string'||(input.due && !/^\d{4}-\d{2}-\d{2}$/.test(input.due)))) throw new Error('日期无效');
    if(input.references!==undefined){if(input.kind!=='knowledge')throw Error('研究引用仅属于资料笔记');for(const r of parseResearchReferences(input.references)){if(r.route==='item:'+input.id||r.route.startsWith('item:')&&!workspace.items.some(x=>'item:'+x.id===r.route))throw Error('引用原件不存在或为自身');}}
    if(input.kind==='area' && input.areaId) {
        const seen=new Set([input.id]); let parent: string|undefined=input.areaId;
        while(parent){if(seen.has(parent))throw new Error('内容结构不能循环');seen.add(parent);parent=workspace.items.find(i=>i.id===parent)?.areaId;}
    }
    if(input.kind==='work' && input.status==='等待' && !input.next.trim()) throw new Error('请填写等待条件');
    if(input.kind==='work' && input.status==='已完成' && input.criteria?.trim() && !input.review?.trim()) throw new Error('请记录成果检查结果');
    if (input.kind === 'validation' && ['通过', '失败'].includes(input.status) && (!input.version.trim() || !input.body.trim()))
        throw new Error('记录通过或失败时必须填写实际受测版本和验证过程');
    if (input.kind === 'delivery' && input.status === '已确认' && !input.links.some(id => workspace.items.some(x => x.id === id && x.kind === 'validation' && x.status === '通过' && x.version === input.version && !!x.version)))
        throw new Error('确认交付前需要对应版本的真实通过记录');
}

/** Only an explicitly prepared local work may be linked to a matching remote issue. */
export function publicationMarker(id:string):string { return '<!-- pais-work:'+id+' -->'; }
export function publicationMatches(work:Item,issues:{number:number;body:string}[]):number[] {
    if(work.kind!=='work'||!work.publicationRequested||work.sourceKey||!(/^[a-zA-Z0-9_-]{1,120}$/.test(work.id)))return [];
    const marker=publicationMarker(work.id);
    return issues.filter(i=>i.body.includes(marker)).map(i=>i.number);
}
