import {useEffect,useState} from 'react';
import {BranchChoice,useBranches} from './ResourcePicker';
import type {RepositoryHistory,RemoteCommitDetail} from '../shared/repository.ts';
import type {CommitReviewContext} from '../shared/commit-review.ts';

const api=window.pais;
const short=(sha:string)=>sha.slice(0,10);
const err=(e:unknown)=>String(e).replace(/^Error: Error invoking remote method '[^']+': (?:Error: )?/,'').replace(/^Error: /,'');
const statuses:Record<string,string>={added:'新增',removed:'删除',modified:'修改',renamed:'重命名',copied:'复制',changed:'变化',unchanged:'未变化'};

export function RemoteRepositoryHistory({pid,repo,initialBranch,initialHead,back,openVersion,openFile,continueReview}:{pid:string;repo:string;initialBranch:string;initialHead?:string;back:()=>void;openVersion:(repo:string,sha:string)=>void;openFile:(repo:string,sha:string,file:string)=>void;continueReview:(context:CommitReviewContext)=>void}){
 const branches=useBranches(repo);
 const [branch,setBranch]=useState(initialBranch),[fixedHead,setFixedHead]=useState(initialHead||''),[head,setHead]=useState(initialHead||''),[history,setHistory]=useState<RepositoryHistory>(),[detail,setDetail]=useState<RemoteCommitDetail>(),[page,setPage]=useState(1),[filePage,setFilePage]=useState(1),[selected,setSelected]=useState(''),[file,setFile]=useState(0),[stamp,setStamp]=useState(''),[refresh,setRefresh]=useState(0);
 const [headError,setHeadError]=useState(''),[historyError,setHistoryError]=useState(''),[detailError,setDetailError]=useState('');
 const [historyRetry,setHistoryRetry]=useState(0),[detailRetry,setDetailRetry]=useState(0);
 useEffect(()=>{if(!branch&&!fixedHead&&branches.result?.preferredBranch)setBranch(branches.result.preferredBranch);},[branch,fixedHead,branches.result]);
 useEffect(()=>{
  let live=true;setHead(fixedHead);setSelected('');setStamp('');setHeadError('');setPage(1);
  if(fixedHead){setStamp('确切版本');return()=>{live=false;};}
  if(branch)void api.repositoryHead(pid,repo,branch).then(sha=>{if(live){setHead(sha);setStamp(new Date().toLocaleString('zh-CN'));}}).catch(e=>{if(live)setHeadError(err(e));});
  return()=>{live=false;};
 },[pid,repo,branch,refresh,fixedHead]);
 useEffect(()=>{
  let live=true;setHistory(undefined);setHistoryError('');
  if(head)void api.remoteRepositoryHistory(pid,repo,head,page).then(h=>{if(live){setHistory(h);setSelected(old=>old&&h.commits.some(c=>c.sha===old)?old:h.commits[0]?.sha||'');}}).catch(e=>{if(live)setHistoryError(err(e));});
  return()=>{live=false;};
 },[pid,repo,head,page,historyRetry]);
 useEffect(()=>{
  let live=true;setDetail(undefined);setDetailError('');setFile(0);
  if(selected)void api.remoteRepositoryCommit(pid,repo,selected,filePage).then(d=>{if(live)setDetail(d);}).catch(e=>{if(live)setDetailError(err(e));});
  return()=>{live=false;};
 },[pid,repo,selected,filePage,detailRetry]);
 const item=detail?.files[file],target=selected||head,parent=detail?.commit.parents[0];
 function select(sha:string){if(sha===selected&&filePage===1)return;setDetail(undefined);setFile(0);setFilePage(1);setSelected(sha);}
 function changeBranch(name:string){setHead('');setSelected('');setHistory(undefined);setDetail(undefined);setPage(1);setFilePage(1);setFixedHead('');setBranch(name);}
 function movePage(n:number){setSelected('');setHistory(undefined);setDetail(undefined);setFilePage(1);setPage(n);}
 return <div className="repo-workspace remote-history">
  <div className="toolbar"><button onClick={back}>‹ 项目仓库</button><strong title={repo}>{repo}</strong><BranchChoice label="分支" value={branch} change={changeBranch} branches={branches.result}/><button disabled={!branch} onClick={()=>{setHead('');setSelected('');setHistory(undefined);setDetail(undefined);setPage(1);setFilePage(1);setFixedHead('');setRefresh(n=>n+1);}}>刷新远端</button><button disabled={!target} onClick={()=>openVersion(repo,target)}>浏览此版本</button><button disabled={!target} onClick={()=>void api.openLink('https://github.com/'+repo+'/commit/'+target)}>GitHub ↗</button></div>
  {branches.error&&<div className="repo-error">{err(branches.error)}<button onClick={branches.retry}>重试分支</button></div>}
  {!branch&&!fixedHead&&<p className="page">选择要查看的分支。</p>}
  {headError&&<div className="repo-error">{headError}</div>}
  {(branch||fixedHead)&&!head&&!headError&&<p className="page">正在读取远端版本…</p>}
  {head&&<><div className="repo-status"><strong>{fixedHead?'指定提交':branch}</strong><span title={head}>历史起点 {short(head)}</span><small>{stamp} · 固定提交，刷新后才更新</small></div>
   <div className="remote-history-body remote-review-layout"><div className="repo-middle remote-review-history"><div className="toolbar"><button disabled={page===1} onClick={()=>movePage(page-1)}>上一页</button><button disabled={!history?.more} onClick={()=>movePage(page+1)}>下一页</button><small>第 {page} 页</small></div>{historyError&&<div className="repo-error">{historyError}<button onClick={()=>setHistoryRetry(n=>n+1)}>重试历史</button></div>}<div className="repo-list">{history?.commits.map(c=><button key={c.sha} title={c.sha} className={selected===c.sha?'chosen':''} onClick={()=>select(c.sha)}><strong>{c.subject||'（无提交说明）'}</strong><small>{short(c.sha)} · {c.author}{c.date?' · '+new Date(c.date).toLocaleDateString('zh-CN'):''}</small></button>)}{history&&!history.commits.length&&<p>没有更多提交</p>}{!history&&!historyError&&<p>正在读取提交历史…</p>}</div></div>
   <div className="remote-review-detail"><div className="repo-middle"><div className="toolbar"><strong>变化文件</strong><button disabled={filePage===1} onClick={()=>{setDetail(undefined);setFile(0);setFilePage(n=>n-1);}}>上一页</button><button disabled={!detail?.more} onClick={()=>{setDetail(undefined);setFile(0);setFilePage(n=>n+1);}}>下一页</button></div>{detailError&&<div className="repo-error">{detailError}<button onClick={()=>setDetailRetry(n=>n+1)}>重试详情</button></div>}{detail&&<><div className="remote-commit-message"><strong>{short(detail.commit.sha)}</strong><p>{detail.message}</p><button className="commit-continue" disabled={detail.commit.sha!==selected} onClick={()=>continueReview({repo,source:'remote',commit:detail.commit,base:detail.commit.parents[0]||null,file:item?.path})}>接续总管理 AI ↗</button>{detail.limited&&<small>达到 GitHub 变化文件上限</small>}</div><div className="repo-list">{detail.files.map((f,i)=><button key={f.path+':'+i} title={f.path} className={i===file?'chosen':''} onClick={()=>setFile(i)}><strong>{f.path}</strong><small>{statuses[f.status]||f.status}　+{f.additions} / −{f.deletions}</small></button>)}{!detail.files.length&&<p>此页没有变化文件</p>}</div></>}{selected&&!detail&&!detailError&&<p>正在读取提交变化…</p>}</div>
   <div className="repo-patch"><div className="filebar"><strong title={item?.path}>{item?.path||'文件差异'}</strong><span className="grow"/>{item&&detail&&item.openable&&item.status!=='removed'&&<button onClick={()=>openFile(repo,detail.commit.sha,item.path)}>本版本原件</button>}{item&&parent&&item.previousOpenable&&item.status!=='added'&&<button onClick={()=>openFile(repo,parent,item.previousPath||item.path)}>父版本原件</button>}</div>{item?<>{item.previousPath&&<small className="remote-patch-note">{item.previousPath} → {item.path}</small>}{item.patchLimited&&<small className="remote-patch-note">差异显示达到读取上限</small>}{item.patch?<pre>{item.patch.split('\n').map((line,i)=><span key={i} className={line.startsWith('+')&&!line.startsWith('+++')?'repo-add':line.startsWith('-')&&!line.startsWith('---')?'repo-remove':line.startsWith('@@')?'repo-hunk':''}>{line+'\n'}</span>)}</pre>:<p>GitHub 未提供可显示的文本差异。可直接打开原件查看。</p>}</>:<p>选择变化文件查看差异。</p>}</div></div>
   </div>
  </>}
 </div>;
}
