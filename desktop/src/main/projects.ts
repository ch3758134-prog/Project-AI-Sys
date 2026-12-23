import {githubFetch} from './github-transport.ts';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { parseRegistry } from './profile.ts';
import {formalEntryChoices,projectIndexChoices,conflictingProjectEntry} from '../shared/project-assets.ts';
import {parseAssociatedRepositories,preserveRepositoryAssociation} from '../shared/associated-repositories.ts';
import { GitHubRead,verifiedContentsBytes,checkObservedContents } from './github-read.ts';
import type { ObservedTreeEntry } from './github-read.ts';
import {parseUniqueJson} from '../shared/strict-json.ts';
import { credential } from './management-store.ts';
import type { Project, Engineering, RemoteSnapshot, Source, IssueDiscussion } from '../shared/types.ts';
import { validRepo, validBranch, originRepo, verifyRoot, git } from './git.ts';
import { validateRelative, decodeSource } from './files.ts';
import { parsePlan } from '../shared/project-plan.ts';
import type { PlanObservation } from '../shared/plan-observation.ts';
import { parseStructure } from '../shared/project-structure.ts';
import type { ProjectStructure } from '../shared/project-structure.ts';
import { basisKey, parseProjectView } from '../shared/project-view.ts';
import type { ProjectView } from '../shared/project-view.ts';
// The identity is the source contract used by both registry and snapshot publication.
const snapshotIdentity=(p:Project|undefined)=>p?JSON.stringify([p.repo,p.managementRef,p.index,p.remoteEngines,p.receipts,p.repositories]):null;
// 每个项目独立登记工程。新安装为空白项目中心；已有项目配置不覆盖。
export class Projects {
    private records: Project[] = [];
    private readonly directory: string;
    private readonly pendingSync=new Map<string,Promise<RemoteSnapshot>>();
    private registrySaving=false;
    private savingRecords:Project[]|undefined;
    private readonly publishingSnapshots=new Set<string>();
    private readonly changingIndex=new Set<string>();
    private readonly readSnapshot:(p:Project)=>Promise<RemoteSnapshot>;
    constructor(directory: string,readSnapshot:(p:Project)=>Promise<RemoteSnapshot>=remoteSnapshot) { this.directory = directory;this.readSnapshot=readSnapshot; }
    async load(): Promise<void> { await fs.mkdir(this.directory, { recursive: true }); try {
        const obj = parseRegistry(JSON.parse(await fs.readFile(path.join(this.directory, 'projects.json'), 'utf8')));
        if (!Array.isArray(obj) || obj.some(p => !p || typeof p.id !== 'string' || (p.repo !== '' && (!validRepo(p.repo) || !validBranch(p.managementRef))) || !Array.isArray(p.engines) || !Array.isArray(p.remoteEngines) || !Array.isArray(p.receipts)))
            throw new Error('项目配置无效，请备份后修复');
        this.records = obj as Project[];
    }
    catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT')
            throw e;
        this.records = [];
        await this.save();
    } }
    list(): Project[] { return structuredClone(this.records); }
    project(id: string): Project { const p = this.records.find(x => x.id === id); if (!p)
        throw new Error('项目不存在'); return p; }
    engineering(pid: string, eid: string): Engineering { const m = this.project(pid).engines.find(x => x.id === eid); if (!m)
        throw new Error('工程未关联'); return m; }
    private async save(records:Project[]=this.records): Promise<void> {
        // Callers construct a complete replacement from the current in-memory registry.
        // Atomic rename protects bytes, not overlapping read-modify-write operations.
        // Reject a second writer before yielding, rather than report a lost edit as saved.
        if(this.registrySaving)throw Error('项目登记正在写入；本次修改未保存，请重新核对后重试');
        // A snapshot that passed its final identity check is publishing its bytes.
        // Do not commit a competing source change until that publication finishes.
        for(const pid of this.publishingSnapshots){
            if(snapshotIdentity(records.find(p=>p.id===pid))!==snapshotIdentity(this.project(pid)))throw Error('项目资料正在保存；本次来源修改未保存，请重新核对后重试');
        }
        this.registrySaving=true;
        this.savingRecords=records;
        try {
            const file = path.join(this.directory, 'projects.json'), tmp = file + '.' + randomUUID() + '.tmp';
            try { await fs.writeFile(tmp, JSON.stringify(records, null, 2) + '\n', { flag: 'wx' }); await fs.rename(tmp, file); this.records=records; }
            finally { await fs.rm(tmp,{force:true}); }
        } finally {this.savingRecords=undefined;this.registrySaving=false;}
    }
    async add(name: string, repo: string, ref: string, index: string): Promise<Project[]> { if (typeof name !== 'string' || !name.trim() || name.length > 120 || typeof repo !== 'string' || (repo !== '' && (!validRepo(repo) || !validBranch(ref))))
        throw new Error('项目名称、仓库或管理分支无效'); if (repo) validateRelative(index,true); if(repo&&this.records.some(p=>p.repo.toLowerCase()===repo.toLowerCase()&&p.managementRef===ref&&path.posix.dirname(p.index)===path.posix.dirname(index)))throw new Error('此共享项目已登记，请打开已有项目'); await this.save([...this.records,{ id: randomUUID(), name: name.trim(), repo, managementRef: ref, index, engines: [], remoteEngines: [], receipts: [] }]); return this.list(); }
    async setIndex(pid:string,index:string,expected:string):Promise<Project[]>{
        const p=this.project(pid);if(!p.repo||p.index!==expected||this.changingIndex.has(pid))throw Error('项目来源登记已经变化，请重新核对');validateRelative(index);
        if(conflictingProjectEntry(p,index,this.records))throw Error('该入口已有其他项目登记，请勿重复关联');
        // Block new snapshot operations while preserving and relabelling the old observation.
        this.changingIndex.add(pid);
        try{
            await this.pendingSync.get(pid)?.catch(()=>undefined);
            const old=await this.cached(pid);
            if(old&&old.indexPath===undefined){const file=path.join(this.directory,pid+'.snapshot.json'),tmp=file+'.'+randomUUID();try{await fs.writeFile(tmp,JSON.stringify({...old,indexPath:p.index},null,2),{flag:'wx'});await fs.rename(tmp,file);}finally{await fs.rm(tmp,{force:true});}}
            const latest=this.project(pid);
            if(latest.index!==expected)throw Error('项目来源登记已经变化');
            // Other projects can register this directory while we await the old snapshot.
            // Recheck against the current registry immediately before the guarded save.
            if(conflictingProjectEntry(latest,index,this.records))throw Error('该入口已有其他项目登记，请勿重复关联');
            await this.save(this.records.map(x=>x.id===pid?{...x,index}:x));return this.list();
        }finally{this.changingIndex.delete(pid);}
    }
    async setRepositories(pid:string,repositories:Project['repositories']):Promise<Project[]>{
        const p=this.project(pid),checked=parseAssociatedRepositories(repositories,p.repo,p.managementRef);
        await this.save(this.records.map(x=>x.id===pid?{...x,repositories:checked}:x));return this.list();
    }
    async setRemoteSources(pid:string,engines:Project['remoteEngines'],receipts:Project['receipts']):Promise<Project[]>{
        const p=this.project(pid);if(!p.repo)throw Error('本地项目没有共享仓库');
        if(!Array.isArray(engines)||!Array.isArray(receipts)||engines.length>100||receipts.length>100)throw Error('远端资源登记格式无效');
        const name=(v:unknown)=>{if(typeof v!=='string'||!v.trim()||v.length>120)throw Error('资源名称无效');return v.trim();};
        const checkedEngines=engines.map(e=>{if(!e||typeof e.branch!=='string'||!validBranch(e.branch))throw Error('工程分支无效');validateRelative(e.entry,true);return {name:name(e.name),branch:e.branch,entry:e.entry};});
        const checkedReceipts=receipts.map(r=>{if(!r||typeof r.branch!=='string'||!validBranch(r.branch)||typeof r.engineeringBranch!=='string'||r.engineeringBranch&&!checkedEngines.some(e=>e.branch===r.engineeringBranch))throw Error('回执分支或工程关联无效');validateRelative(r.path);return {name:name(r.name),branch:r.branch,path:r.path,engineeringBranch:r.engineeringBranch};});
        if(new Set(checkedEngines.map(e=>e.branch)).size!==checkedEngines.length||new Set(checkedReceipts.map(r=>r.name)).size!==checkedReceipts.length||new Set(checkedReceipts.map(r=>r.branch+'\n'+r.path)).size!==checkedReceipts.length)throw Error('重复登记资源');
        await this.save(this.records.map(x=>x.id===pid?{...x,remoteEngines:checkedEngines,receipts:checkedReceipts}:x));return this.list();
    }
    async associate(pid: string, name: string, root: string, branch: string, entry: string): Promise<Project[]> { const p = this.project(pid); if (typeof name !== 'string' || !name.trim() || name.length > 120 || (branch && !validBranch(branch)))
        throw new Error('工程名称或候选分支无效'); validateRelative(entry, true); const real = await fs.realpath(root); if (!(await fs.stat(real)).isDirectory()) throw new Error('请选择目录'); if (branch) await verifyRoot(real); if (this.records.some(p => p.engines.some(e => path.relative(e.root, real) === '')))
        throw new Error('工作目录已关联，请为另一个工程选择独立工作区'); const origin = (await verifyRoot(real).then(() => git(real, ['config', '--get', 'remote.origin.url'])).catch(() => Buffer.alloc(0))).toString('utf8'); const repo = originRepo(origin); const engine={ id: randomUUID(), name: name.trim(), root: real, candidateBranch: branch, entry, repo };
        // Origin discovery yields; another project may have claimed the same physical directory.
        if (this.records.some(p => p.engines.some(e => path.relative(e.root, real) === ''))) throw new Error('工作目录已关联，请为另一个工程选择独立工作区');
        await this.save(this.records.map(x=>x.id===p.id?{...x,repositories:preserveRepositoryAssociation(x.repositories,x.repo,repo,engine.name,x.managementRef),engines:[...x.engines,engine]}:x)); return this.list(); }
    async updateEngineering(pid:string,eid:string,name:string,branch:string,entry:string):Promise<Project[]>{
        const current=this.engineering(pid,eid);
        if(typeof name!=='string'||!name.trim()||name.length>120||(branch&&!validBranch(branch)))throw Error('工程名称或候选分支无效');
        validateRelative(entry,true);
        if(branch)await verifyRoot(current.root);
        const origin=(await verifyRoot(current.root).then(()=>git(current.root,['config','--get','remote.origin.url'])).catch(()=>Buffer.alloc(0))).toString('utf8');
        const repo=originRepo(origin);
        // A removed or replaced engineering record must not be edited using an earlier observation.
        if(this.project(pid).engines.find(e=>e.id===eid)!==current)throw Error('工程登记已经变化；本次修改未保存，请重新核对后重试');
        await this.save(this.records.map(p=>p.id===pid?{...p,repositories:preserveRepositoryAssociation(preserveRepositoryAssociation(p.repositories,p.repo,current.repo,current.name,p.managementRef),p.repo,repo,name.trim(),p.managementRef),engines:p.engines.map(e=>e.id===eid?{...e,name:name.trim(),entry,candidateBranch:branch,repo}:e)}:p));
        return this.list();
    }
    async remove(pid: string, eid: string): Promise<Project[]> { const p=this.project(pid),old=this.engineering(pid,eid); await this.save(this.records.map(x=>x.id===p.id?{...x,repositories:preserveRepositoryAssociation(x.repositories,x.repo,old.repo,old.name,x.managementRef),engines:x.engines.filter(e=>e.id!==eid)}:x)); return this.list(); }
    async cached(pid: string): Promise<RemoteSnapshot | null> { this.project(pid); try {
        const snapshot=JSON.parse(await fs.readFile(path.join(this.directory, pid + '.snapshot.json'), 'utf8')) as RemoteSnapshot;
        return snapshot.indexPath!==undefined&&snapshot.indexPath!==this.project(pid).index?null:snapshot;
    }
    catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT')
            return null;
        throw e;
    } }
    async sync(pid: string): Promise<RemoteSnapshot> {
        if(this.changingIndex.has(pid))throw Error('正在修正项目入口，请稍后重新同步');
        // A newer request must not be overwritten by a slower earlier read.
        // Keep per-project order, without blocking unrelated local work or projects.
        const previous=this.pendingSync.get(pid);
        const next=(async()=>{if(previous)await previous.catch(()=>undefined);const p=structuredClone(this.project(pid)),expected=snapshotIdentity(p);const s={...await this.readSnapshot(p),indexPath:p.index};
            if(snapshotIdentity(this.project(pid))!==expected)throw Error('同步期间项目来源登记已变化；保留旧资料，请重新同步');
            const file=path.join(this.directory,pid+'.snapshot.json'),temp=file+'.'+randomUUID();
            try{
                await fs.writeFile(temp,JSON.stringify(s,null,2),{flag:'wx'});
                // A registry rename may already be in flight while this.records still holds old sources.
                if(snapshotIdentity(this.project(pid))!==expected||(this.savingRecords&&snapshotIdentity(this.savingRecords.find(p=>p.id===pid))!==expected))throw Error('同步期间项目来源登记已变化或正在写入；保留旧资料，请重新同步');
                this.publishingSnapshots.add(pid);
                try{await fs.rename(temp,file);}finally{this.publishingSnapshots.delete(pid);}
            }finally{await fs.rm(temp,{force:true});}return s;
        })();
        this.pendingSync.set(pid,next);
        try{return await next;}finally{if(this.pendingSync.get(pid)===next)this.pendingSync.delete(pid);}
    }
}
const reader=(repo:string)=>new GitHubRead(repo,githubFetch,credential);
const shaPattern = /^[a-f0-9]{40}$/;
export async function head(repo: string, ref: string, read=reader(repo)): Promise<string> { if (!validBranch(ref))
    throw new Error('无效分支'); const r = await read.json('/commits/' + encodeURIComponent(ref)) as {
    sha: string;
}; if (!shaPattern.test(r.sha))
    throw new Error('GitHub 未返回有效 SHA'); return r.sha; }
