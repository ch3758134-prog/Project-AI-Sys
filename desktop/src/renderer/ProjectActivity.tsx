import {useEffect,useState} from 'react';
import type {Project} from '../shared/types.ts';
import type {RepositoryCommit} from '../shared/repository.ts';
import {remoteActivityTargets,isExactCommit} from '../shared/project-activity.ts';
import type {RemoteActivityTarget} from '../shared/project-activity.ts';

type Observation={eid?:string;repo?:string;name:string;branch:string;head:string;commits:RepositoryCommit[];error?:string;observedAt?:string};
const err=(e:unknown)=>String(e).replace(/^Error: Error invoking remote method '[^']+': (?:Error: )?/,'').replace(/^Error: /,'');
export function useProjectActivity(project:Project,active:boolean){
 const engines=project.engines.slice(0,6),targets=remoteActivityTargets(project),remoteTargets=targets.slice(0,6);
 const [mode,setMode]=useState<'local'|'remote'>(()=>engines.length?'local':'remote');
 const [local,setLocal]=useState<{key:string;rows:Observation[]}>(),[remote,setRemote]=useState<{key:string;rows:Observation[]}>();
 const [started,setStarted]=useState(false),[remoteRequest,setRemoteRequest]=useState<{key:string;sequence:number}>();
 const [loading,setLoading]=useState(false),[remoteLoading,setRemoteLoading]=useState(false),[generation,refresh]=useState(0);
 const key=project.id+':'+JSON.stringify(engines.map(e=>[e.id,e.name,e.root])),remoteKey=project.id+':'+JSON.stringify(remoteTargets);
 useEffect(()=>{if(active)setStarted(true);},[active]);
 useEffect(()=>{
  let live=true;if(!started)return;setLoading(true);setLocal(undefined);
  void Promise.all(engines.map(async(e):Promise<Observation>=>{
   try{const v=await window.pais.repositoryView(project.id,e.id);const h=v.head?await window.pais.repositoryHistory(project.id,e.id,v.head,0):undefined;return {eid:e.id,name:e.name,branch:v.branch,head:v.head||'',commits:h?.commits.slice(0,3)||[],observedAt:v.observedAt};}
   catch(error){return {eid:e.id,name:e.name,branch:'',head:'',commits:[],error:err(error)};}
  })).then(value=>{if(live){setLocal({key,rows:value});setLoading(false);}});
  return()=>{live=false;};
 },[project.id,key,generation,started]);
 useEffect(()=>{
  let live=true;setRemote(undefined);setRemoteLoading(false);
  if(!remoteRequest||remoteRequest.key!==remoteKey)return;
  setRemoteLoading(true);
  async function load(r:RemoteActivityTarget):Promise<Observation>{
   try{const sha=await window.pais.repositoryHead(project.id,r.repo,r.branch);if(!isExactCommit(sha))throw Error('远端未返回确切提交');
    const h=await window.pais.remoteRepositoryHistory(project.id,r.repo,sha,1);return {...r,head:sha,commits:h.commits.slice(0,3),observedAt:new Date().toISOString()};}
   catch(error){return {...r,head:'',commits:[],error:err(error)};}
  }
  void (async()=>{const result:Observation[]=[];for(let i=0;i<remoteTargets.length;i+=2){result.push(...await Promise.all(remoteTargets.slice(i,i+2).map(load)));if(!live)return;setRemote({key:remoteKey,rows:[...result]});}if(live)setRemoteLoading(false);})();
  return()=>{live=false;};
 },[project.id,remoteKey,remoteRequest]);
 return {mode,setMode,local:local?.key===key?local.rows:[],remote:remote?.key===remoteKey?remote.rows:[],loading,remoteLoading,remoteRequested:remoteRequest?.key===remoteKey,refreshLocal:()=>refresh(x=>x+1),refreshRemote:()=>setRemoteRequest(old=>({key:remoteKey,sequence:(old?.sequence||0)+1})),localCount:project.engines.length,remoteCount:targets.length};
}
export function ProjectActivity({activity,review,reviewRemote,openRepositories}:{activity:ReturnType<typeof useProjectActivity>;review:(eid:string,sha:string)=>void;reviewRemote:(repo:string,branch:string,sha:string)=>void;openRepositories:()=>void}){
 const {mode,setMode,local,remote,loading,remoteLoading,remoteRequested,refreshLocal,refreshRemote,localCount,remoteCount}=activity;
 const rows=mode==='local'?local:remote,busy=mode==='local'?loading:remoteLoading;
 return <section className="v6-section project-activity"><div className="v6-section-head"><h3>最近 Git 变化</h3><div className="v6-links"><button className={mode==='local'?'chosen':''} onClick={()=>setMode('local')}>本地</button><button className={mode==='remote'?'chosen':''} onClick={()=>setMode('remote')}>远端</button><button disabled={busy||!(mode==='local'?localCount:remoteCount)} onClick={()=>mode==='local'?refreshLocal():refreshRemote()}>{mode==='local'?'刷新本地':'获取远端'}</button><button onClick={openRepositories}>项目仓库 ›</button></div></div>
 <small className="picture-muted">{mode==='local'?'本地 Git 观测，不代表远端已同步':'按指定分支读取，点击提交后使用固定版本；不自动克隆或拉取'}</small>
 {busy&&<p>正在读取提交…</p>}
 {mode==='local'&&!localCount&&<p className="v6-muted">没有本地工作目录。可以切换远端查看。</p>}
 {mode==='remote'&&!remoteCount&&<p className="v6-muted">尚未指定远端常用分支，可进入项目仓库选择分支。</p>}
 {mode==='remote'&&remoteCount>0&&!remoteRequested&&<p className="v6-muted">点击获取远端，读取当前分支的真实提交。</p>}
 {rows.map(r=><div className="activity-repo" key={r.eid||r.repo+'@'+r.branch}><div className="activity-repo-head"><strong>{r.name}</strong><small title={r.head}>{r.branch||'分离 HEAD'}{r.head?' · '+r.head.slice(0,10):''}</small>{r.observedAt&&<small>{new Date(r.observedAt).toLocaleTimeString('zh-CN')}</small>}</div>{r.error?<small className="inline-error">{r.error}</small>:r.commits.length?r.commits.map(c=><button className="activity-commit" key={c.sha} title={c.sha} onClick={()=>r.eid?review(r.eid,c.sha):r.repo&&reviewRemote(r.repo,r.branch,c.sha)}><span>{c.subject||'（无提交说明）'}</span><small>{c.sha.slice(0,10)} · {c.date?new Date(c.date).toLocaleDateString('zh-CN'):''}</small><span aria-hidden>›</span></button>):<small>尚无提交</small>}</div>)}
 {(mode==='local'?localCount:remoteCount)>6&&<small className="v6-muted">总览显示前 6 项，其他仓库或分支见项目仓库。</small>}
 </section>;
}
