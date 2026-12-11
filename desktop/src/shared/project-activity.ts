/** Read-only activity targets, scoped to explicitly registered project repositories. */
export type ActivityProject={repo:string;managementRef:string;remoteEngines:readonly {name:string;branch:string}[];repositories?:readonly {repo:string;name:string;branch:string}[]};
export type RemoteActivityTarget={repo:string;branch:string;name:string};
export type RemoteReviewRequest={repo:string;branch:string;sha:string;sequence:number};
export function remoteActivityTargets(project:ActivityProject):RemoteActivityTarget[]{
 const targets:RemoteActivityTarget[]=[],seen=new Set<string>();
 function add(repo:string,branch:string,name:string){
  repo=repo.toLowerCase();
  if(!/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/.test(repo)||!branch)return;
  const key=repo+'\0'+branch;
  if(seen.has(key))return;
  seen.add(key);targets.push({repo,branch,name});
 }
 add(project.repo,project.managementRef,'项目管理仓库');
 for(const r of project.remoteEngines)add(project.repo,r.branch,r.name);
 for(const r of project.repositories||[])add(r.repo,r.branch,r.name);
 return targets;
}
export function isExactCommit(sha:string):boolean{return /^[a-f0-9]{40}$/.test(sha);}
