/** Native Git observations; no business acceptance or remote freshness is inferred. */
export type RepositoryRef={name:string;sha:string;kind:'branch'|'remote'|'tag'};
export type RepositoryChange={index:string;working:string;path:string};
export type RepositoryTracking={ref:string;ahead:number;behind:number};
export type RepositoryWorktree={path:string;head:string|null;branch:string;detached:boolean;bare:boolean;locked:boolean;prunable:boolean;workingTree:'clean'|'dirty'|'unknown';changeCount:number|null;tracking?:RepositoryTracking};
export type RepositoryView={worktrees:RepositoryWorktree[];head:string|null;branch:string;refs:RepositoryRef[];refsLimited:boolean;changes:RepositoryChange[];indexToken:string;tracking?:RepositoryTracking;observedAt:string};
export type RepositoryCommit={sha:string;parents:string[];author:string;date:string;subject:string};
export type RepositoryHistory={commits:RepositoryCommit[];more:boolean};
export type RepositoryDiffTarget={kind:'commits';base:string|null;target:string}|{kind:'staged'|'working'};
export type RepositoryDiff={target:RepositoryDiffTarget;files:{status:string;path:string}[]};
export type RepositoryExpectation=Pick<RepositoryView,'head'|'branch'|'indexToken'>;
export type RepositoryAction={kind:'stage'|'unstage';path:string}|{kind:'stageMany'|'unstageMany';paths:string[]}|{kind:'commit';message:string}|{kind:'branch'|'tag'|'switch';name:string;target:string}|{kind:'fetch'}|{kind:'fastForward';name:string;target:string}|{kind:'push';name:string;target:string};

/** A fixed GitHub commit observation; server-provided patches may be absent or partial. */
export type RemoteCommitFile={path:string;previousPath?:string;status:string;additions:number;deletions:number;openable:boolean;previousOpenable:boolean;patch?:string;patchLimited:boolean};
export type RemoteCommitDetail={commit:RepositoryCommit;message:string;files:RemoteCommitFile[];more:boolean;limited:boolean};

/** Porcelain reports an untracked directory with a trailing slash (often an embedded repository). */
export function untrackedDirectory(c:RepositoryChange):boolean{return c.index==='?'&&c.working==='?'&&c.path.endsWith('/');}
