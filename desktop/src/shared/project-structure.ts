/** Shared project structure: references to real assets, never another task ledger. */
export type ScopeNode={id:string;title:string;parent?:string;issues:number[];documents:string[];workIds?:string[]};
export type ProjectStructure={schema:'project-ai-sys/structure/1';repo:string;managementRef:string;nodes:ScopeNode[]};
export type StoredStructure={value:ProjectStructure;sha:string;observedAt:string};
function record(x:unknown):Record<string,unknown>{if(!x||typeof x!=='object'||Array.isArray(x))throw Error('项目结构对象无效');return x as Record<string,unknown>;}
function id(x:unknown):string{if(typeof x!=='string'||!(/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,119}$/.test(x)))throw Error('内容 ID 无效');return x;}
function text(x:unknown):string{if(typeof x!=='string'||!x.trim()||x.length>200)throw Error('内容标题无效');return x;}
function documentPath(x:unknown):string{
    if(typeof x!=='string'||x.length>1000||!x||x.split('/').some(p=>!p||p==='.'||p==='..'||p.toLowerCase()==='.git'||/[\\:\x00-\x1f]/.test(p)))throw Error('项目资料路径无效');
    return x;
}
export function parseStructure(input:unknown,repo:string,ref:string):ProjectStructure {
    const v=record(input);
    if(v.schema!=='project-ai-sys/structure/1'||v.repo!==repo||v.managementRef!==ref||!repo||!ref||!Array.isArray(v.nodes)||v.nodes.length>300)throw Error('项目结构来源或格式不匹配');
    const nodes:ScopeNode[]=v.nodes.map(x=>{
        const n=record(x);
        if(!Array.isArray(n.issues)||n.issues.length>500||n.issues.some(i=>!Number.isSafeInteger(i)||i<1)||!Array.isArray(n.documents)||n.documents.length>500)throw Error('内容关联无效');
        if(n.workIds!==undefined&&(!Array.isArray(n.workIds)||n.workIds.length>500))throw Error('正式工作关联无效');
        return {id:id(n.id),title:text(n.title),parent:n.parent===undefined?undefined:id(n.parent),issues:[...new Set(n.issues as number[])],documents:[...new Set(n.documents.map(documentPath))],...(n.workIds===undefined?{}:{workIds:[...new Set(n.workIds.map(id))]})};
    });
    const byId=new Map(nodes.map(n=>[n.id,n]));
    if(byId.size!==nodes.length)throw Error('内容 ID 重复');
    for(const n of nodes){const seen=new Set([n.id]);let p=n.parent;while(p){if(seen.has(p)||!byId.has(p))throw Error('内容层级断链或循环');seen.add(p);p=byId.get(p)?.parent;}}
    return {schema:'project-ai-sys/structure/1',repo,managementRef:ref,nodes};
}
/** Stable IDs are preserved in the first contract. A removal needs an explicit migration. */
export function mergeStructure(old:StoredStructure|undefined,incoming:StoredStructure):StoredStructure{
    if(old&&Date.parse(incoming.observedAt)<Date.parse(old.observedAt))return old;
    if(old&&old.value.nodes.some(n=>!incoming.value.nodes.some(m=>m.id===n.id)))throw Error('共享结构移除了已有内容 ID，须先处理关联迁移；保留原结构');
    return incoming;
}
export function structureIssueScopes(s:ProjectStructure|undefined,repo:string,url:string):string[]{
    if(!s||s.repo!==repo)return [];
    const prefix='https://github.com/'+repo+'/issues/';
    if(!url.startsWith(prefix))return [];
    const n=Number(url.slice(prefix.length));
    if(!Number.isSafeInteger(n)||n<1||url!==prefix+n)return [];
    return s.nodes.filter(x=>x.issues.includes(n)).map(x=>x.id);
}