type ObservedRefComparison=NonNullable<NonNullable<RemoteSnapshot['repositories']>[number]['comparison']>;
async function compareObservedRef(read:GitHubRead,managementSha:string,branchSha:string):Promise<ObservedRefComparison>{
    if(!shaPattern.test(managementSha)||!shaPattern.test(branchSha))throw Error('比较需要两个确切提交');
    if(managementSha===branchSha)return {managementSha,branchSha,mergeBaseSha:managementSha,status:'identical',branchAhead:0,managementAhead:0};
    const raw=await read.json('/compare/'+managementSha+'...'+branchSha+'?per_page=1&page=1');
    if(!isRecord(raw))throw Error('GitHub 分支比较格式无效');
    const base=isRecord(raw.base_commit)?raw.base_commit:undefined,mergeBase=isRecord(raw.merge_base_commit)?raw.merge_base_commit:undefined;
    const rawStatus=raw.status,branchAhead=raw.ahead_by,managementAhead=raw.behind_by;
    if(base?.sha!==managementSha||!mergeBase||typeof mergeBase.sha!=='string'||!shaPattern.test(mergeBase.sha)||typeof branchAhead!=='number'||!Number.isSafeInteger(branchAhead)||branchAhead<0||typeof managementAhead!=='number'||!Number.isSafeInteger(managementAhead)||managementAhead<0)
        throw Error('GitHub 未返回完整且固定的分支比较依据');
    const expected=branchAhead&&managementAhead?'diverged':branchAhead?'ahead':managementAhead?'behind':'identical';
    if(!['identical','ahead','behind','diverged'].includes(String(rawStatus))||rawStatus!==expected)throw Error('GitHub 分支比较状态与提交数量不一致');
    if(raw.head_commit!==null&&raw.head_commit!==undefined&&(!isRecord(raw.head_commit)||raw.head_commit.sha!==branchSha))throw Error('GitHub 分支比较目标提交不一致');
    return {managementSha,branchSha,mergeBaseSha:mergeBase.sha,status:rawStatus as ObservedRefComparison['status'],branchAhead,managementAhead};
}
type CheckDocumentEntry=(relative:string,token:string)=>Promise<void>;
async function documentBytes(sha:string,relative:string,read:GitHubRead,checkEntry?:CheckDocumentEntry):Promise<Buffer>{
 if(!shaPattern.test(sha))throw Error('文档需固定 SHA');
 validateRelative(relative);
 const r=await read.json('/contents/'+relative.split('/').map(encodeURIComponent).join('/')+'?ref='+sha);
 const {bytes,token}=verifiedContentsBytes(r,1000000,'固定文档');
 await checkEntry?.(relative,token);
 return bytes;
}
export async function document(repo:string,sha:string,relative:string,read=reader(repo),checkEntry?:CheckDocumentEntry):Promise<Source>{
 return decodeSource(relative,await documentBytes(sha,relative,read,checkEntry));
}
async function jsonDocument(sha:string,relative:string,read:GitHubRead,checkEntry?:CheckDocumentEntry){
 return parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(await documentBytes(sha,relative,read,checkEntry)));
}
function isRecord(value:unknown):value is Record<string,unknown>{return value!==null&&typeof value==='object'&&!Array.isArray(value);}
export async function remoteSnapshot(p: Project,read=reader(p.repo)): Promise<RemoteSnapshot> {
    let managementSha: string;
    try{managementSha=await head(p.repo,p.managementRef,read);}
    catch(e){
        // Identify the actual failed registration before reading any originals.
        // A 404 here cannot distinguish a missing branch/repo from access denial.
        throw Error('项目 ID '+JSON.stringify(p.id)+'；仓库 '+JSON.stringify(p.repo)+'；管理引用 '+JSON.stringify(p.managementRef)+'：未取得固定 HEAD，未读取后续原件；已有缓存不更新。'+String(e));
    }
    const errors: string[] = [];
    async function doc(ref: string, file: string, optional=false): Promise<string> { try {
        return (await document(p.repo, ref, file,read,ref===managementSha?checkEntry:undefined)).text;
    }
    catch (e) {
        if(!optional||!await confirmedAbsent(file,e))errors.push(file + '：' + (optional?observationError(e):String(e)));
        return '';
    } }
    const statusPath=path.posix.join(path.posix.dirname(p.index),'STATUS.md');
    const directory=path.posix.dirname(p.index);
    const treeObservation=observeTree();
    // Contents may dereference a symlink to a regular file. Reuse the same
    // pinned tree already requested for discovery; do not confuse target bytes
    // with the source path, even when the tree is truncated but shows that path.
    async function checkEntry(relative:string,token:string):Promise<void>{
        const observed=await treeObservation;
        checkObservedContents(observed.value?.entries.get(relative),token,relative);
    }
    // A 404 can hide an existing resource. Only a complete tree of this same
    // fixed commit can confirm that the optional path is actually absent.
    async function confirmedAbsent(file:string,error:unknown):Promise<boolean>{
        if(!String(error).includes('GitHub HTTP 404'))return false;
        const observed=await treeObservation;
        return !!observed.value&&!observed.value.truncated&&!observed.value.paths.has(file);
    }
    function observationError(error:unknown):string{
        return String(error)+(String(error).includes('GitHub HTTP 404')?'；固定文件树未能确认该原件缺失，请核对访问权限或来源。':'');
    }
    async function observeView():Promise<{value?:ProjectView;observation:NonNullable<RemoteSnapshot['viewObservation']>;error?:string}>{
        try{
            const file=path.posix.join(directory,'PROJECT_VIEW.json');
            const value=parseProjectView(await jsonDocument(managementSha,file,read,checkEntry),p);
            if(value.sources.some(x=>x.itemId))throw Error('远程认识不得引用本机资料 ID');
            return {value,observation:'available'};
        }catch(e){return await confirmedAbsent(path.posix.join(directory,'PROJECT_VIEW.json'),e)?{observation:'absent'}:{observation:'failed',error:'项目认识：'+observationError(e)};}
    }
    async function observePlan():Promise<PlanObservation>{
        try{
            const value=parsePlan(await jsonDocument(managementSha,path.posix.join(path.posix.dirname(p.index),'PROJECT_PLAN.json'),read,checkEntry));
            if(value.source?.repo!==p.repo||value.source.ref!==p.managementRef)throw Error('计划来源不匹配');
            return {kind:'available',value};
        }catch(e){return await confirmedAbsent(path.posix.join(directory,'PROJECT_PLAN.json'),e)?{kind:'absent'}:{kind:'failed',reason:observationError(e)};}
    }
    async function observeStructure():Promise<{value?:ProjectStructure;observation:NonNullable<RemoteSnapshot['structureObservation']>;error?:string}>{
        try{
            const value=parseStructure(await jsonDocument(managementSha,path.posix.join(path.posix.dirname(p.index),'PROJECT_STRUCTURE.json'),read,checkEntry),p.repo,p.managementRef);
            return {value,observation:'available'};
        }catch(e){return await confirmedAbsent(path.posix.join(directory,'PROJECT_STRUCTURE.json'),e)?{observation:'absent'}:{observation:'failed',error:'项目结构：'+observationError(e)};}
    }
    async function observeTree(){
        try{return {value:await repositoryTree(p.repo,managementSha,read)};}
        catch(e){return {error:'仓库文件索引：'+String(e)};}
    }
    let issueCoverage: NonNullable<RemoteSnapshot['issueCoverage']> = 'unknown';
    async function issuePages(): Promise<any[] | null> {
        const rows: any[] = [];
        try {
            for (let page=1; page<=20; page++) {
                const result=await read.json('/issues?state=all&per_page=100&page='+page);
                if (!Array.isArray(result)) throw new Error('Issue 返回格式无效');
                rows.push(...result);
                if (result.length<100) { issueCoverage='complete'; return rows; }
            }
            issueCoverage='partial';
            errors.push('Issue 索引达到 2000 条安全上限，可能不完整');
            return rows;
        } catch(e) {issueCoverage='partial';errors.push('Issue 索引：'+String(e));return rows.length?rows:null;}
    }
    const [viewResult,plan,structureResult,treeResult,index,status,issuesRaw]=await Promise.all([
        observeView(),observePlan(),observeStructure(),treeObservation,
        p.index?doc(managementSha,p.index):Promise.resolve(''),doc(managementSha,statusPath,true),issuePages()
    ]);
    const projectView=viewResult.value,viewObservation=viewResult.observation,structure=structureResult.value,structureObservation=structureResult.observation;
    let viewProjectionOnly:RemoteSnapshot['viewProjectionOnly'];
    let viewBasisChanges:RemoteSnapshot['viewBasisChanges'];
    const basis=projectView?.basis.find(b=>basisKey(b,p.repo)===p.managementRef);
    if(basis&&basis.sha!==managementSha){
        // Fixed ancestor comparison; only the exact recognition projection may differ.
        // Missing, divergent or ambiguous evidence leaves ordinary version-change handling intact.
        try{
            const file=path.posix.join(path.posix.dirname(p.index),'PROJECT_VIEW.json');
            const diff=await read.json('/compare/'+basis.sha+'...'+managementSha+'?per_page=1&page=1') as {status?:string;base_commit?:{sha?:string};merge_base_commit?:{sha?:string};files?:{filename?:string;status?:string;previous_filename?:string}[]};
            if(diff.status==='ahead'&&diff.base_commit?.sha===basis.sha&&diff.merge_base_commit?.sha===basis.sha&&Array.isArray(diff.files)){
                const rows:NonNullable<RemoteSnapshot['viewBasisChanges']>['files']=[];
                let invalid=false;
                for(const f of diff.files){
                    try{
                        validateRelative(f.filename||'');
                        if(!['added','modified','removed','renamed','copied','changed','unchanged'].includes(f.status||''))throw Error('unknown status');
                        if(f.previous_filename)validateRelative(f.previous_filename);
                        rows.push({path:f.filename!,status:f.status!,...(f.previous_filename?{previous:f.previous_filename}:{})});
                    }catch{invalid=true;}
                }
                // GitHub compare exposes at most 300 files; at the boundary do not infer completeness.
                const limited=invalid||diff.files.length>=300||rows.length>80;
                viewBasisChanges={base:basis.sha,head:managementSha,files:rows.slice(0,80),limited};
                if(!limited&&rows.length===1&&rows[0].path===file&&['added','modified'].includes(rows[0].status)&&!rows[0].previous)viewProjectionOnly={base:basis.sha,head:managementSha,path:file};
            }else errors.push('认识依据差异未核对：固定依据 '+basis.sha+' 与当前 '+managementSha+' 未取得可确认的同一祖先比较；不能据此确认差异范围。');
        }catch(e){
            errors.push('认识依据差异未核对：固定依据 '+basis.sha+' 与当前 '+managementSha+' 的比较读取失败；保留原认识，不推定依据存在、缺失或等价。'+(String(e).includes('GitHub HTTP 404')?' 请核对原提交是否已共享及访问权限。':''));
        }
    }
    const files=treeResult.value?.files,filesTruncated=treeResult.value?.truncated;
    const actual=new Set((files||[]).map(f=>f.path));
    const sameDir=(file:string)=>path.posix.dirname(file)===path.posix.dirname(p.index);
    const currentFormal=actual.has(path.posix.join(path.posix.dirname(p.index),'PROJECT_MANAGEMENT.json'));
    const candidates=formalEntryChoices(files||[]).filter(file=>file!==p.index);
    const formalAlternatives=currentFormal?(p.index&&!actual.has(p.index)?candidates.filter(sameDir):[]):candidates.filter(file=>!sameDir(file));
    const entryAlternatives=formalAlternatives.length?formalAlternatives:!currentFormal&&p.index&&files&&!filesTruncated&&!actual.has(p.index)?projectIndexChoices(files).filter(file=>file!==p.index):[];
    const entryAlternativesKind=entryAlternatives.length?(formalAlternatives.length?'formal' as const:'knowledge' as const):undefined;
    if(entryAlternatives.length)errors.push((entryAlternativesKind==='formal'?'实际正式管理入口候选：':'实际知识入口候选：')+entryAlternatives.join('、')+'；核对后修正登记，不自动切换权威。');
    for(const error of [viewResult.error,plan.kind==='failed'?'项目计划：'+plan.reason:undefined,structureResult.error,treeResult.error])if(error)errors.push(error);
    if(filesTruncated)errors.push('GitHub 返回的文件树被截断，索引不完整');
    const issues = (Array.isArray(issuesRaw) ? issuesRaw : []).filter(i => i && !i.pull_request).map(i => ({ number: i.number, title: String(i.title), body: String(i.body ?? ''), state: String(i.state), assignees: Array.isArray(i.assignees)?i.assignees.flatMap((a:any)=>typeof a?.login==='string'?[a.login]:[]):[] }));
    // 只读取知识索引明确引用的仓库内 Markdown；保留固定管理 SHA。
    const links = new Map<string, string>();
    for (const m of index.matchAll(/\[([^\]]+)\]\(([^)\s#]+\.md)(?:#[^)]*)?\)/gi)) {
        if (/^[a-z][a-z0-9+.-]*:/i.test(m[2]) || m[2].startsWith('/')) continue;
        try {
            const target = path.posix.normalize(path.posix.join(path.posix.dirname(p.index), decodeURIComponent(m[2])));
            validateRelative(target);
            if (target !== p.index && target !== statusPath) links.set(target, m[1]);
        } catch { /* 不接受越界的文档路径。 */ }
    }
    const documents: NonNullable<RemoteSnapshot['documents']> = [];
    // Structured projects already carry stable original-file references. Do not duplicate
    // every indexed document body on each sync; legacy projects retain eager import.
    const structured=!!(structure&&projectView&&structure.nodes.length&&projectView.topics.length);
    // Ordinary projects still have real working instructions even without M2 or a conventional index.
    // Only read conventional root entry files that were actually observed; do not guess when the tree is incomplete.
    const entryFiles=['AGENTS.md','README.md'].filter(file=>files?.some(f=>f.path===file));
    const preferred=entryFiles.filter(file=>file!==p.index&&file!==statusPath);
    const targets: [string,string][]=structured?preferred.filter(file=>file==='AGENTS.md').map(file=>[file,file]):[...preferred.map(file=>[file,file] as [string,string]),...[...links.entries()].filter(([file])=>!preferred.includes(file)).slice(0,16)];
    const documentsLimited=!structured&&[...links.keys()].filter(file=>!preferred.includes(file)).length>16;
    for (let i = 0; i < targets.length; i += 4) {
        const batch = await Promise.all(targets.slice(i, i + 4).map(async ([file, title]) => ({ path: file, title, text: await doc(managementSha, file) })));
        documents.push(...batch.filter(x => x.text));
    }
    // A deliberate import limit is not a network or project failure.
    const engines: RemoteSnapshot['engines'] = [];
    for (const m of p.remoteEngines) {
        try {
            const sha = await head(p.repo, m.branch,read);
            if(m.entry){const observed=await assetTree(p.repo,sha,read);if(!observed.files.some(f=>f.path===m.entry))throw Error(observed.truncated?'索引不完整，未核对工程入口':'该版本不存在工程入口');}
            const detail = await read.json('/commits/' + sha) as {
                commit: {
                    message: string;
                };
            };
            engines.push({ ...m, sha, message: detail.commit.message, readme: await doc(sha, 'README.md') });
        }
        catch (e) {
            engines.push({ ...m, sha: '', message: '', readme: '', error: String(e) });
        }
    }
    const receipts: RemoteSnapshot['receipts'] = [];
    for (const r of p.receipts) {
        try {
            const h = await head(p.repo, r.branch,read);
            const v = await jsonDocument(h,r.path,read,h===managementSha?checkEntry:undefined);
            if (!isRecord(v))
                throw new Error('回执格式无效');
            const sequence=v.sequence,inputRefs=v.input_refs;
            if (v.schema !== 'project-ai-sys/worker-receipt/1' || typeof sequence!=='number' || !Number.isInteger(sequence) || !Array.isArray(inputRefs))
                throw new Error('回执格式无效');
            const matches = inputRefs.filter((x): x is string => typeof x === 'string' && x.startsWith(r.engineeringBranch + '@')).map((x: string) => x.match(/^[^@]+@([a-f0-9]{40})(?:\s|$|:)/)?.[1]).filter(Boolean);
            const codeRef = matches.at(-1) ?? null, actual = engines.find(m => m.branch === r.engineeringBranch)?.sha;
            const artifactPaths:string[]=[],artifacts=v.artifacts;if(Array.isArray(artifacts))for(const raw of artifacts.slice(0,100)){const f=typeof raw==='string'?raw:isRecord(raw)?raw.path:undefined;if(typeof f==='string'){try{validateRelative(f);artifactPaths.push(f);}catch{/* untrusted receipt path is not opened */}}}
            const epoch=v.epoch,revision=v.revision,state=v.state;
            receipts.push({ name: r.name, head: h, codeRef, summary: String(v.summary ?? ''), next: String(v.next ?? ''), sequence, aligned: actual && codeRef ? actual === codeRef : null,worker:typeof v.worker==='string'?v.worker.slice(0,120):undefined,assignment:typeof v.assignment==='string'?v.assignment.slice(0,120):undefined,epoch:typeof epoch==='number'&&Number.isSafeInteger(epoch)&&epoch>0?epoch:undefined,revision:typeof revision==='number'&&Number.isSafeInteger(revision)&&revision>0?revision:undefined,state:typeof state==='string'&&['active','blocked','awaiting_decision','submitted'].includes(state)?state:undefined,recordedAt:typeof v.recorded_at==='string'&&Number.isFinite(Date.parse(v.recorded_at))?v.recorded_at:undefined,artifactPaths });
        }
        catch (e) {
            receipts.push({ name: r.name, head: '', codeRef: null, summary: '', next: '', sequence: null, aligned: null, error: String(e) });
        }
    }
    if (plan.kind!=='available' && !structure && !projectView && !index && !status && !Array.isArray(issuesRaw)&&!files)
        throw new Error('项目资料均未读取，保留旧缓存：' + errors.join('；'));
    const repositories:NonNullable<RemoteSnapshot['repositories']>=[];
    const registered=(p.repositories||[]).filter(r=>r.branch);
    for(let i=0;i<registered.length;i+=4){
        repositories.push(...await Promise.all(registered.slice(i,i+4).map(async r=>{
            const sameManagementRepository=r.repo.toLowerCase()===p.repo.toLowerCase(),repositoryRead=sameManagementRepository?read:reader(r.repo);
            try{
                const sha=await head(r.repo,r.branch,repositoryRead);
                if(!sameManagementRepository)return {...r,sha};
                try{return {...r,sha,comparison:await compareObservedRef(repositoryRead,managementSha,sha)};}
                catch(e){const comparisonError=String(e);errors.push('工程分支 '+r.repo+' / '+r.branch+' 的 HEAD 已取得，但相对管理分支 '+p.managementRef+' 的固定提交关系未核对：'+comparisonError);return {...r,sha,comparisonError};}
            }
            catch(e){return {...r,sha:'',error:String(e)};}
        })));
    }
    return { at: new Date().toISOString(), managementSha, indexPath:p.index,entryAlternatives,entryAlternativesKind, index, status, statusPath, structure, plan, issues, issueCoverage, engines, receipts, documents, errors, projectView, viewObservation,viewProjectionOnly,viewBasisChanges,structureObservation,files, filesTruncated,repositories,entryFiles,documentsLimited };
}

/** Read actual issue comments only on request; never infer acceptance from a comment. */
export async function issueDiscussion(repo:string, number:number):Promise<IssueDiscussion>{
    if(!Number.isSafeInteger(number)||number<1)throw new Error('无效 Issue 编号');
    const read=reader(repo);
    const comments:IssueDiscussion['comments']=[];
    let truncated=false;
    for(let page=1;page<=5;page++){
        const rows=await read.json('/issues/'+number+'/comments?per_page=100&page='+page);
        if(!Array.isArray(rows))throw new Error('未取得有效 Issue 评论');
        for(const row of rows){
            if(!Number.isSafeInteger(row.id)||typeof row.body!=='string'||typeof row.created_at!=='string'||typeof row.updated_at!=='string')throw new Error('Issue 评论格式无效');
            comments.push({id:row.id,author:typeof row.user?.login==='string'?row.user.login:'未知账号',body:row.body,createdAt:row.created_at,updatedAt:row.updated_at,url:'https://github.com/'+repo+'/issues/'+number+'#issuecomment-'+row.id});
        }
        if(rows.length<100)break;
        if(page===5)truncated=true;
    }
    return {observedAt:new Date().toISOString(),truncated,comments};
}

/** Indexed file tree for an explicit immutable project version. */
async function repositoryTree(repo:string,sha:string,read=reader(repo)):Promise<{files:{path:string;size:number}[];truncated:boolean;paths:Set<string>;entries:Map<string,ObservedTreeEntry>}>{
 if(!shaPattern.test(sha))throw Error('目录需要固定提交');
 const commit=await read.json('/git/commits/'+sha) as {tree?:{sha?:string}};
 const treeSha=commit.tree?.sha;if(!treeSha||!shaPattern.test(treeSha))throw Error('无法确定文件树');
 const tree=await read.json('/git/trees/'+treeSha+'?recursive=1') as {tree?:(ObservedTreeEntry&{path:string;size?:number})[];truncated?:boolean};
 if(!Array.isArray(tree.tree))throw Error('目录索引格式无效');
 const files=tree.tree.filter(x=>x.type==='blob'&&x.mode!=='120000'&&typeof x.path==='string').filter(x=>{try{validateRelative(x.path);return true;}catch{return false;}}).map(x=>({path:x.path,size:x.size||0}));
 // Preserve all observed paths internally, including unsupported file types.
 // A symlink or directory at an optional source path is not proof of absence.
 const entries=new Map(tree.tree.filter(x=>typeof x.path==='string').map(x=>[x.path,x] as const));
 return {files,truncated:tree.truncated!==false,paths:new Set(entries.keys()),entries};
}
export async function assetTree(repo:string,sha:string,read=reader(repo)):Promise<{files:{path:string;size:number}[];truncated:boolean}>{
 const {files,truncated}=await repositoryTree(repo,sha,read);
 return {files,truncated};
}

/** Discover actual repository choices, without fetching or changing local Git. */
export async function remoteBranches(repo:string):Promise<{branches:string[];preferredBranch:string;truncated:boolean}>{
 const read=reader(repo),meta=await read.json('/branches?per_page=100&page=1');
 if(!Array.isArray(meta))throw Error('分支列表无效');
 const branches=new Set<string>();
 let rows=meta,truncated=false;
 for(let page=1;page<=5;page++){
  for(const row of rows)if(typeof row?.name==='string'&&validBranch(row.name))branches.add(row.name);
  if(rows.length<100)break;
  if(page===5){truncated=true;break;}
  const next=await read.json('/branches?per_page=100&page='+(page+1));
  if(!Array.isArray(next))throw Error('分支列表无效');
  rows=next;
 }
 // GitHub repository metadata is not under the session's repository child route.
 // Prefer an observed conventional branch only as an initial choice, never invent one.
 const values=[...branches].sort();
 return {branches:values,preferredBranch:values.includes('main')?'main':values.includes('master')?'master':values.length===1?values[0]:'',truncated};
}
export async function remoteFiles(repo:string,branch:string):Promise<{sha:string;files:{path:string;size:number}[];truncated:boolean}>{
 const read=reader(repo),sha=await head(repo,branch,read);
 return {sha,...await assetTree(repo,sha,read)};
}
