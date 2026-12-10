import fs from 'node:fs/promises';
import path from 'node:path';
import {TextDecoder} from 'node:util';
import type {Engineering} from '../shared/types.ts';
export type GitRunner=(root:string,args:string[],limit?:number,timeout?:number)=>Promise<Buffer>;
const sha=/^[a-f0-9]{40}$/;
function inside(root:string,other:string):boolean{
    const rel=path.relative(root,other);
    return !rel||(!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep));
}
/** Fail before checkout for special objects or names that cannot be represented safely on Windows. */
export function inspectCandidateTree(bytes:Buffer):string[]{
    const entries=new TextDecoder('utf-8',{fatal:true}).decode(bytes).split('\0');
    if(entries.pop()!=='')throw Error('候选目录读取不完整');
    const seen=new Map<string,string>(),files:string[]=[];
    for(const line of entries){
        const m=/^(100644|100755) blob [a-f0-9]{40}\t([\s\S]+)$/.exec(line);
        if(!m)throw Error('候选包含符号链接、子模块或特殊对象，请人工准备工程');
        const parts=m[2].split('/');
        for(let i=0;i<parts.length;i++){
            const p=parts[i];
            if(!p||p==='.'||p==='..'||p.toLowerCase()==='.git'||/[\\:<>"|?*\x00-\x1f]/.test(p)||/[. ]$/.test(p)||/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(p))throw Error('候选包含不安全的文件名：'+m[2]);
            const full=parts.slice(0,i+1).join('/'),key=full.toLowerCase(),old=seen.get(key);
            if(old&&old!==full)throw Error('候选包含大小写冲突：'+full);
            seen.set(key,full);
        }
        files.push(m[2]);
    }
    if(!files.length)throw Error('候选没有可验证的工程文件');
    return files;
}
/** Create a detached checkout of the reviewed candidate; never apply it to the user's working tree. */
export async function prepareCandidateWorktree(engine:Engineering,parent:string,target:string,run:GitRunner):Promise<{root:string;sha:string;files:number}>{
    if(!sha.test(target)||!engine.candidateBranch)throw Error('需要明确的候选提交');
    return prepareFixedWorktree(engine,parent,target,run,'refs/pais/candidates/'+engine.candidateBranch);
}
export async function prepareFixedWorktree(engine:Engineering,parent:string,target:string,run:GitRunner,requiredRef?:string):Promise<{root:string;sha:string;files:number}>{
    if(!sha.test(target))throw Error('需要确切提交');
    const root=await fs.realpath(engine.root),dest=await fs.realpath(parent);
    const text=async(dir:string,args:string[])=>new TextDecoder('utf-8',{fatal:true}).decode(await run(dir,args)).trimEnd();
    if(path.relative(root,await fs.realpath(await text(root,['rev-parse','--show-toplevel'])))!=='')throw Error('工程不是 Git 工作树根目录');
    if(inside(root,dest))throw Error('验证工程必须位于日常工程目录之外');
    if(!(await fs.stat(dest)).isDirectory())throw Error('请选择普通目录');
    let inRepo=false;
    try{await text(dest,['rev-parse','--git-dir']);inRepo=true;}catch(e){if((e as {code?:unknown}).code!==128)throw e;}
    if(inRepo)throw Error('请选择 Git 工程之外的目录');
    if(requiredRef)await run(root,['check-ref-format',requiredRef]);
    const verify=async()=>{if(await text(root,['--no-replace-objects','rev-parse','--verify',(requiredRef||target)+'^{commit}'])!==target)throw Error(requiredRef?'候选已变化，请重新检查版本':'所选提交不再可用');};
    await verify();
    const files=inspectCandidateTree(await run(root,['--no-replace-objects','ls-tree','-rz','--full-tree',target],32*1024*1024));
    // Checkout must not invoke configured external smudge/process filters or fetch LFS data.
    const flags=['-c','core.hooksPath='+(process.platform==='win32'?'NUL':'/dev/null'),'-c','core.fsmonitor=false','-c','core.autocrlf=false','-c','core.sparseCheckout=false','-c','core.sparseCheckoutCone=false','-c','submodule.recurse=false'];
    let filterKeys='';
    try{filterKeys=await text(root,['config','--name-only','--get-regexp','^filter\\..*\\.(smudge|process|clean|required)$']);}catch(e){if((e as {code?:unknown}).code!==1)throw e;}
    for(const key of new Set(filterKeys.split('\n').filter(Boolean).map(k=>k.replace(/\.(smudge|process|clean|required)$/i,'')))){
        if(!/^filter\.[A-Za-z0-9_.-]+$/i.test(key))throw Error('存在无法安全禁用的 Git 过滤器，请人工准备工程');
        for(const field of ['smudge','process','clean','required'])flags.push('-c',key+'.'+field+'='+(field==='required'?'false':''));
    }
    await verify();
    const isolated=await fs.mkdtemp(path.join(dest,'PAIS-'+target.slice(0,12)+'-'));
    try{
        await run(root,['--no-replace-objects',...flags,'worktree','add','--detach','--',isolated,target],8*1024*1024,120000);
        if(await text(isolated,['rev-parse','HEAD'])!==target)throw Error('隔离工程 HEAD 不匹配');
        for(const file of files){const st=await fs.lstat(path.join(isolated,...file.split('/')));if(!st.isFile()||st.isSymbolicLink())throw Error('候选文件未完整检出：'+file);}
        return {root:isolated,sha:target,files:files.length};
    }catch(e){throw Error('验证工程准备未完成，请检查独立目录 '+isolated+'；'+String(e));}
}
