import fs from 'node:fs/promises';
import { constants, createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

const folders = new Set(['workspace','private-chats','document-revisions','asset-revisions']);
const legacy = /^(projects|[A-Za-z0-9_-]{1,120}\.(workspace|management|snapshot))\.json$/;
const manifestName = 'backup-manifest.json';
type Entry = { path: string; bytes: number; sha256: string };
export type ProfileCopy = { path: string; files: number; bytes: number };
function valid(relative: string): boolean {
    const parts = relative.split('/');
    return parts.every(p => p && p !== '.' && p !== '..' && !/[\\:\x00-\x1f]/.test(p) && !/[. ]$/.test(p)) &&
        (parts.length === 1 ? legacy.test(parts[0]) : folders.has(parts[0]));
}
function contains(root: string, other: string): boolean {
    const rel = path.relative(root, other);
    return !rel || (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..'+path.sep));
}
async function fileAt(root: string, relative: string): Promise<string> {
    if (!valid(relative)) throw Error('非法备份路径：'+relative);
    let p = root;
    const parts = relative.split('/');
    for (let i=0;i<parts.length;i++) {
        p=path.join(p,parts[i]);
        const s=await fs.lstat(p);
        if (s.isSymbolicLink() || (i===parts.length-1 ? !s.isFile() : !s.isDirectory())) throw Error('拒绝非普通资料路径：'+relative);
    }
    return p;
}
async function fingerprint(file: string): Promise<{bytes:number;sha256:string}> {
    const hash=createHash('sha256');let bytes=0;
    for await (const chunk of createReadStream(file)) { hash.update(chunk);bytes+=chunk.length; }
    return {bytes,sha256:hash.digest('hex')};
}
async function collect(root: string): Promise<string[]> {
    const out:string[]=[];
    async function walk(dir:string,relative:string) {
        for(const name of (await fs.readdir(dir)).sort()) {
            const rel=relative?relative+'/'+name:name;
            if(!relative&&!folders.has(name)&&!legacy.test(name))continue;
            const p=path.join(dir,name),s=await fs.lstat(p);
            if(s.isSymbolicLink())throw Error('拒绝备份符号链接：'+rel);
            if(s.isDirectory()&&(relative||folders.has(name)))await walk(p,rel);
            else if(s.isFile()&&valid(rel))out.push(rel);
            else throw Error('不支持的资料路径：'+rel);
        }
    }
    await walk(root,'');
    return out;
}
/** Backup paths must remain distinct on the Windows target, even if created elsewhere. */
function validatePaths(paths:readonly string[]):void {
    const seen=new Set<string>();
    for(const relative of paths){
        if(!valid(relative)||seen.has(relative.toLowerCase()))throw Error('无效或重复的备份文件');
        seen.add(relative.toLowerCase());
    }
    if(!seen.has('workspace/projects.json')&&!seen.has('projects.json'))throw Error('备份缺少项目登记');
}
function validateEntries(raw:unknown):Entry[] {
    if(!Array.isArray(raw)||raw.length>200000)throw Error('无效备份清单');
    for(const e of raw){
        if(!e||typeof e.path!=='string'||!Number.isSafeInteger(e.bytes)||e.bytes<0||typeof e.sha256!=='string'||!/^[a-f0-9]{64}$/.test(e.sha256))throw Error('无效或重复的备份文件');
    }
    validatePaths(raw.map(e=>e.path));
    return raw;
}
async function copy(root:string,parent:string,prefix:string,entries?:Entry[]):Promise<ProfileCopy> {
    root=await fs.realpath(root);parent=await fs.realpath(parent);
    if(contains(root,parent))throw Error('目标目录不能位于源数据目录内');
    const paths=entries?entries.map(e=>e.path):await collect(root);
    validatePaths(paths);
    const target=await fs.mkdtemp(path.join(parent,prefix));
    const copied:Entry[]=[];
    try{
        for(let i=0;i<paths.length;i++){
            const relative=paths[i],source=await fileAt(root,relative),dest=path.join(target,...relative.split('/'));
            await fs.mkdir(path.dirname(dest),{recursive:true});
            await fs.copyFile(source,dest,constants.COPYFILE_EXCL);
            const actual=await fingerprint(dest),expected=entries?.[i]??await fingerprint(source);
            if(actual.bytes!==expected.bytes||actual.sha256!==expected.sha256)throw Error('资料校验失败：'+relative);
            copied.push({path:relative,...actual});
        }
        validateEntries(copied);
        await fs.writeFile(path.join(target,manifestName),JSON.stringify({schema:1,createdAt:new Date().toISOString(),files:copied},null,2)+'\n',{flag:'wx'});
        return {path:target,files:copied.length,bytes:copied.reduce((n,e)=>n+e.bytes,0)};
    }catch(e){throw Error('复制未完成（不能作为有效备份）：'+target+'；'+String(e));}
}
/** Export only application-owned data. Never copy Chromium or linked originals. */
export async function backupProfile(root:string,parent:string):Promise<ProfileCopy>{return copy(root,parent,'PAIS-backup-');}
/** Recover into a new isolated directory; never overwrite the active profile. */
export async function restoreProfile(backup:string,parent:string):Promise<ProfileCopy>{
    const root=await fs.realpath(backup),p=path.join(root,manifestName),s=await fs.lstat(p);
    if(!s.isFile()||s.isSymbolicLink()||s.size>64*1024*1024)throw Error('无效备份清单');
    const raw=JSON.parse(await fs.readFile(p,'utf8'));
    if(raw.schema!==1)throw Error('不支持的备份格式');
    const entries=validateEntries(raw.files);
    const actual=await collect(root), expected=new Set(entries.map(e=>e.path));
    // A syntactically valid but incomplete manifest must not silently omit owned data.
    if(actual.length!==expected.size||actual.some(relative=>!expected.has(relative)))throw Error('备份清单与实际资料范围不一致，未恢复');
    return copy(root,parent,'PAIS-restored-',entries);
}
