import {refuseLegacy} from '../shared/managed-targets.ts';
import {registerRead} from './desktop-read.ts';
import {configureGitHubFetch,githubFetch} from './github-transport.ts';
import { replay } from '../shared/management.ts';
import {parseLocalEvidence} from '../shared/local-evidence.ts';
import { requireConfirmedView } from '../shared/pending-context.ts';
import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, net, protocol, session, shell } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { selectProfile, prepareProfile } from './profile.ts';
import { backupProfile, restoreProfile } from './profile-backup.ts';
import {profileUsage} from './profile-usage.ts';
import { Projects, document, issueDiscussion, assetTree, remoteBranches, remoteFiles,head } from './projects.ts';
import { ChatStore } from './chat-store.ts';
import { chatUrl } from '../shared/chat-routing.ts';
import { ManagementStore,credential } from './management-store.ts';
import { Workspaces } from './workspace.ts';
import {saveRemoteOutputs} from './output-store.ts';
import {editOutputs,initialOutputView} from '../shared/output-edit.ts';
import {parseResearchReferences} from '../shared/research-references.ts';
import { AssetReader,digest,limitedFile,parseAsset } from './asset-read.ts';
import { relativeResource } from '../shared/document-reading.ts';
import { assetFormat,assetLimit,projectRepositories,parseFixedAssetRoute } from '../shared/asset-format.ts';
import {localCommittedAsset,localCommittedTree,localCommitLocation} from './local-git-asset.ts';
import {parseAssociatedRepositories,referencesRepository} from '../shared/associated-repositories.ts';
import { DocumentCache } from './document-cache.ts';
import catalog from './project-catalog.json';
import { scoped, tree, readSource, decodeSource,validateRelative } from './files.ts';
import {searchEngineering} from './engineering-search.ts';
import {ObservedStore} from './observed-store.ts';
import {parseObservedText} from '../shared/observed-text.ts';
import {discoverSkills} from './skill-discovery.ts';
import { state, comparison, versionSource, fetchCandidate, applyCandidate,git } from './git.ts';
import {repositoryView,repositoryHistory,repositoryDiff,repositoryPatch} from './repository.ts';
import {GitHubRead} from './github-read.ts';
import {remoteRepositoryHistory,remoteRepositoryCommit} from './remote-repository.ts';
import {prepareRepositoryAction,executeRepositoryAction} from './repository-actions.ts';
import {prepareCandidateWorktree,prepareFixedWorktree} from './candidate-worktree.ts';
import {cloneRepository,planClone} from './repository-clone.ts';
import {discoverEngineering,checkEntry,relativeEntry} from './engineering-discovery.ts';
import {randomUUID} from 'node:crypto';
import type { ManagementView } from './management-store.ts';
import type { Project } from '../shared/types.ts';
import type { Bridge } from '../shared/types.ts';
// 唯一窗口，私有协议加载打包资源；不开放本地 HTTP 服务。
protocol.registerSchemesAsPrivileged([{ scheme: 'pais', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
const origin = 'pais://workbench';
let win: BrowserWindow | null = null;
let queue = Promise.resolve<unknown>(undefined);
function register<K extends keyof Bridge>(name: K, handler: (...args: Parameters<Bridge[K]>) => ReturnType<Bridge[K]>, serialized = true): void {
    ipcMain.handle('pais:' + name, (event, ...args) => {
        if (!win || event.sender !== win.webContents || event.senderFrame !== event.sender.mainFrame || event.senderFrame.url !== origin + '/index.html')
            throw new Error('拒绝未知 IPC 来源');
        // 同一应用的读写操作串行；外部 IDE/Git 操作仍需用户避免并发。
        // 队列只负责串行调度，不约束不同 IPC 接口的返回值类型。
        if (!serialized) return handler(...args as Parameters<Bridge[K]>);
        const next = queue.then<unknown>(() => handler(...args as Parameters<Bridge[K]>));
        queue = next.catch(() => undefined);
        return next;
    });
}
async function init() {
    const root = path.join(__dirname, 'renderer');
    protocol.handle('pais', async (request) => { try {
        const u = new URL(request.url);
        if (u.host !== 'workbench' || request.method !== 'GET')
            return new Response('Denied', { status: 403 });
        const relative = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html';
        const p = await scoped(root, relative);
        if (!(await fs.stat(p)).isFile())
            return new Response('Not found', { status: 404 });
        return net.fetch(pathToFileURL(p).href);
    }
    catch {
        return new Response('Not found', { status: 404 });
    } });
    configureGitHubFetch((input,options)=>net.fetch(input instanceof URL?input.href:input,options));
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    session.defaultSession.setPermissionCheckHandler(() => false);
    const profile = prepareProfile(app.getPath('userData'));
    const store = new Projects(profile.workspace);
    await store.load();
    const workspaces = new Workspaces(profile.workspace);
    const observed = new ObservedStore(path.join(profile.workspace,'observed-index'));
    const documents = new DocumentCache(path.join(app.getPath('userData'), 'document-revisions'));
    const assets = new AssetReader(path.join(app.getPath('userData'),'asset-revisions'),githubFetch,credential);
    const management = new ManagementStore(profile.workspace);
    const chats = new ChatStore(path.join(app.getPath('userData'),'private-chats'));
    let backingUp=false;
    async function readProjectAsset(pid:string,sha:string,file:string,repo?:string,reverify?:boolean){
        if(reverify!==undefined&&typeof reverify!=='boolean')throw Error('核验方式无效');
        if(repo!==undefined&&typeof repo!=='string')throw Error('仓库标识无效');
        const p=store.project(pid),actual=(repo??p.repo).toLowerCase();
        if(!projectRepositories(p).includes(actual))throw Error('仓库未关联到当前项目');
        return assets.remote(actual,sha,file,()=>localCommittedAsset(p,actual,sha,file,assetLimit(assetFormat(file))),reverify===true);
    }
    const cacheOperations=new Set<Promise<unknown>>();
    async function cacheOperation<T>(run:()=>Promise<T>):Promise<T>{
        if(backingUp)throw Error('正在备份资料，请稍后重试读取');
        const p=run();cacheOperations.add(p);
        try{return await p;}finally{cacheOperations.delete(p);}
    }
    async function chooseCopyParent(title:string):Promise<string|undefined>{
        const r=await dialog.showOpenDialog(win!,{title,properties:['openDirectory','createDirectory']});
        if(r.canceled)return undefined;
        const parent=await fs.realpath(r.filePaths[0]),active=await fs.realpath(app.getPath('userData'));
        const rel=path.relative(active,parent);
        if(!rel||(!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep)))throw Error('请选择当前数据目录之外的位置');
        return parent;
    }
    register('profileUsage',async()=>{
        backingUp=true;
        try{await Promise.allSettled([...cacheOperations]);return await profileUsage(app.getPath('userData'));}
        finally{backingUp=false;}
    });
    register('backupProfile',async()=>{
        const parent=await chooseCopyParent('选择备份存放目录（将新建独立文件夹）');
        if(!parent)return null;
        backingUp=true;
        try{await Promise.allSettled([...cacheOperations]);return await backupProfile(app.getPath('userData'),parent);}
        finally{backingUp=false;}
    });
    register('restoreProfile',async()=>{
        const source=await dialog.showOpenDialog(win!,{title:'选择含备份清单的 PAIS 备份目录',properties:['openDirectory']});
        if(source.canceled)return null;
        const parent=await chooseCopyParent('选择恢复副本存放目录（不会覆盖当前数据）');
        if(!parent)return null;
        return restoreProfile(source.filePaths[0],parent);
    });
    register('chatsRead',async pid=>{store.project(pid);return chats.read(pid);});
    register('chatsChange',async(pid,revision,command)=>{store.project(pid);return chats.change(pid,revision,command);});
    register('openChat',async url=>{await shell.openExternal(chatUrl(url));});
    async function withRelations(p:Project,v:ManagementView):Promise<ManagementView>{
        try{
            const w=await workspaces.recoverFormalLinks(p.id,v,p.repo,p.engines.map(e=>e.id),projectRepositories(p));
            return {...v,localLinks:w.workLinks||[],localPendingLinks:w.pendingWorkLinks||[]};
        }catch(e){return {...v,localRelationError:'本机关联恢复失败，原记录保留：'+String(e)};}
    }
    register('managementRetry',async pid=>{const p=store.project(pid);return withRelations(p,await management.retry(p,async detail=>{const r=await dialog.showMessageBox(win!,{type:'question',message:'重试尚未确认的共享操作？',detail,buttons:['取消','重试原操作'],defaultId:0,cancelId:0});return r.response===1;}));});
    register('managementRead',async(pid,refresh)=>{const p=store.project(pid);return withRelations(p,await management.read(p,refresh));});
    register('startLocalProject',async(pid,setup)=>{
        const p=store.project(pid),w=await workspaces.load(pid);
        if(p.repo||w.localPlan||w.archived)throw Error('此项目需要使用原有管理接入流程');
        return withRelations(p,await management.startLocalProject(p,setup));
    });
    register('managementChange',async(pid,revision,token,command,links,compound)=>{
        const p=store.project(pid);let operationId:string|undefined;
        if(links!==undefined&&(!Array.isArray(links)||command.kind!=='work'))throw Error('仅新建正式工作可以提交本机关联');
        const v=await management.change(p,revision,token,command,async detail=>{const r=await dialog.showMessageBox(win!,{type:'question',message:'确认项目管理操作？',detail,buttons:['取消','确认'],defaultId:0,cancelId:0});return r.response===1;},async entry=>{
            if(entry.command.kind==='transition'&&entry.command.action==='submit'&&entry.command.reference?.startsWith('pais-record:')){
                if(p.repo)throw Error('本地证据不能作为共享成果原件');
                const evidence=parseLocalEvidence(entry.command.reference);
                if(!evidence)throw Error('本地证据版本无效');
                await workspaces.pinRecordEvidence(pid,evidence.itemId,evidence.revision);
            }
            if(links?.length)await workspaces.stageFormalLinks(pid,entry.id,links,p.repo,p.engines.map(e=>e.id),projectRepositories(p));
            operationId=entry.id;
        },compound);
        return {...await withRelations(p,v),operationId};
    });
    register('workspace', async pid => {
        const project = store.project(pid);
        let existing = await workspaces.load(pid);
        // Reconcile real cached assets for every project, including the global workbench.
        try {
            const cached = project.repo ? await store.cached(pid) : null;
            if(cached){
                existing=await workspaces.importSnapshot(pid,project.repo,cached,project.index,project.managementRef);

            }
        } catch(e) { existing={...existing,restoreIssue:'缓存恢复失败，保留本地记录：'+String(e)}; }
        if (existing.projectView) return existing;
        // History is independent of structure and remote-cache recovery. Never mask a cache failure.
        const archived = catalog.find(x => x.repo === project.repo && x.managementRef === project.managementRef);
        if(!archived)return existing;
        try{const restored=await workspaces.installView(pid,project,archived,'archive');return existing.restoreIssue?{...restored,restoreIssue:existing.restoreIssue}:restored;}
        catch(e){return {...existing,restoreIssue:[existing.restoreIssue,'历史认识恢复失败：'+String(e)].filter(Boolean).join('；')};}
    });
    register('manageLocalPlan', async (pid,revision,command)=>{const p=store.project(pid);if(p.repo)throw Error('共享计划由 GitHub 权威来源维护');return workspaces.manageLocalPlan(pid,p.name,revision,command);});
    register('updateWorkspace', async (pid, description, archived) => {
        const p=store.project(pid),w=await workspaces.load(pid),v=await management.read(p,false);
        if(v.journal&&archived!==w.archived)throw Error('项目生命周期由正式管理记录维护，请在目标与计划中操作');
        return workspaces.update(pid, description, archived);
    });
    register('saveItem', async (pid, input) => {
        const p=store.project(pid),references=parseResearchReferences(input.references);
        if(references.length){const w=await workspaces.load(pid),old=w.items.find(i=>i.id===input.id);
         for(const r of references){
          if(old?.references?.some(x=>JSON.stringify(x)===JSON.stringify(r)))continue;
          if(r.route.startsWith('item:')){const id=r.route.slice(5),item=w.items.find(i=>i.id===id);if(!item)throw Error('引用原件未登记');
           if(item.attachment)await assets.localVersion(pid,id,item.attachment,r.revision);else await workspaces.readRecordRevision(pid,id,r.revision);
          }else if(r.route.startsWith('engine-file:')){const [,eid,file]=r.route.split(':');store.engineering(pid,eid);const name=decodeURIComponent(file);await assets.localVersion(pid,engineeringCacheId(eid,name),name,r.revision);}
          else {const fixed=parseFixedAssetRoute(r.route,p.repo);if(!fixed)throw Error('引用原件无效');await cacheOperation(()=>readProjectAsset(pid,fixed.sha,fixed.path,fixed.repo));}
         }
        }
        return workspaces.put(pid,input);
    });
    register('resolvePendingLinks',async(pid,command)=>{
        const p=store.project(pid),v=await management.read(p,!!p.repo);
        requireConfirmedView(v);
        const current=replay(v.journal!);
        const w=await workspaces.load(pid);
        if(!w.pendingWorkLinks?.some(l=>l.workId===command?.workId))throw Error('关联已处理，请刷新');
        const detail=command.kind==='note'?'保留所有原文引用为本机资料，不产生共享工作。':'重新关联至明确选择的正式工作，不修改共享管理记录。';
        const r=await dialog.showMessageBox(win!,{type:'question',message:'处理待恢复资料？',detail,buttons:['取消','确认'],defaultId:0,cancelId:0});
        const next=r.response===1?await workspaces.resolvePendingLinks(pid,current,p.repo,command,p.engines.map(e=>e.id),projectRepositories(p)):w;
        return {workspace:next,management:{...v,localLinks:next.workLinks||[],localPendingLinks:next.pendingWorkLinks||[]}};
    });
    register('linkFormalWork',async(pid,command)=>{const p=store.project(pid),v=await management.read(p,false);if(!v.journal)throw Error('尚未取得正式管理记录');return workspaces.linkFormalWork(pid,replay(v.journal),p.repo,command,p.engines.map(e=>e.id),projectRepositories(p));});
    register('associateWork', async (pid,itemId,areaId,topicId)=>{store.project(pid);return workspaces.associateWork(pid,itemId,areaId,topicId);});
    register('deleteItem', async (pid, itemId) => {
        const p=store.project(pid);
        if(!p.repo){
            const v=await management.read(p,false);
            if(v.journal?.entries.some(e=>e.command.kind==='transition'&&e.command.action==='submit'&&parseLocalEvidence(e.command.reference)?.itemId===itemId))throw Error('该记录已成为正式成果依据，不能删除；可以修订并保留旧版');
        }
        return workspaces.remove(pid,itemId);
    });
    const attachmentSupported = (file:string)=>assetFormat(file)!=='external'||/\.(docx|xlsx|pptx)$/i.test(file);
    register('importLocalText', async (pid,areaId='',topicId='') => {
        store.project(pid);
        const result = await dialog.showOpenDialog(win!, { title: '选择本地资料（可多选）', properties: ['openFile','multiSelections'], filters: [{ name: '研发资料', extensions: ['md','markdown','txt','log','html','htm','pdf','docx','xlsx','pptx','png','jpg','jpeg','bmp','webp','gif','c','h','cpp','hpp','cs','ts','tsx','js','py','json','xml','dbc','csv','uvprojx','yaml','yml']},{name:'所有文件（仅支持登记的格式）',extensions:['*'] }] });
        if (result.canceled) return workspaces.load(pid);
        if(result.filePaths.length>100)throw Error('每次最多选择 100 份资料');
        const attachments:{title:string;body:string;attachment:string}[]=[];
        for(const selected of result.filePaths){
            const file=await fs.realpath(selected),stat=await fs.stat(file);
            if(!stat.isFile()||!attachmentSupported(file))throw Error('不支持的资料：'+path.basename(file));
            const body=/\.(md|markdown|txt|log|html|htm)$/i.test(file)&&stat.size<=1000000?decodeSource(path.basename(file),await fs.readFile(file)).text:'';
            attachments.push({title:path.basename(file),body,attachment:file});
        }
        return workspaces.importAttachments(pid,attachments,areaId,topicId);
    });
    register('openAttachment', async (pid, id) => {
        store.project(pid);
        const item = (await workspaces.load(pid)).items.find(x => x.id === id);
        if (!item?.attachment || !attachmentSupported(item.attachment)) throw new Error('原始资料未关联');
        const actual = await fs.realpath(item.attachment);
        if (!attachmentSupported(actual) || !(await fs.stat(actual)).isFile()) throw new Error('资料位置已变更');
        if(assetFormat(actual)==='code'){shell.showItemInFolder(actual);return;}
        const error = await shell.openPath(actual); if (error) throw new Error(error);
    });
    register('readAttachment',async(pid,id,revision)=>{store.project(pid);const item=(await workspaces.load(pid)).items.find(x=>x.id===id);if(!item?.attachment)throw Error('原始资料未关联');if(revision!==undefined)return assets.localVersion(pid,id,item.attachment,revision);const actual=await fs.realpath(item.attachment);if(assetFormat(actual)!==assetFormat(item.attachment))throw Error('资料位置或格式已变更');return assets.local(pid,id,actual);});
    register('readAttachmentImage',async(pid,id,href)=>{
        store.project(pid);const item=(await workspaces.load(pid)).items.find(x=>x.id===id);if(!item?.attachment)throw Error('原始资料未关联');
        const file=await fs.realpath(item.attachment),relative=relativeResource(path.basename(file),href);
        if(!relative||assetFormat(relative.path)!=='image')throw Error('仅允许原件所在目录内的图片');
        const actual=await scoped(path.dirname(file),relative.path),bytes=await limitedFile(actual,16*1024*1024);return parseAsset(relative.path,bytes,digest(bytes));
    });
    register('readRecordRevision',async(pid,id,revision)=>{store.project(pid);return workspaces.readRecordRevision(pid,id,revision);});
    register('attachmentVersions',async(pid,id)=>{store.project(pid);const item=(await workspaces.load(pid)).items.find(x=>x.id===id);if(!item?.attachment)throw Error('原始资料未关联');return assets.versions(pid,id);});
    const engineeringCacheId=(eid:string,file:string)=>{validateRelative(file);return digest(Buffer.from(JSON.stringify([eid,file])));};
    register('readEngineeringAsset',async(pid,eid,file,revision)=>{const m=store.engineering(pid,eid),cacheId=engineeringCacheId(eid,file);return revision===undefined?assets.local(pid,cacheId,await scoped(m.root,file)):assets.localVersion(pid,cacheId,file,revision);});
    register('engineeringVersions',async(pid,eid,file)=>{store.engineering(pid,eid);return assets.versions(pid,engineeringCacheId(eid,file));});
    register('revealEngineeringAsset',async(pid,eid,file)=>{const m=store.engineering(pid,eid);validateRelative(file);const actual=await scoped(m.root,file);if(!(await fs.stat(actual)).isFile())throw Error('不是普通文件');shell.showItemInFolder(actual);});
    register('observedIndex',async pid=>{store.project(pid);return observed.read(pid);});
    register('observeText',async(pid,input)=>{const p=store.project(pid),r=parseObservedText(input);if(r.route.startsWith('item:')){const i=(await workspaces.load(pid)).items.find(x=>'item:'+x.id===r.route);if(!i?.attachment)throw Error('资料未登记');}else if(r.route.startsWith('engine-file:')){store.engineering(pid,r.route.split(':')[1]);}else {const fixed=parseFixedAssetRoute(r.route,p.repo);if(!fixed||!projectRepositories(p).includes(fixed.repo))throw Error('未关联仓库');}await observed.add(pid,r);});
    register('readAsset',async(pid,sha,file,repo,reverify)=>cacheOperation(()=>readProjectAsset(pid,sha,file,repo,reverify)),false);
    register('assetTree',async(pid,sha,repo)=>{
        const p=store.project(pid),actual=(repo??p.repo).toLowerCase();
        if(!projectRepositories(p).includes(actual))throw Error('仓库未关联到当前项目');
        return await localCommittedTree(p,actual,sha)??await assetTree(actual,sha);
    },false);
    register('copyText', async text => { if (typeof text !== 'string' || text.length > 1000000) throw new Error('复制内容超出限制'); clipboard.writeText(text); });
    register('importWorkspace', async pid => { const p = store.project(pid); const snapshot = await store.cached(pid); if (!p.repo || !snapshot) throw new Error('没有可导入的远端快照'); return workspaces.importSnapshot(pid, p.repo, snapshot, p.index, p.managementRef);
    });
    register('editOutputs',async(pid,expected,command)=>{
        const p=store.project(pid),w=await workspaces.load(pid),stored=w.projectView;
        if(JSON.stringify(stored?.value??null)!==JSON.stringify(expected))throw Error('项目认识已变化，请刷新后编辑');
        if(w.archived)throw Error('请先恢复项目');
        if(!p.repo){
            const next=editOutputs(stored?.value??initialOutputView(p,new Date().toISOString()),p,command,randomUUID);
            return workspaces.installView(pid,p,next.value,'local');
        }
        if(stored&&stored.origin!=='remote')throw Error('请先同步共享项目认识，再编辑产出；不会覆盖本地或历史认识');
        refuseLegacy(p.repo,p.managementRef);
        const auth=await credential();if(!auth)throw Error('保存到 GitHub 需要本机 GitHub CLI 已登录');
        const saved=await saveRemoteOutputs(p,expected,command,auth,randomUUID,async detail=>(await dialog.showMessageBox(win!,{type:'question',message:'提交主要产出到 GitHub？',detail,buttons:['取消','提交'],defaultId:0,cancelId:0})).response===1);
        if(!saved)return null;
        try{const snapshot=await store.sync(pid);if(!snapshot.projectView)throw Error('未读取项目认识');return await workspaces.installView(pid,p,snapshot.projectView,'remote');}
        catch{throw Error('GitHub 已确认产出保存，但项目同步失败。请同步项目取得已提交版本，不要重复保存。');}
    });
    register('importProjectView', async pid => {
        const project = store.project(pid);
        const selected = await dialog.showOpenDialog(win!, { title: '导入项目认识', properties: ['openFile'], filters: [{ name: '项目认识 JSON', extensions: ['json'] }] });
        if (selected.canceled) return workspaces.load(pid);
        const file = await fs.realpath(selected.filePaths[0]), stat = await fs.stat(file);
        if (!stat.isFile() || stat.size > 2000000 || !/\.json$/i.test(file)) throw new Error('请选择 2 MB 以内的项目认识 JSON');
        return workspaces.installView(pid, project, JSON.parse(await fs.readFile(file, 'utf8')), 'local');
    });
    register('openLink', async url => { if (typeof url !== 'string' || url.length > 2048 || !/^https?:\/\//i.test(url)) throw new Error('仅允许 HTTP(S) 链接'); const u = new URL(url); if (u.username || u.password) throw new Error('无效链接'); await shell.openExternal(u.href); });
    register('remoteBranches',async(repo)=>remoteBranches(repo),false);
    register('remoteFiles',async(repo,branch)=>remoteFiles(repo,branch),false);
    register('projects', async () => store.list());
    register('setRepositories',async(pid,rows)=>{
        const p=store.project(pid),checked=parseAssociatedRepositories(rows,p.repo,p.managementRef);
        const nextRepos=projectRepositories({...p,repositories:checked}),removed=projectRepositories(p).filter(repo=>!nextRepos.includes(repo));
        const w=await workspaces.load(pid);
        for(const repo of removed){
            const prefix='source:repo:'+encodeURIComponent(repo)+':';
            const used=referencesRepository(repo,w.projectView?.value,w.items.map(i=>i.source))||w.items.some(i=>i.references?.some(r=>r.route.startsWith(prefix)))||[...(w.workLinks||[]),...(w.pendingWorkLinks||[])].some(l=>l.route.startsWith(prefix))||await workspaces.historicalReference(pid,prefix,true);
            if(used)throw Error('仓库仍被研究或工作引用，请保留关联：'+repo);
        }
        const choice=await dialog.showMessageBox(win!,{type:'question',message:'保存项目关联仓库？',detail:checked.map(r=>r.name+' · '+r.repo+(r.branch?' / '+r.branch:'')).join('\n')||'不额外关联仓库。',buttons:['取消','保存关联'],defaultId:0,cancelId:0});
        return choice.response===1?store.setRepositories(pid,checked):store.list();
    });
    function associatedRemoteReader(pid:string,repo:string){
        const p=store.project(pid);
        if(typeof repo!=='string'||!projectRepositories(p).includes(repo.toLowerCase()))throw Error('仓库未关联到当前项目');
        return new GitHubRead(repo.toLowerCase(),githubFetch,credential);
    }
    register('remoteRepositoryHistory',async(pid,repo,sha,page)=>remoteRepositoryHistory(associatedRemoteReader(pid,repo),sha,page),false);
    register('remoteRepositoryCommit',async(pid,repo,sha,page)=>remoteRepositoryCommit(associatedRemoteReader(pid,repo),sha,page),false);
    register('repositoryHead',async(pid,repo,branch)=>{
        const p=store.project(pid);if(typeof repo!=='string'||!projectRepositories(p).includes(repo.toLowerCase()))throw Error('仓库未关联到当前项目');
        return head(repo.toLowerCase(),branch);
    },false);
    register('repairProjectIndex',async(pid,index)=>{
        const p=store.project(pid);if(!p.repo)throw Error('本地项目无共享入口');validateRelative(index);
        const observed=await remoteFiles(p.repo,p.managementRef);
        if(observed.truncated||!observed.files.some(f=>f.path===index))throw Error('尚未完整核对候选入口');
        await document(p.repo,observed.sha,index);
        const candidate=await management.verifyEntryChange(p,index,observed.sha);
        const result=await dialog.showMessageBox(win!,{type:'question',message:'修正现有项目的知识入口？',detail:p.repo+' / '+p.managementRef+'\n原入口：'+(p.index||'仓库根目录')+'\n新入口：'+index+'\n'+(candidate.journal?'已核对正式记录 '+candidate.journal.entries.length+' 条。':'已核对无正式记录，仍作为普通项目。')+'保留项目 ID、关联、历史资料，不修改远端。',buttons:['取消','修正并同步'],defaultId:0,cancelId:0});
        if(result.response!==1)return null;
        if(await head(p.repo,p.managementRef)!==observed.sha)throw Error('确认期间远端版本变化，请重新核对');
        await management.verifyEntryChange(p,index,observed.sha);
        const projects=await store.setIndex(pid,index,p.index),next=store.project(pid);
        const view=await withRelations(next,await management.read(next,true));
        try{const snapshot=await store.sync(pid);const workspace=await workspaces.importSnapshot(pid,next.repo,snapshot,next.index,next.managementRef);return {projects,workspace,snapshot,management:view};}
        catch(e){return {projects,workspace:await workspaces.load(pid),snapshot:null,management:view,error:'登记已修正，资料同步未完成；原资料保留：'+String(e)};}
    });
    register('setRemoteSources',async(pid,engines,receipts)=>store.setRemoteSources(pid,engines,receipts));
    register('addProject', async (name, repo, ref, index) => store.add(name, repo, ref, index));
    const engineeringDrafts=new Map<string,{token:string;root:string;eid?:string}>();
    register('chooseEngineering',async(pid,eid)=>{
        store.project(pid);
        const existing=eid?store.engineering(pid,eid):undefined;
        let root=existing?.root;
        if(!root){
            const selected=await dialog.showOpenDialog(win!,{title:'选择本地工程目录',properties:['openDirectory']});
            if(selected.canceled)return null;
            root=await fs.realpath(selected.filePaths[0]);
        }
        if(!(await fs.stat(root)).isDirectory())throw Error('请选择工程目录');
        const observed=await discoverEngineering(root),token=randomUUID();
        engineeringDrafts.set(pid,{token,root,eid});
        return {...observed,token};
    });
    const engineeringDraft=(pid:string,token:string)=>{store.project(pid);const draft=engineeringDrafts.get(pid);if(!draft||draft.token!==token)throw Error('请重新选择工程目录');return draft;};
    register('chooseEngineeringEntry',async(pid,token)=>{
        const draft=engineeringDraft(pid,token);
        const selected=await dialog.showOpenDialog(win!,{title:'选择 IDE 工程文件',defaultPath:draft.root,properties:['openFile'],filters:[{name:'IDE 工程',extensions:['uvprojx','uvproj','sln','slnx','code-workspace']}]});
        return selected.canceled?null:relativeEntry(draft.root,selected.filePaths[0]);
    });
    register('saveEngineering',async(pid,token,name,branch,entry)=>{
        const draft=engineeringDraft(pid,token);
        await checkEntry(draft.root,entry);
        const projects=draft.eid?await store.updateEngineering(pid,draft.eid,name,branch,entry):await store.associate(pid,name,draft.root,branch,entry);
        const id=draft.eid||projects.find(p=>p.id===pid)?.engines.find(e=>path.relative(e.root,draft.root)==='')?.id;
        if(!id)throw Error('未取得工程登记');
        engineeringDrafts.delete(pid);
        return {projects,engineeringId:id};
    });
    register('removeAssociation', async (pid, eid) => { const m = store.engineering(pid, eid),w=await workspaces.load(pid),prefix='engine-file:'+eid+':';if(w.items.some(i=>i.references?.some(r=>r.route.startsWith(prefix)))||[...(w.workLinks||[]),...(w.pendingWorkLinks||[])].some(l=>l.route.startsWith(prefix))||await workspaces.historicalReference(pid,prefix,true))throw Error('本地目录仍被研究、工作或历史记录引用，请保留关联'); const choice = await dialog.showMessageBox(win!, { type: 'question', message: '仅移除工程关联？', detail: m.root + '\n不会删除或修改任何文件。', buttons: ['取消', '移除关联'], defaultId: 0, cancelId: 0 }); return choice.response === 1 ? store.remove(pid, eid) : store.list(); });
    register('tree', async (pid, eid, relative) => tree(store.engineering(pid, eid).root, relative));
    register('read', async (pid, eid, file, version) => { if (!['working', 'head', 'candidate'].includes(version))
        throw new Error('未知文件版本'); const m = store.engineering(pid, eid); return version === 'working' ? readSource(m.root, file) : versionSource(m, file, version); });
    register('discoverSkills',async(pid,eid)=>discoverSkills(store.engineering(pid,eid).root),false);
    register('search',async(pid,eid,query)=>searchEngineering(store.engineering(pid,eid).root,query),false);
    register('repositoryAction',async(pid,eid,expected,action)=>{
        const m=store.engineering(pid,eid),prepared=await prepareRepositoryAction(m.root,expected,action,m.repo);
        const confirm=await dialog.showMessageBox(win!,{type:'question',message:prepared.description,detail:m.root+'\n'+(expected.branch||'分离 HEAD')+' · '+(expected.head||'尚无提交')+'\n仅对可信本地仓库操作；Git 原生 hooks、过滤器及签名配置可能运行。',buttons:['取消','执行 Git 操作'],defaultId:0,cancelId:0});
        if(confirm.response!==1)return null;
        const actual=store.engineering(pid,eid);
        if(actual.root!==m.root||actual.repo!==m.repo)throw Error('关联目录或仓库已变化，请刷新');
        return executeRepositoryAction(actual.root,expected,action,actual.repo);
    });
    register('localCommitLocation',async(pid,repo,sha)=>{const p=store.project(pid);if(typeof repo!=='string'||!projectRepositories(p).includes(repo.toLowerCase()))throw Error('仓库未关联到当前项目');return await localCommitLocation(p,repo.toLowerCase(),sha);},false);
    register('repositoryView',async(pid,eid)=>repositoryView(store.engineering(pid,eid).root),false);
    register('repositoryHistory',async(pid,eid,sha,offset)=>repositoryHistory(store.engineering(pid,eid).root,sha,offset),false);
    register('repositoryDiff',async(pid,eid,target)=>repositoryDiff(store.engineering(pid,eid).root,target),false);
    register('repositoryPatch',async(pid,eid,target,file)=>repositoryPatch(store.engineering(pid,eid).root,target,file),false);
    register('gitState', async (pid, eid) => state(store.engineering(pid, eid)));
    register('changes', async (pid, eid, target) => { if (!['working', 'candidate'].includes(target))
        throw new Error('未知比较类型'); return comparison(store.engineering(pid, eid), target); });
    register('fetch', async (pid, eid) => { const m = store.engineering(pid, eid); const choice = await dialog.showMessageBox(win!, { type: 'question', message: '获取远程候选？', detail: m.repo + ' / ' + m.candidateBranch + '\n只更新本地候选引用，不修改工作区或正式分支。', buttons: ['取消', '获取'], defaultId: 0, cancelId: 0 }); if (choice.response !== 1)
        return state(m); return fetchCandidate(m); });
    function requireOutsideProjectDirectories(parent:string){
        for(const root of [app.getPath('userData'),...store.list().flatMap(p=>p.engines.map(e=>e.root))]){
            const rel=path.relative(path.resolve(root),parent);
            if(!rel||(!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep)))throw Error('请选择现有工作目录及项目数据目录之外的位置');
        }
    }
    async function registerCheckout(pid:string,name:string,root:string,entry=''){
        try{
            const projects=await store.associate(pid,name.slice(0,120),root,'',entry);
            const e=projects.find(p=>p.id===pid)?.engines.find(e=>path.relative(e.root,root)==='');
            if(!e)throw Error('未取得目录登记');
            return {projects,engineeringId:e.id,root};
        }catch(e){throw Error('目录已经建立：'+root+'，登记失败：'+String(e));}
    }
    register('cloneRepository',async(pid,repo,branch)=>{
        const p=store.project(pid);
        if(typeof repo!=='string'||!projectRepositories(p).includes(repo.toLowerCase()))throw Error('仓库未关联到当前项目');
        const picked=await dialog.showOpenDialog(win!,{title:'选择克隆目标的父目录',properties:['openDirectory','createDirectory']});
        if(picked.canceled)return null;
        const parent=await fs.realpath(picked.filePaths[0]);requireOutsideProjectDirectories(parent);
        const plan=await planClone(parent,repo,branch);
        const choice=await dialog.showMessageBox(win!,{type:'question',message:'克隆 Git 仓库？',detail:repo+'\n'+(branch||'远端默认分支')+'\n'+plan.dest+'\n仅对可信仓库操作；不覆盖现有目录，不下载子模块或 LFS 大文件。',buttons:['取消','克隆'],defaultId:0,cancelId:0});
        if(choice.response!==1)return null;
        if(!projectRepositories(store.project(pid)).includes(repo.toLowerCase()))throw Error('仓库关联已变化');
        requireOutsideProjectDirectories(parent);
        return registerCheckout(pid,repo.split('/')[1],await cloneRepository(parent,repo,branch));
    });
    register('prepareFixedWorktree',async(pid,eid,target)=>{
        const engine=store.engineering(pid,eid);
        if(!/^[a-f0-9]{40}$/.test(target))throw Error('需要确切提交');
        const picked=await dialog.showOpenDialog(win!,{title:'选择独立工作树存放位置',properties:['openDirectory','createDirectory']});
        if(picked.canceled)return null;
        const parent=await fs.realpath(picked.filePaths[0]);requireOutsideProjectDirectories(parent);
        const choice=await dialog.showMessageBox(win!,{type:'question',message:'建立独立工作树？',detail:engine.name+'\n'+target+'\n不修改日常工作区、分支或暂存区；新目录为 detached HEAD，不运行外部过滤器。',buttons:['取消','建立'],defaultId:0,cancelId:0});
        if(choice.response!==1)return null;
        requireOutsideProjectDirectories(parent);
        const actual=store.engineering(pid,eid);if(actual.root!==engine.root)throw Error('工作目录已变化');
        const result=await prepareFixedWorktree(actual,parent,target,git);
        return registerCheckout(pid,engine.name+' · '+target.slice(0,10),result.root);
    });
    register('prepareCandidate',async(pid,eid,target)=>{
        const engine=store.engineering(pid,eid);
        if(!/^[a-f0-9]{40}$/.test(target))throw Error('需要固定候选提交');
        const picked=await dialog.showOpenDialog(win!,{title:'选择验证工程存放位置（将创建独立目录）',properties:['openDirectory','createDirectory']});
        if(picked.canceled)return null;
        const parent=await fs.realpath(picked.filePaths[0]);
        for(const root of [app.getPath('userData'),...store.list().flatMap(p=>p.engines.map(e=>e.root))]){
            const rel=path.relative(path.resolve(root),parent);
            if(!rel||(!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep)))throw Error('请选择现有工程及项目数据目录之外的位置');
        }
        const choice=await dialog.showMessageBox(win!,{type:'question',message:'准备独立验证工程？',detail:engine.name+'\n候选：'+target+'\n不会覆盖日常源码、索引或分支；会增加 Git 工作树登记。不自动下载 LFS、子模块或执行构建。',buttons:['取消','准备工程'],defaultId:0,cancelId:0});
        if(choice.response!==1)return null;
        const result=await prepareCandidateWorktree(engine,parent,target,git);
        let entry='';
        if(engine.entry){try{const actual=await scoped(result.root,engine.entry);if((await fs.stat(actual)).isFile())entry=engine.entry;}catch{/* no IDE entry in this version */}}
        try{
            const projects=await store.associate(pid,(engine.name+' · 验证 '+target.slice(0,10)).slice(0,120),result.root,'',entry);
            const e=projects.find(p=>p.id===pid)?.engines.find(e=>path.relative(e.root,result.root)==='');
            if(!e)throw Error('未取得验证工程登记');
            return {projects,engineeringId:e.id,sha:result.sha,root:result.root};
        }catch(e){throw Error('候选已经检出至 '+result.root+'，登记失败：'+String(e));}
    });
    register('apply', async (pid, eid, base, target) => { const m = store.engineering(pid, eid); const c = await comparison(m, 'candidate'); if (!c.canApply || c.base !== base || c.target !== target)
        throw new Error('候选或工作区已变化'); const choice = await dialog.showMessageBox(win!, { type: 'warning', message: '将候选差异写入本地工作区？', detail: `${m.root}\n${base.slice(0, 12)} → ${target.slice(0, 12)}\n${c.changes.length} 个文件；不会暂存、提交、合并或推送。请先关闭正在修改该工程的工具。`, buttons: ['取消', '应用到工作区'], defaultId: 0, cancelId: 0 }); return choice.response === 1 ? applyCandidate(m, base, target) : state(m); });
    register('open', async (pid, eid, entry) => { const m = store.engineering(pid, eid); const p = await scoped(m.root, entry ? m.entry : ''); if (entry && !/\.(uvprojx|uvproj|sln|slnx|code-workspace)$/i.test(p))
        throw new Error('只允许已登记的 IDE 工程文件；其他项目请打开目录'); const err = await shell.openPath(p); if (err)
        throw new Error(err); });
    register('snapshot', async (pid, refresh) => cacheOperation(()=>refresh ? store.sync(pid) : store.cached(pid)), false);
    register('issueDiscussion', async (pid, itemId) => {
        const p=store.project(pid), item=(await workspaces.load(pid)).items.find(i=>i.id===itemId);
        if(!p.repo||!item||item.kind!=='work')throw new Error('工作未关联共享 Issue');
        const prefix='https://github.com/'+p.repo+'/issues/';
        const url=item.sharedIssue?.url||item.source||'';
        const n=url.startsWith(prefix)?Number(url.slice(prefix.length)):0;
        if(!Number.isSafeInteger(n)||n<1||url!==prefix+n||(!item.sharedIssue&&item.sourceKey!==p.repo+':issue:'+n))throw new Error('工作未关联有效 Issue');
        return issueDiscussion(p.repo,n);
    }, false);
    register('document', async (pid, sha, file) => { const repo = store.project(pid).repo; return documents.read(repo, sha, file, () => document(repo, sha, file)); });
    Menu.setApplicationMenu(Menu.buildFromTemplate([
        {label:'文件',submenu:[{label:'返回只读接手',click:()=>{if(win?.webContents.getURL()===origin+'/index.html')void win.loadURL(origin+'/read.html').catch(()=>{});}},{label:'关闭窗口',role:'close'},{label:'退出',role:'quit'}]},
        {label:'编辑',submenu:[{label:'撤销',role:'undo'},{label:'重做',role:'redo'},{type:'separator'},{label:'剪切',role:'cut'},{label:'复制',role:'copy'},{label:'粘贴',role:'paste'},{label:'全选',role:'selectAll'}]},
        {label:'视图',submenu:[{label:'实际大小',role:'resetZoom'},{label:'放大',role:'zoomIn'},{label:'缩小',role:'zoomOut'},{label:'全屏',role:'togglefullscreen'}]},
        {label:'窗口',submenu:[{label:'最小化',role:'minimize'}]}
    ]));
    win = new BrowserWindow({ title: 'Project-AI-Sys · '+app.getPath('userData'), width: 1440, height: 900, minWidth: 960, minHeight: 620, backgroundColor: '#f6f7fa', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, webviewTag: false } });
    win.on('page-title-updated', e=>e.preventDefault());
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-prevent-unload', e=>{if(!win)return;const choice=dialog.showMessageBoxSync(win,{type:'warning',message:'仍有未保存的编辑或正在处理的操作。',detail:'建议返回应用保存或等待当前操作结束。强制退出可能丢失未保存的内容。',buttons:['返回应用','仍然退出'],defaultId:0,cancelId:0});if(choice===1)e.preventDefault();});
    win.webContents.on('will-navigate', e => e.preventDefault());
    win.webContents.on('will-frame-navigate',e=>{if(e.isMainFrame||![origin+'/diagram.html','about:blank','about:srcdoc'].includes(e.url))e.preventDefault();});
    win.webContents.on('will-attach-webview', e => e.preventDefault());
    win.on('closed', () => { win = null; });
    win.maximize();
    registerRead(win,origin);
    await win.loadURL(origin + '/read.html');
}
try {
    const profile = selectProfile(app.getPath('appData'), process.argv);
    app.setPath('userData', profile.root);
    app.setPath('sessionData', profile.root);
    if(app.getPath('userData')!==profile.root||app.getPath('sessionData')!==profile.root)throw Error('无法确认实际数据路径，已停止启动');
    console.info('[Project-AI-Sys] userData: '+profile.root);
    if (!app.requestSingleInstanceLock()) app.quit();
    else {
        app.on('second-instance', () => { win?.focus(); });
        app.whenReady().then(init).catch(e => { dialog.showErrorBox('启动失败', String(e)); app.quit(); });
        app.on('window-all-closed', () => app.quit());
    }
} catch(e) {
    dialog.showErrorBox('数据目录错误',String(e));
    app.exit(1);
}
