/** 项目认识是有来源的综合判断，不是任务台账，也不是运行验收。 */
export const projectViewSchema = 'project-ai-sys/project-view/1' as const;
export type ViewSource = { id: string; title: string; url?: string; itemId?: string };
export type ViewBasis = { ref: string; sha: string; repo?:string };
/** Old records imply the management repository; external refs have separate identities. */
export function basisKey(b:ViewBasis,managementRepo:string):string{
 const repo=b.repo?.toLowerCase();return !repo||repo===managementRepo.toLowerCase()?b.ref:repo+'@'+b.ref;
}
export type ViewTopic = {
    id: string; title: string; parent?: string; related: string[];
    goal: string; understanding: string; state: string; gap: string;
    evidence: string[];
};
export type ViewAction = {
    id: string; title: string; topic: string; reason: string;
    actor: '研发' | '负责人'; kind: '研究' | '实施' | '审查' | '验证' | '决定' | '资料'; evidence: string[];
};
/** Explicit major outputs are a view of actual sources, never an acceptance ledger. */
export type ViewOutputComparison = {baseSource:string;headSource:string};
export type ViewOutput = {id:string;title:string;description:string;sources:string[];comparison?:ViewOutputComparison};
export type ViewChange = { title: string; detail: string; evidence: string[] };
export type ProjectView = {
    schema: typeof projectViewSchema; project: string; repo: string; managementRef: string;
    asOf: string; goal: string; summary: string; basis: ViewBasis[];
    sources: ViewSource[]; topics: ViewTopic[]; actions: ViewAction[]; changes: ViewChange[]; outputs?:ViewOutput[];
};
export type StoredProjectView = { value: ProjectView; origin: 'archive' | 'remote' | 'local' };
export type ViewScope = { name: string; repo: string; managementRef: string };

