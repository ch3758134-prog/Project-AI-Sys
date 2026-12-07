import type { StoredProjectView } from './project-view.ts';
/** 项目业务模型独立于 Git、文件目录与远端任务格式。 */
export const kinds = ['milestone', 'area', 'work', 'knowledge', 'decision', 'validation', 'delivery'] as const;
export type Kind = typeof kinds[number];
export const labels: Record<Kind, string> = {
    milestone: '研发阶段', area: '专业方向', work: '工作事项', knowledge: '知识',
    decision: '决策', validation: '验证', delivery: '交付',
};
export const statuses: Record<Kind, readonly string[]> = {
    milestone: ['待开展', '进行中', '已完成', '计划'], area: ['进行中', '暂停', '已登记'],
    work: ['待开展', '进行中', '待审查', '待验证', '已完成', '远端记录'],
    knowledge: ['草稿', '已记录'], decision: ['待决定', '已决定', '已替代'],
    validation: ['未执行', '通过', '失败', '跳过'], delivery: ['未确认', '已确认'],
};
export type Item = {
    id: string; kind: Kind; title: string; body: string; status: string;
    areaId: string; milestoneId: string; links: string[];
    version: string; next: string; updated: string; source?: string; sourceKey?: string; attachment?: string;
};
export type Workspace = { schema: 1; projectId: string; description: string; archived: boolean; items: Item[]; projectView?: StoredProjectView };
export type ItemInput = Omit<Item, 'id' | 'updated' | 'source' | 'sourceKey' | 'attachment'> & { id?: string };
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
    if (input.kind === 'validation' && ['通过', '失败'].includes(input.status) && (!input.version.trim() || !input.body.trim()))
        throw new Error('记录通过或失败时必须填写实际受测版本和验证过程');
    if (input.kind === 'delivery' && input.status === '已确认' && !input.links.some(id => workspace.items.some(x => x.id === id && x.kind === 'validation' && x.status === '通过' && x.version === input.version && !!x.version)))
        throw new Error('确认交付前需要对应版本的真实通过记录');
}
