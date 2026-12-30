import { contextBridge, ipcRenderer } from 'electron';
import type { Bridge } from '../shared/types.ts';
const methods = ['profileUsage','backupProfile','restoreProfile','chatsRead','chatsChange','openChat','workspace', 'managementRetry', 'managementRead', 'startLocalProject', 'managementChange', 'manageLocalPlan', 'updateWorkspace', 'saveItem', 'deleteItem', 'associateWork', 'linkFormalWork', 'resolvePendingLinks', 'importLocalText', 'importWorkspace', 'importProjectView', 'editOutputs', 'openLink', 'copyText', 'openAttachment', 'readAttachment', 'readAttachmentImage', 'readRecordRevision', 'attachmentVersions', 'readEngineeringAsset', 'engineeringVersions', 'revealEngineeringAsset', 'readAsset', 'observedIndex', 'observeText', 'assetTree', 'remoteBranches', 'remoteFiles', 'projects', 'addProject', 'repairProjectIndex', 'setRepositories', 'repositoryHead', 'remoteRepositoryHistory', 'remoteRepositoryCommit', 'setRemoteSources', 'chooseEngineering', 'chooseEngineeringEntry', 'saveEngineering', 'removeAssociation', 'tree', 'read', 'search', 'discoverSkills', 'repositoryAction', 'localCommitLocation', 'repositoryView', 'repositoryHistory', 'repositoryDiff', 'repositoryPatch', 'gitState', 'changes', 'fetch', 'cloneRepository', 'prepareFixedWorktree', 'prepareCandidate', 'apply', 'open', 'snapshot', 'document', 'issueDiscussion'] as const;
const api = Object.fromEntries(methods.map(name => [name, (...args: unknown[]) => ipcRenderer.invoke('pais:' + name, ...args)])) as unknown as Bridge;
if(location.href==='pais://workbench/index.html') contextBridge.exposeInMainWorld('pais', api);
if(location.href==='pais://workbench/read.html'){
  const calls=['sync','local','delivery','readDoc','recent','pick','lookup','reopen','remember','forget','legacy'];
  contextBridge.exposeInMainWorld('intake',Object.fromEntries(calls.map(name=>[name,(arg?:unknown)=>ipcRenderer.invoke('desktop:read',name,arg)])));
}
if(location.href==='pais://workbench/sync.html'){
  contextBridge.exposeInMainWorld('managed',{run:(action:string)=>ipcRenderer.invoke('desktop:managed',action)});
}
