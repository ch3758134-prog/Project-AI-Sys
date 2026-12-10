/** Native Git observations; no business acceptance or remote freshness is inferred. */
export type RepositoryRef={name:string;sha:string;kind:'branch'|'remote'|'tag'};
export type RepositoryChange={index:string;working:string;path:string};
export type RepositoryView={head:string|null;branch:string;refs:RepositoryRef[];refsLimited:boolean;changes:RepositoryChange[];observedAt:string};
export type RepositoryCommit={sha:string;parents:string[];author:string;date:string;subject:string};
export type RepositoryHistory={commits:RepositoryCommit[];more:boolean};
export type RepositoryDiffTarget={kind:'commits';base:string|null;target:string}|{kind:'staged'|'working'};
export type RepositoryDiff={target:RepositoryDiffTarget;files:{status:string;path:string}[]};
