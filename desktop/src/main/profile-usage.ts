import fs from 'node:fs/promises';
import path from 'node:path';
export type UsageGroup='management'|'records'|'assets'|'documents'|'chats'|'legacy';
export type ProfileUsage={root:string;files:number;bytes:number;groups:{kind:UsageGroup;files:number;bytes:number}[]};
const groups:UsageGroup[]=['management','records','assets','documents','chats','legacy'];
const legacy=/^(projects|[A-Za-z0-9_-]{1,120}\.(workspace|management|snapshot))\.json$/;
/** Count only application-owned data. Do not follow links or scan the associated engineering directory. */
export async function profileUsage(root:string):Promise<ProfileUsage>{
    root=await fs.realpath(root);
    const rows=groups.map(kind=>({kind,files:0,bytes:0}));
    const add=(kind:UsageGroup,size:number)=>{const row=rows.find(r=>r.kind===kind)!;row.files++;row.bytes+=size;};
    const walk=async(dir:string,kind:UsageGroup):Promise<void>=>{
        for(const name of await fs.readdir(dir)){
            const p=path.join(dir,name),s=await fs.lstat(p);
            if(s.isSymbolicLink())throw Error('资料目录包含链接，无法安全统计：'+p);
            if(s.isDirectory())await walk(p,kind==='management'&&dir===path.join(root,'workspace')&&name==='record-revisions'?'records':kind);
            else if(s.isFile())add(kind,s.size);
            else throw Error('无法统计特殊资料文件：'+p);
        }
    };
    const known:Record<string,UsageGroup>={'workspace':'management','asset-revisions':'assets','document-revisions':'documents','private-chats':'chats'};
    for(const name of await fs.readdir(root)){
        if(!Object.hasOwn(known,name)&&!legacy.test(name))continue;
        const p=path.join(root,name),s=await fs.lstat(p);
        if(s.isSymbolicLink())throw Error('资料目录包含链接，无法安全统计：'+p);
        if(Object.hasOwn(known,name)&&s.isDirectory())await walk(p,known[name]);
        else if(legacy.test(name)&&s.isFile())add('legacy',s.size);
        else throw Error('资料路径类型无效：'+p);
    }
    return {root,files:rows.reduce((n,r)=>n+r.files,0),bytes:rows.reduce((n,r)=>n+r.bytes,0),groups:rows};
}
