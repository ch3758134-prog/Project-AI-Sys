import type { ReadAsset } from '../main/asset-read.ts';
import type { Chats, ChatCommand } from './chat-routing.ts';
import type { Command } from './management.ts';
import type { ManagementView } from '../main/management-store.ts';
import type { PlanCommand } from './local-plan.ts';
import type { PlanObservation } from './plan-observation.ts';
import type { ProjectStructure } from './project-structure.ts';
import type { ProjectView } from './project-view.ts';
import type { Workspace, ItemInput } from './workspace.ts';
export type Engineering = {
    id: string;
    name: string;
    root: string;
    candidateBranch: string;
    entry: string;
    repo: string;
};
export type Project = {
    id: string;
    name: string;
    repo: string;
    managementRef: string;
    index: string;
    engines: Engineering[];
    remoteEngines: {
        name: string;
        branch: string;
        entry: string;
    }[];
    receipts: {
        name: string;
        branch: string;
        path: string;
        engineeringBranch: string;
    }[];
};
export type FileItem = {
    name: string;
    path: string;
    kind: 'dir' | 'file' | 'link';
};
export type Source = {
    path: string;
    text: string;
    encoding: string;
    eol: string;
    size: number;
    warnings: string[];
};
export type GitState = {
    branch: string;
    head: string;
    origin: string;
    changes: string;
    history: string;
    dirty: boolean;
    candidate: string | null;
    comparison: string;
    mergeBase: string | null;
};
export type Change = {
    status: string;
    path: string;
    oldPath?: string;
};
export type Comparison = {
    base: string;
    target: string;
    changes: Change[];
    canApply: boolean;
    reason: string;
};
export type RemoteSnapshot = {
    at: string;
    managementSha: string;
    status: string;
    statusPath?: string;
    structure?: ProjectStructure;
    plan?: PlanObservation;
    index: string;
    issueCoverage?: 'complete'|'partial'|'unknown';
    issues: {
        number: number;
        title: string;
        body: string;
        state: string;
        assignees?: string[];
    }[];
    engines: {
        name: string;
        branch: string;
        entry: string;
        sha: string;
        readme: string;
        message: string;
        error?: string;
    }[];
    receipts: {
        name: string;
        head: string;
        codeRef: string | null;
        summary: string;
        next: string;
        sequence: number | null;
        aligned: boolean | null;
        worker?:string;assignment?:string;epoch?:number;revision?:number;state?:string;recordedAt?:string;artifactPaths?:string[];
        error?: string;
    }[];
    documents?: { path: string; title: string; text: string }[];
    files?: {path:string;size:number}[];
    filesTruncated?: boolean;
    errors: string[];
    projectView?: ProjectView;
};
export type IssueDiscussion = { observedAt:string; truncated:boolean; comments:{id:number;author:string;body:string;createdAt:string;updatedAt:string;url:string}[] };
export interface Bridge {
    backupProfile(): Promise<{path:string;files:number;bytes:number}|null>;
    restoreProfile(): Promise<{path:string;files:number;bytes:number}|null>;
    chatsRead(pid:string):Promise<Chats>;
    chatsChange(pid:string,revision:number,command:ChatCommand):Promise<Chats>;
    openChat(url:string):Promise<void>;
    projects(): Promise<Project[]>;
    workspace(pid: string): Promise<Workspace>;
    managementRetry(pid:string):Promise<ManagementView>;
    managementRead(pid:string,refresh:boolean):Promise<ManagementView>;
    startLocalProject(pid:string,setup:import('./local-batch.ts').LocalProjectSetup):Promise<ManagementView>;
    managementChange(pid:string,revision:number,token:string|undefined,command:Command,links?:Omit<import('./work-context.ts').WorkLink,'workId'>[],compound?:import('./local-batch.ts').LocalCompound):Promise<ManagementView>;
    manageLocalPlan(pid:string,revision:number,command:PlanCommand):Promise<Workspace>;
    updateWorkspace(pid: string, description: string, archived: boolean): Promise<Workspace>;
    saveItem(pid: string, input: ItemInput): Promise<Workspace>;
    deleteItem(pid: string, itemId: string): Promise<Workspace>;
    linkFormalWork(pid:string,command:import('./work-context.ts').LinkCommand):Promise<Workspace>;
    resolvePendingLinks(pid:string,command:import('./pending-context.ts').PendingResolution):Promise<{workspace:Workspace;management:ManagementView}>;
    associateWork(pid:string,itemId:string,areaId:string,topicId:string):Promise<Workspace>;
    importLocalText(pid: string): Promise<Workspace>;
    importWorkspace(pid: string): Promise<Workspace>;
    importProjectView(pid: string): Promise<Workspace>;
    openLink(url: string): Promise<void>;
    copyText(text: string): Promise<void>;
    openAttachment(pid: string, id: string): Promise<void>;
    readAttachment(pid: string, id: string, revision?:string): Promise<ReadAsset>;
    attachmentVersions(pid:string,id:string):Promise<string[]>;
    readRecordRevision(pid:string,id:string,revision:string):Promise<import('../main/record-history.ts').RecordRevision>;
    readEngineeringAsset(pid:string,eid:string,file:string,revision?:string):Promise<ReadAsset>;
    engineeringVersions(pid:string,eid:string,file:string):Promise<string[]>;
    revealEngineeringAsset(pid:string,eid:string,file:string):Promise<void>;
    readAsset(pid: string, sha: string, path: string): Promise<ReadAsset>;
    assetTree(pid:string,sha:string):Promise<{files:{path:string;size:number}[];truncated:boolean}>;
    setRemoteSources(pid:string,engines:Project['remoteEngines'],receipts:Project['receipts']):Promise<Project[]>;
    addProject(name: string, repo: string, managementRef: string, index: string): Promise<Project[]>;
    associate(pid: string, name: string, candidateBranch: string, entry: string): Promise<Project[]>;
    removeAssociation(pid: string, eid: string): Promise<Project[]>;
    tree(pid: string, eid: string, relative: string): Promise<FileItem[]>;
    read(pid: string, eid: string, path: string, version: 'working' | 'head' | 'candidate'): Promise<Source>;
    search(pid: string, eid: string, query: string): Promise<{
        path: string;
        line: number;
        text: string;
    }[]>;
    gitState(pid: string, eid: string): Promise<GitState>;
    changes(pid: string, eid: string, target: 'working' | 'candidate'): Promise<Comparison>;
    fetch(pid: string, eid: string): Promise<GitState>;
    prepareCandidate(pid:string,eid:string,target:string):Promise<{projects:Project[];engineeringId:string;sha:string;root:string}|null>;
    apply(pid: string, eid: string, base: string, target: string): Promise<GitState>;
    open(pid: string, eid: string, entry: boolean): Promise<void>;
    snapshot(pid: string, refresh: boolean): Promise<RemoteSnapshot | null>;
    document(pid: string, sha: string, path: string): Promise<Source>;
    issueDiscussion(pid:string, itemId:string):Promise<IssueDiscussion>;
}
