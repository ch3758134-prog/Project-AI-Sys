/** Local association only; not shared authority or a replacement for native Git configuration. */
export type AssociatedRepository={repo:string;name:string;branch:string};
export function associatedRepositoryKey(row:Pick<AssociatedRepository,'repo'|'branch'>):string{return row.repo.toLowerCase()+'\0'+row.branch;}
export function parseAssociatedRepositories(input:unknown,managementRepo='',managementRef=''):AssociatedRepository[]{
 if(input===undefined)return [];
 if(!Array.isArray(input)||input.length>100)throw Error('关联仓库列表无效');
 const seen=new Set(managementRepo? [associatedRepositoryKey({repo:managementRepo,branch:managementRef})]:[]);
 return input.map(x=>{
  if(!x||typeof x!=='object'||typeof x.repo!=='string'||typeof x.name!=='string'||typeof x.branch!=='string')throw Error('关联仓库字段无效');
  const repo:string=x.repo.trim().toLowerCase(),name:string=x.name.trim(),branch:string=x.branch;
  const key=associatedRepositoryKey({repo,branch});
  if(!/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/.test(repo)||repo.split('/').some(s=>s==='.'||s==='..')||!name||name.length>120||seen.has(key))throw Error('仓库或分支引用无效或重复');
  if(branch&&(!/^[A-Za-z0-9][A-Za-z0-9_./-]{0,180}$/.test(branch)||branch.includes('..')||branch.split('/').some(s=>!s||s.startsWith('.')||s.endsWith('.')||s.endsWith('.lock'))))throw Error('分支名称无效');
  if(repo===managementRepo.toLowerCase()&&!branch)throw Error('管理仓库的其他分支必须明确指定');
  seen.add(key);return {repo,name,branch};
 });
}
export function preserveRepositoryAssociation(rows:readonly AssociatedRepository[]|undefined,managementRepo:string,repo:string,name:string,managementRef=''):AssociatedRepository[]{
 const old=parseAssociatedRepositories(rows,managementRepo,managementRef),key=repo.toLowerCase();
 if(!key||key===managementRepo.toLowerCase()||old.some(r=>r.repo===key))return old;
 return parseAssociatedRepositories([...old,{repo:key,name,branch:''}],managementRepo,managementRef);
}

/** An explicitly referenced GitHub repository is still in use, even when its format is not previewable. */
export function referencesRepository(repo:string,view:{sources:readonly {url?:string}[];basis:readonly {repo?:string}[]}|undefined,urls:readonly (string|undefined)[]=[]):boolean{
 const key=repo.toLowerCase();
 if(view?.basis.some(b=>b.repo?.toLowerCase()===key))return true;
 return [...(view?.sources.map(s=>s.url)||[]),...urls].some(url=>{
  if(!url)return false;
  try{const u=new URL(url);return ['https:','http:'].includes(u.protocol)&&u.hostname.toLowerCase()==='github.com'&&u.pathname.split('/').slice(1,3).map(decodeURIComponent).join('/').toLowerCase()===key;}catch{return false;}
 });
}
