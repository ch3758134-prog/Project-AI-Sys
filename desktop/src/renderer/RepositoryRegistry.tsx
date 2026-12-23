import {useEffect,useState,useRef} from 'react';
import {projectRepositories} from '../shared/asset-format.ts';
import type {RemoteReviewRequest} from '../shared/project-activity.ts';
import type {Project} from '../shared/types.ts';
import {associatedRepositoryKey} from '../shared/associated-repositories.ts';
import type {AssociatedRepository} from '../shared/associated-repositories.ts';
import {repositoryName,BranchChoice,useBranches} from './ResourcePicker';
import {RemoteRepositoryHistory} from './RemoteRepositoryHistory';

import type {CommitReviewContext} from '../shared/commit-review.ts';
export function RepositoryRegistry({project,changed,openVersion,openFile,openLocal,associate,continueReview,review}:{project:Project;changed:(p:Project[])=>void;openVersion:(repo:string,sha:string)=>void;openFile:(repo:string,sha:string,file:string)=>void;openLocal:(id:string)=>void;associate:()=>void;continueReview:(context:CommitReviewContext)=>void;review?:RemoteReviewRequest}){
 const api=window.pais;
 const [draft,setDraft]=useState<AssociatedRepository|null>(null),[oldKey,setOldKey]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [remoteHistory,setRemoteHistory]=useState<{repo:string;branch:string;sha?:string;sequence?:number}>();
 const consumed=useRef(0);
 useEffect(()=>{if(!review||consumed.current===review.sequence||!projectRepositories(project).includes(review.repo))return;consumed.current=review.sequence;setRemoteHistory(review);},[review,project]);
 const rows=project.repositories||[];
 const repo=draft?repositoryName(draft.repo):'';
 const branches=useBranches(repo);
 function edit(r?:AssociatedRepository){setError('');setOldKey(r?associatedRepositoryKey(r):'');setDraft(r?{...r}:{repo:'',name:'',branch:''});}
 async function save(list:AssociatedRepository[]){setBusy(true);setError('');try{changed(await api.setRepositories(project.id,list));setDraft(null);}catch(e){setError(String(e));}finally{setBusy(false);}}
 async function clone(repo:string,branch:string){setBusy(true);setError('');try{const result=await api.cloneRepository(project.id,repo,branch);if(result){changed(result.projects);openLocal(result.engineeringId);}}catch(e){setError(String(e));}finally{setBusy(false);}}
 async function browse(repo:string,branch:string){setBusy(true);setError('');try{openVersion(repo,await api.repositoryHead(project.id,repo,branch));}catch(e){setError(String(e));}finally{setBusy(false);}}
 const visible=[...(project.repo?[{repo:project.repo,name:'项目管理仓库',branch:project.managementRef,management:true}]:[]),...rows.map(r=>({...r,management:false})),...project.engines.filter(e=>e.repo&&e.repo.toLowerCase()!==project.repo.toLowerCase()&&!rows.some(r=>r.repo.toLowerCase()===e.repo.toLowerCase())).filter((e,i,all)=>all.findIndex(a=>a.repo.toLowerCase()===e.repo.toLowerCase())===i).map(e=>({repo:e.repo,name:e.name,branch:'',management:false}))];
 if(remoteHistory&&projectRepositories(project).includes(remoteHistory.repo.toLowerCase()))return <RemoteRepositoryHistory key={remoteHistory.repo+'@'+remoteHistory.branch+'@'+(remoteHistory.sha||'branch')+'@'+(remoteHistory.sequence||0)} pid={project.id} repo={remoteHistory.repo} initialBranch={remoteHistory.branch} initialHead={remoteHistory.sha} back={()=>setRemoteHistory(undefined)} openVersion={openVersion} openFile={openFile} continueReview={continueReview}/>;
 return <div className="v6-content repository-registry"><div className="v6-heading"><h1>项目仓库</h1><div className="v6-links"><button disabled={busy} onClick={()=>edit()}>＋ 关联仓库</button><button disabled={busy} onClick={associate}>关联本地目录</button></div></div>
 {error&&<p className="inline-error">{error}</p>}
 {visible.map((r,index)=>{const firstForRepo=visible.findIndex(x=>x.repo.toLowerCase()===r.repo.toLowerCase())===index;return <section className="v6-section" key={r.repo.toLowerCase()+'@'+r.branch}><div className="v6-section-head"><h3>{r.name}</h3><div className="v6-links"><button disabled={busy} onClick={()=>void api.openLink('https://github.com/'+r.repo).catch(e=>setError(String(e)))}>打开 GitHub ↗</button><button disabled={busy} onClick={()=>setRemoteHistory({repo:r.repo,branch:r.branch})}>提交历史</button><button disabled={busy} onClick={()=>void clone(r.repo,r.branch)}>克隆到本地</button>{r.branch&&<button disabled={busy} onClick={()=>void browse(r.repo,r.branch)}>读取分支版本</button>}{!r.management&&<button disabled={busy} onClick={()=>edit(r)}>设置</button>}{!r.management&&rows.some(x=>associatedRepositoryKey(x)===associatedRepositoryKey(r))&&<button disabled={busy} onClick={()=>void save(rows.filter(x=>associatedRepositoryKey(x)!==associatedRepositoryKey(r)))}>解除此分支关联</button>}</div></div><p className="repo-registry-path">{r.repo}{r.branch?' · '+r.branch:''}</p>{firstForRepo&&project.engines.filter(e=>e.repo.toLowerCase()===r.repo.toLowerCase()).map(e=><div className="v6-line" key={e.id}><button onClick={()=>openLocal(e.id)}>{e.name} · 本地版本 ›</button><small title={e.root}>{e.root}</small></div>)}{firstForRepo&&!project.engines.some(e=>e.repo.toLowerCase()===r.repo.toLowerCase())&&<small>尚未关联本地工作目录</small>}</section>;})}
 {!visible.length&&<p className="muted">关联已有 GitHub 仓库，或选择本地 Git 工作目录。</p>}
 {draft&&<div className="overlay"><form className="modal" onSubmit={e=>{e.preventDefault();const next=oldKey?rows.filter(r=>associatedRepositoryKey(r)!==oldKey):rows;void save([...next,{...draft,repo,name:draft.name.trim()||repo}]);}}><h2>{oldKey?'设置仓库或分支':'关联仓库或分支'}</h2><label>GitHub 仓库<input value={draft.repo} readOnly={!!oldKey} onChange={e=>setDraft({...draft,repo:e.target.value,branch:''})} required placeholder="owner/repository 或仓库地址"/></label><label>显示名称<input value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} placeholder="默认使用仓库名称"/></label><BranchChoice label="观测分支（可选）" value={draft.branch} branches={branches.result} change={branch=>setDraft({...draft,branch})}/>{branches.busy&&<small>正在读取分支…</small>}{branches.error&&<small>无法取得分支，仍可保存仓库关联。<button type="button" onClick={branches.retry}>重试</button></small>}<div className="actions"><button type="button" disabled={busy} onClick={()=>setDraft(null)}>取消</button><button className="primary" disabled={busy||!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)}>保存</button></div></form></div>}
 </div>;
}
