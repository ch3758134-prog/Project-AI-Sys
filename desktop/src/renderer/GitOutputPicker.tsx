import {useEffect,useState} from 'react';
import type {Project} from '../shared/types.ts';
import {projectRepositories,projectGitObject} from '../shared/asset-format.ts';
import {BranchChoice,useBranches} from './ResourcePicker';

export function GitOutputPicker({project,disabled,add}:{project:Project;disabled:boolean;add:(source:{title:string;url:string})=>void}){
 const repos=projectRepositories(project);
 const [open,setOpen]=useState(false),[repo,setRepo]=useState(''),[branch,setBranch]=useState(''),[local,setLocal]=useState(''),[tree,setTree]=useState<Awaited<ReturnType<typeof window.pais.remoteFiles>>>(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[query,setQuery]=useState(''),[reload,setReload]=useState(0);
 const branches=useBranches(open&&!local?repo:'');
 useEffect(()=>{if(open&&!local&&!branch&&branches.result?.preferredBranch)setBranch(branches.result.preferredBranch);},[open,local,branch,branches.result]);
 useEffect(()=>{let live=true;setTree(undefined);setError('');setBusy(false);if(!open||!repo||!local&&!branch)return;
  setBusy(true);
  async function load(){if(!local)return window.pais.remoteFiles(repo,branch);const v=await window.pais.repositoryView(project.id,local);if(!v.head)throw Error('本地目录尚无提交');if(!await window.pais.localCommitLocation(project.id,repo,v.head))throw Error('无法核对本地仓库与确切提交');return {...await window.pais.assetTree(project.id,v.head,repo),sha:v.head};}
  void load().then(value=>{if(live)setTree(value);}).catch(e=>{if(live)setError(String(e));}).finally(()=>{if(live)setBusy(false);});
  return()=>{live=false;};
 },[open,repo,branch,local,project.id,reload]);
 function choose(kind:'blob'|'tree'|'commit',path=''){
  if(disabled||!tree||busy)return;
  const url='https://github.com/'+repo+'/'+kind+'/'+tree.sha+(path?'/'+path.split('/').map(encodeURIComponent).join('/'):'');
  if(!projectGitObject(url,project)){setError('该原件不能定位到确切版本');return;}
  add({title:path.split('/').at(-1)||repo+' @ '+tree.sha.slice(0,10),url});setOpen(false);
 }
 const files=tree?.files||[];
 const dirs=new Set<string>();for(const f of files){const parts=f.path.split('/');for(let i=1;i<parts.length;i++)dirs.add(parts.slice(0,i).join('/'));}
 const needle=query.trim().toLowerCase(),visible=[...Array.from(dirs).sort().map(path=>({path,kind:'tree' as const})),...files.map(f=>({path:f.path,kind:'blob' as const}))].filter(x=>x.path.toLowerCase().includes(needle));
 return <div className="git-output-picker"><button type="button" disabled={disabled||!repos.length} onClick={()=>{setTree(undefined);setOpen(x=>!x);if(!repo&&repos.length)setRepo(repos[0]);setQuery('');}}>{open?'收起仓库选择':'＋ 从仓库选择原件'}</button>{open&&<div className="output-pick-panel"><label>仓库<select value={repo} disabled={disabled} onChange={e=>{setTree(undefined);setRepo(e.target.value);setBranch('');setLocal('');}}>{repos.map(r=><option key={r}>{r}</option>)}</select></label><label>版本来源<select value={local} disabled={disabled} onChange={e=>{setTree(undefined);setLocal(e.target.value);}}><option value="">远端分支</option>{project.engines.filter(e=>e.repo.toLowerCase()===repo).map(e=><option key={e.id} value={e.id}>{e.name} · 本地 HEAD</option>)}</select></label>{!local&&<BranchChoice value={branch} change={v=>{setTree(undefined);setBranch(v);}} branches={branches.result} disabled={disabled}/>}{local&&project.repo&&<small>共享登记前将核实该确切版本已在远端可读取。</small>}
 {branches.error&&<p className="inline-error">{branches.error}<button type="button" onClick={branches.retry}>重试分支</button></p>}{busy&&<small>正在读取目录…</small>}{error&&<p className="inline-error">{error}<button type="button" disabled={disabled} onClick={()=>setReload(n=>n+1)}>重试目录</button></p>}
 {tree&&<><div className="v6-links"><small>固定版本 {tree.sha.slice(0,12)}</small><button type="button" disabled={disabled} onClick={()=>choose('commit')}>选择整个版本</button></div><input placeholder="搜索文件或目录" value={query} onChange={e=>setQuery(e.target.value)}/>{tree.truncated&&<small>当前目录索引不完整</small>}<div className="output-source-picker">{visible.slice(0,200).map(r=><button type="button" key={r.kind+':'+r.path} disabled={disabled} title={r.path} onClick={()=>choose(r.kind,r.path)}>{r.kind==='tree'?'▸ ':''}{r.path}</button>)}{!visible.length&&<small>没有匹配原件</small>}</div>{visible.length>200&&<small>请筛选其余原件</small>}</>}</div>}</div>;
}
