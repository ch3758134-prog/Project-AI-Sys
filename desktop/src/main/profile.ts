import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import {parseAssociatedRepositories} from '../shared/associated-repositories.ts';

const registry = 'projects.json';
const projectId = /^[A-Za-z0-9_-]{1,120}$/;
type Registry = {id:string;name:string;repo:string;managementRef:string;index:string;engines:unknown[];remoteEngines:unknown[];receipts:unknown[];repositories?:import('../shared/associated-repositories.ts').AssociatedRepository[]}[];

function exists(file:string):boolean {
    try { fs.lstatSync(file); return true; }
    catch(e) { if((e as NodeJS.ErrnoException).code==='ENOENT')return false; throw e; }
}
function directory(file:string):string {
    if(!fs.statSync(file).isDirectory())throw Error('不是数据目录：'+file);
    return fs.realpathSync(file);
}
function readFile(file:string):Buffer {
    if(!fs.lstatSync(file).isFile())throw Error('数据文件无效：'+file);
    return fs.readFileSync(file);
}
export function parseRegistry(raw:unknown):Registry {
    if(!Array.isArray(raw)||raw.some(p=>!p||typeof p.id!=='string'||!projectId.test(p.id)||typeof p.name!=='string'||typeof p.repo!=='string'||typeof p.managementRef!=='string'||typeof p.index!=='string'||!Array.isArray(p.engines)||!Array.isArray(p.remoteEngines)||!Array.isArray(p.receipts))||new Set(raw.map(p=>p.id.toLowerCase())).size!==raw.length)
        throw Error('项目登记文件无效，保留原数据');
    return raw.map(p=>p.repositories===undefined?p:{...p,repositories:parseAssociatedRepositories(p.repositories,p.repo,p.managementRef)}) as Registry;
}
function readRegistry(file:string):Registry|undefined {
    return exists(file)?parseRegistry(JSON.parse(readFile(file).toString('utf8'))):undefined;
}
function checkedWorkspace(root:string):string {
    const workspace=path.join(root,'workspace');
    if(exists(workspace)&&(!fs.lstatSync(workspace).isDirectory()||path.relative(root,directory(workspace))!=='workspace'))throw Error('工作区不是所选数据目录中的普通目录：'+workspace);
    return workspace;
}
/** Resolve synchronously before Electron's ready event and single-instance lock.
 * An explicit path must be an existing profile, not an empty guess or a backup parent. */
export function selectProfile(appData:string,argv:readonly string[]):{root:string;explicit:boolean} {
    const options=argv.filter(s=>s==='--pais-data-dir'||s.startsWith('--pais-data-dir='));
    if(options.length>1||options.some(s=>s==='--pais-data-dir'))throw Error('请使用 --pais-data-dir=绝对路径（仅一次）');
    if(argv.some(s=>/^--(?:user-data-dir|appData)(?:=|$)/i.test(s)))throw Error('不支持用 Chromium 参数选择项目数据；请使用 --pais-data-dir=绝对路径');
    if(options.length){
        const requested=options[0].slice('--pais-data-dir='.length);
        if(!requested||!path.isAbsolute(requested))throw Error('数据目录必须是绝对路径');
        const root=directory(requested), workspace=checkedWorkspace(root);
        if(!exists(path.join(workspace,registry))&&!exists(path.join(root,registry)))throw Error('所选目录没有项目登记文件，未初始化：'+root);
        // Refuse malformed data before Electron opens the selected profile.
        if(!readRegistry(path.join(workspace,registry))?.length)readRegistry(path.join(root,registry));
        return {root,explicit:true};
    }
    const root=path.join(appData,'Project-AI-Sys');
    fs.mkdirSync(root,{recursive:true});
    return {root:directory(root),explicit:false};
}
/** Called after the profile lock is acquired; never merges nonempty registries.
 * Copy legacy assets before publishing the registry, without overwriting other files.
 * Legacy originals remain untouched, including on a partial failure. */
export function prepareProfile(root:string):{workspace:string;migrated:boolean}{
    const workspace=checkedWorkspace(root),current=path.join(workspace,registry),legacy=path.join(root,registry);
    const existing=readRegistry(current);
    if(existing?.length)return {workspace,migrated:false};
    const old=readRegistry(legacy);
    const files=exists(workspace)?fs.readdirSync(workspace):[];
    const dataFiles=files.filter(f=>/\.(?:workspace|management|snapshot)\.json$/.test(f));
    if(!old?.length){
        if(dataFiles.length||fs.readdirSync(root).some(f=>/\.(?:workspace|management|snapshot)\.json$/.test(f)))throw Error('项目登记为空或缺失，但已有项目数据；请选择正确的完整数据目录：'+root);
        if(['private-chats','document-revisions','asset-revisions',path.join('workspace','record-revisions')].some(d=>{const p=path.join(root,d);return exists(p)&&fs.readdirSync(p).length>0;}))
            throw Error('项目登记缺失，但已有对话或历史资料；未初始化：'+root);
        return {workspace,migrated:false};
    }
    const names=new Set(old.flatMap(p=>['snapshot','workspace','management'].map(s=>p.id+'.'+s+'.json')));
    if(dataFiles.some(f=>!names.has(f)))throw Error('旧项目登记与现有工作区不一致；未合并数据：'+root);
    const copies:[string,Buffer][]=[];
    for(const name of names){
        const source=path.join(root,name),target=path.join(workspace,name);
        if(!exists(source))continue;
        const bytes=readFile(source);
        if(exists(target)){if(!readFile(target).equals(bytes))throw Error('新旧数据存在冲突，未覆盖：'+target);}
        else copies.push([target,bytes]);
    }
    fs.mkdirSync(workspace,{recursive:true});
    // Publish each file from a temporary file using an exclusive hard link.
    // If interrupted, rerun accepts byte-identical copies; registry is always last.
    for(const [target,bytes] of copies){
        const temp=target+'.'+randomUUID()+'.tmp';
        try{fs.writeFileSync(temp,bytes,{flag:'wx'});fs.linkSync(temp,target);}
        finally{fs.rmSync(temp,{force:true});}
    }
    const bytes=readFile(legacy),temp=current+'.'+randomUUID()+'.tmp';
    try{
        fs.writeFileSync(temp,bytes,{flag:'wx'});
        if(exists(current)){
            if(readRegistry(current)?.length)throw Error('项目登记已变化，未覆盖');
            fs.renameSync(temp,current);
        }else fs.linkSync(temp,current);
    }finally{fs.rmSync(temp,{force:true});}
    return {workspace,migrated:true};
}
