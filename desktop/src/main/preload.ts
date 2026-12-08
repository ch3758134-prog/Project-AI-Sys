import { contextBridge, ipcRenderer } from 'electron';
import type { Bridge } from '../shared/types.ts';
const methods = ['chatsRead','chatsChange','openChat','workspace', 'managementRetry', 'managementRead', 'managementChange', 'manageLocalPlan', 'updateWorkspace', 'saveItem', 'deleteItem', 'associateWork', 'linkFormalWork', 'importLocalText', 'importWorkspace', 'importProjectView', 'openLink', 'copyText', 'openAttachment', 'readAttachment', 'readRecordRevision', 'attachmentVersions', 'readEngineeringAsset', 'engineeringVersions', 'revealEngineeringAsset', 'readAsset', 'assetTree', 'projects', 'addProject', 'setRemoteSources', 'associate', 'removeAssociation', 'tree', 'read', 'search', 'gitState', 'changes', 'fetch', 'apply', 'open', 'snapshot', 'document', 'issueDiscussion'] as const;
const api = Object.fromEntries(methods.map(name => [name, (...args: unknown[]) => ipcRenderer.invoke('pais:' + name, ...args)])) as unknown as Bridge;
contextBridge.exposeInMainWorld('pais', api);
