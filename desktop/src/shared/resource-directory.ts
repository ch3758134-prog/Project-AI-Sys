/** Repository directory navigation is a view over the same indexed resources. */
export type IndexedFile = {path:string;size:number};
export type DirectoryEntry = {path:string;name:string;kind:'dir'|'file';size:number};
export function directoryEntries(files:IndexedFile[], directory:string, query=''):DirectoryEntry[] {
    const prefix=directory?directory+'/':'', q=query.trim().toLocaleLowerCase();
    const entries=new Map<string,DirectoryEntry>();
    for(const file of files) {
        if(!file.path.startsWith(prefix))continue;
        const tail=file.path.slice(prefix.length);
        if(!tail||tail.split('/').some(p=>!p||p==='.'||p==='..'||p.toLowerCase()==='.git'))continue;
        if(q&&!file.path.toLocaleLowerCase().includes(q))continue;
        const first=tail.split('/')[0], nested=tail.includes('/');
        const target=q?file.path:prefix+first;
        const kind=q||!nested?'file':'dir';
        if(!entries.has(target))entries.set(target,{path:target,name:q?file.path:first,kind,size:kind==='file'?file.size:0});
    }
    return [...entries.values()].sort((a,b)=>Number(a.kind==='file')-Number(b.kind==='file')||a.name.localeCompare(b.name,'zh-CN'));
}