function record(v: unknown): Record<string, unknown> {
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('项目认识对象无效');
    return v as Record<string, unknown>;
}
function str(v: unknown, field: string, max = 20000, optional = false): string {
    if (typeof v !== 'string' || v.length > max || (!optional && !v.trim())) throw new Error('项目认识字段无效：' + field);
    return v;
}
function arr(v: unknown, field: string, max: number): unknown[] {
    if (!Array.isArray(v) || v.length > max) throw new Error('项目认识列表无效：' + field);
    return v;
}
function identifier(v: unknown): string {
    const s = str(v, 'ID', 120);
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(s)) throw new Error('项目认识 ID 格式无效');
    return s;
}
function unique<T extends { id: string }>(rows: T[], field: string): Set<string> {
    const ids = new Set(rows.map(x => x.id));
    if (ids.size !== rows.length) throw new Error('项目认识 ID 重复：' + field);
    return ids;
}
const actionKinds = ['研究', '实施', '审查', '验证', '决定', '资料'] as const;
type FixedCommit = {repo:string;key:string;sha:string};
export type FixedGitHubCommitSource = {repo:string;sha:string};
function fixedCommit(source: ViewSource | undefined): FixedCommit | undefined {
    if (!source?.url) return undefined;
    try {
        const url = new URL(source.url), match = /^\/([^/]+)\/([^/]+)\/(?:commit\/([a-f0-9]{40})|(?:blob|tree)\/([a-f0-9]{40})\/.+)$/.exec(url.pathname);
        if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.username || url.password || url.search || url.hash || !match) return undefined;
        const repo=`${match[1]}/${match[2]}`;
        return { repo, key:repo.toLowerCase(), sha: match[3]||match[4] };
    } catch { return undefined; }
}
export function fixedGitHubCommitSource(source: ViewSource | undefined): FixedGitHubCommitSource | undefined {
    const commit=fixedCommit(source);
    return commit?{repo:commit.repo,sha:commit.sha}:undefined;
}
/** Derive a GitHub compare page only from two included, fixed same-repository commits. */
export function outputComparisonUrl(view: Pick<ProjectView, 'sources'>, output: ViewOutput): string | undefined {
    const comparison = output.comparison;
    if (!comparison || !output.sources.includes(comparison.baseSource) || !output.sources.includes(comparison.headSource)) return undefined;
    const sourceById = new Map(view.sources.map(source => [source.id, source]));
    const base = fixedCommit(sourceById.get(comparison.baseSource)), head = fixedCommit(sourceById.get(comparison.headSource));
    if (!base || !head || base.key !== head.key || base.sha === head.sha) return undefined;
    return `https://github.com/${base.repo}/compare/${base.sha}...${head.sha}`;
}
/** 对全部外来字段重建对象；拒绝跨项目、断链、循环层级和危险 URL。 */
export function parseProjectView(input: unknown, scope: ViewScope): ProjectView {
    const v = record(input);
    if (v.schema !== projectViewSchema) throw new Error('不支持的项目认识格式');
    const project = str(v.project, 'project', 120), repo = str(v.repo, 'repo', 200, true), managementRef = str(v.managementRef, 'managementRef', 200, true);
    if (repo !== scope.repo || managementRef !== scope.managementRef || (!repo && project !== scope.name)) throw new Error('项目认识与当前项目来源不匹配');
    const asOf = str(v.asOf, 'asOf', 40);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(asOf) || !Number.isFinite(Date.parse(asOf))) throw new Error('项目认识时间无效');
    const basis:ViewBasis[] = arr(v.basis, 'basis', 100).map(x => { const r = record(x), ref = str(r.ref, 'ref', 200), sha = str(r.sha, 'sha', 40); if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('来源版本无效'); const origin=r.repo===undefined?undefined:str(r.repo,'basis.repo',200).toLowerCase();if(origin!==undefined&&(!/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/.test(origin)||origin.split('/').some(s=>s==='.'||s==='..')))throw Error('来源仓库无效');return { ref, sha,...(origin===undefined?{}:{repo:origin}) }; });
    if (new Set(basis.map(x => basisKey(x,repo))).size !== basis.length) throw new Error('来源分支重复');
    if (repo && !basis.some(x => basisKey(x,repo) === managementRef)) throw new Error('缺少管理资料基线');
    const sources = arr(v.sources, 'sources', 1000).map(x => { const r = record(x), id = identifier(r.id), title = str(r.title, 'title', 300);
        if (r.itemId !== undefined && r.url === undefined) return { id, title, itemId: identifier(r.itemId) };
        if (r.itemId !== undefined) throw new Error('资料只能指定一个来源');
        const url = new URL(str(r.url, 'url', 2048));
        if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('资料链接协议无效');
        return { id, title, url: url.href }; });
    const sourceIds = unique(sources, 'sources');
    function evidence(value: unknown): string[] {
        const ids = arr(value, 'evidence', 100).map(identifier);
        if (!ids.length || ids.some(id => !sourceIds.has(id))) throw new Error('认识或行动缺少可追溯依据');
        return [...new Set(ids)];
    }
    const topics: ViewTopic[] = arr(v.topics, 'topics', 300).map(x => {
        const r = record(x);
        return { id: identifier(r.id), title: str(r.title, 'title', 200), ...(r.parent === undefined ? {} : {parent:identifier(r.parent)}), related: arr(r.related, 'related', 100).map(identifier), goal: str(r.goal, 'goal'), understanding: str(r.understanding, 'understanding'), state: str(r.state, 'topics.' + identifier(r.id) + '.state', 100), gap: str(r.gap, 'gap', 20000, true), evidence: evidence(r.evidence) };
    });
    const topicIds = unique(topics, 'topics'), byId = new Map(topics.map(x => [x.id, x]));
    for (const t of topics) {
        if (t.related.some(id => id === t.id || !topicIds.has(id))) throw new Error('无效相关主题');
        const visited = new Set([t.id]); let parent = t.parent;
        while (parent) { if (visited.has(parent) || !byId.has(parent)) throw new Error('主题层级存在循环或断链'); visited.add(parent); parent = byId.get(parent)?.parent; }
    }
    const actions: ViewAction[] = arr(v.actions, 'actions', 300).map(x => {
        const r = record(x), topic = identifier(r.topic);
        if (!topicIds.has(topic) || (r.actor !== '研发' && r.actor !== '负责人') || !actionKinds.includes(r.kind as ViewAction['kind'])) throw new Error('行动主题、责任或类型无效');
        return { id: identifier(r.id), title: str(r.title, 'title', 250), topic, reason: str(r.reason, 'reason'), actor: r.actor, kind: r.kind as ViewAction['kind'], evidence: evidence(r.evidence) };
    });
    unique(actions, 'actions');
    const changes = arr(v.changes, 'changes', 100).map(x => { const r = record(x); return { title: str(r.title, 'title', 250), detail: str(r.detail, 'detail'), evidence: evidence(r.evidence) }; });
    const sourceById=new Map(sources.map(source=>[source.id,source]));
    const outputs:ViewOutput[]|undefined=v.outputs===undefined?undefined:arr(v.outputs,'outputs',200).map(x=>{const r=record(x),ids=evidence(r.sources);let comparison:ViewOutputComparison|undefined;
        if(r.comparison!==undefined){const c=record(r.comparison),baseSource=identifier(c.baseSource),headSource=identifier(c.headSource);
            if(baseSource===headSource||!ids.includes(baseSource)||!ids.includes(headSource))throw new Error('固定版本比较必须引用该产出的两个来源');
            const base=fixedCommit(sourceById.get(baseSource)),head=fixedCommit(sourceById.get(headSource));
            if(!base||!head||base.key!==head.key||base.sha===head.sha)throw new Error('固定版本比较需要同仓库的两个不同GitHub提交');
            comparison={baseSource,headSource};
        }
        return {id:identifier(r.id),title:str(r.title,'output.title',200),description:str(r.description,'output.description',4000,true),sources:ids,...(comparison?{comparison}:{})};});
    if(outputs)unique(outputs,'outputs');
    return { schema: projectViewSchema, project, repo, managementRef, asOf, goal: str(v.goal, 'goal'), summary: str(v.summary, 'summary'), basis, sources, topics, actions, changes, ...(outputs===undefined?{}:{outputs}) };
}
/** 只有真正观测到的 ref 才参与比较；未读取不当成一致。 */
export function compareBasis(view: ProjectView, observed: Readonly<Record<string, string>>): { changed: string[]; unknown: string[] } {
    const known = (ref: string) => Object.hasOwn(observed, ref) && /^[a-f0-9]{40}$/.test(observed[ref]);
    const key=(x:ViewBasis)=>basisKey(x,view.repo);
    return { changed: view.basis.filter(x => known(key(x)) && observed[key(x)] !== x.sha).map(key), unknown: view.basis.filter(x => !known(key(x))).map(key) };
}
export function flattenTopics(topics: readonly ViewTopic[]): { topic: ViewTopic; depth: number }[] {
    const output: { topic: ViewTopic; depth: number }[] = [];
    function visit(parent: string | undefined, depth: number) { for (const topic of topics.filter(x => x.parent === parent)) { output.push({ topic, depth }); visit(topic.id, depth + 1); } }
    visit(undefined, 0); return output;
}
