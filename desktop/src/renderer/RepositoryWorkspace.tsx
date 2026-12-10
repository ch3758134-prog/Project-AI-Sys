import {useEffect,useState} from 'react';
import {assetFormat} from '../shared/asset-format.ts';
import type {Project} from '../shared/types.ts';
import type {RepositoryView,RepositoryHistory,RepositoryDiff,RepositoryDiffTarget} from '../shared/repository.ts';

const short=(s:string|null)=>s?.slice(0,10)||'—';
const message=(e:unknown)=>String(e).replace(/^Error: Error invoking remote method '[^']+': (?:Error: )?/,'').replace(/^Error: /,'');
export function RepositoryWorkspace({project,eid,choose,associate,openFile}:{project:Project;eid:string;choose:(id:string)=>void;associate:()=>void;openFile:(id:string,file:string)=>void}){
 const engine=project.engines.find(e=>e.id===eid);
 if(!engine)return <div className="v6-content"><h1>Git 版本管理</h1><p>关联已有 Git 工作目录，即可查看任何项目的版本和实际变化。</p><button onClick={associate}>关联本地目录</button></div>;
 return <RepositoryPanel key={project.id+':'+eid} pid={project.id} eid={eid} name={engine.name} root={engine.root} project={project} choose={choose} associate={associate} openFile={openFile}/>;
}
function RepositoryPanel({pid,eid,name,root,project,choose,associate,openFile}:{pid:string;eid:string;name:string;root:string;project:Project;choose:(id:string)=>void;associate:()=>void;openFile:(id:string,file:string)=>void}){
 const api=window.pais;
 const [view,setView]=useState<RepositoryView>(),[history,setHistory]=useState<RepositoryHistory>(),[selected,setSelected]=useState(''),[base,setBase]=useState(''),[target,setTarget]=useState(''),[mode,setMode]=useState<'history'|'changes'|'compare'>('history'),[diff,setDiff]=useState<RepositoryDiff>(),[patch,setPatch]=useState(''),[file,setFile]=useState(''),[error,setError]=useState(''),[revision,refresh]=useState(0),[page,setPage]=useState(0);
 const [range,setRange]=useState<RepositoryDiffTarget>();
 const [known,setKnown]=useState<{name:string;sha:string}[]>([]);
 useEffect(()=>{let live=true;setError('');setView(undefined);setHistory(undefined);setDiff(undefined);setRange(undefined);setPatch('');setFile('');void api.repositoryView(pid,eid).then(v=>{if(!live)return;setView(v);setSelected(v.head||v.refs[0]?.sha||'');setBase(v.head||'');setTarget(v.head||'');setPage(0);setKnown([]);}).catch(e=>{if(live)setError(message(e));});return()=>{live=false;};},[pid,eid,revision]);
 useEffect(()=>{let live=true;setHistory(undefined);if(selected&&mode==='history')void api.repositoryHistory(pid,eid,selected,page*100).then(v=>{if(live){setHistory(v);setKnown(old=>[...new Map([...old,...v.commits.map(c=>({name:short(c.sha)+' '+c.subject,sha:c.sha}))].map(o=>[o.sha,o])).values()].slice(-500));}}).catch(e=>{if(live)setError(message(e));});return()=>{live=false;};},[pid,eid,selected,page,mode,revision]);
 useEffect(()=>{let live=true;setDiff(undefined);setPatch('');setFile('');if(range)void api.repositoryDiff(pid,eid,range).then(v=>{if(live)setDiff(v);}).catch(e=>{if(live)setError(message(e));});return()=>{live=false;};},[pid,eid,range,revision]);
 useEffect(()=>{let live=true;setPatch('');if(diff&&file)void api.repositoryPatch(pid,eid,diff.target,file).then(p=>{if(live)setPatch(p||'无文本差异');}).catch(e=>{if(live)setError(message(e));});return()=>{live=false;};},[pid,eid,diff,file]);
 function changeMode(m:typeof mode){setMode(m);setRange(undefined);setError('');}
 function inspect(t:RepositoryDiffTarget){setError('');setRange(t);}
 const exact=(s:string)=>/^[a-f0-9]{40}$/.test(s);
 const options=[...(view?.head?[{name:'当前 HEAD',sha:view.head}]:[]),...(view?.refs||[]).map(r=>({name:r.name.replace(/^refs\/(heads|remotes|tags)\//,''),sha:r.sha})),...known];
 function version(label:string,value:string,change:(v:string)=>void){return <label className="repo-version">{label}<select value={value} onChange={e=>change(e.target.value)}>{!value&&<option value="">选择版本</option>}{value&&!options.some(x=>x.sha===value)&&<option value={value}>{short(value)}</option>}{options.map((o,i)=><option key={i+':'+o.name} value={o.sha}>{o.name} · {short(o.sha)}</option>)}</select></label>;}
 return <div className="repo-workspace">
  <div className="toolbar"><select aria-label="当前仓库工作目录" value={eid} onChange={e=>choose(e.target.value)}>{project.engines.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select><button onClick={associate}>关联目录</button><button onClick={()=>refresh(n=>n+1)}>刷新</button><button onClick={()=>void api.open(pid,eid,false).catch(e=>setError(message(e)))}>打开目录</button><span className="grow"/><span title={root}>{name}</span></div>
  {error&&<div className="repo-error" role="status">{error}<button onClick={()=>setError('')}>×</button></div>}
  {!view?<div className="page">{error?'请选择有效的 Git 仓库根目录，或刷新后重试。':'正在读取 Git 仓库…'}</div>:<>
  <div className="repo-status"><strong>{view.branch||'分离 HEAD'}</strong><span title={view.head||''}>{view.head?short(view.head):'尚无提交'}</span><span>{view.changes.length} 项本地变化</span><small>本地观测 {new Date(view.observedAt).toLocaleTimeString('zh-CN')} · 不代表远端已同步</small></div>
  <div className="toolbar">{([['history','提交历史'],['changes','工作区与暂存'],['compare','版本比较']] as const).map(([k,label])=><button key={k} className={mode===k?'chosen':''} onClick={()=>changeMode(k)}>{label}</button>)}</div>
  <div className="repo-body">
   <aside className="repo-refs">{(['branch','remote','tag'] as const).map(k=><section key={k}><h4>{k==='branch'?'本地分支':k==='remote'?'远端跟踪分支':'标签'}</h4>{view.refs.filter(r=>r.kind===k).map(r=><button key={r.name} title={r.name+' · '+r.sha} className={selected===r.sha&&mode==='history'?'chosen':''} onClick={()=>{changeMode('history');setSelected(r.sha);setPage(0);}}}>{r.name.replace(/^refs\/(heads|remotes|tags)\//,'')}</button>)}</section>)}{view.refsLimited&&<small>引用列表达到显示上限</small>}</aside>
   <div className="repo-middle">
    {mode==='history'&&<><div className="toolbar">{version('历史起点',selected,v=>{setSelected(v);setPage(0);setRange(undefined);})}<button disabled={!page} onClick={()=>setPage(p=>p-1)}>上一页</button><button disabled={!history?.more} onClick={()=>setPage(p=>p+1)}>下一页</button></div><div className="repo-list">{history?.commits.map(c=><button key={c.sha} className={range?.kind==='commits'&&range.target===c.sha?'chosen':''} onClick={()=>inspect({kind:'commits',base:c.parents[0]||null,target:c.sha})}><strong>{c.subject||'（无提交说明）'}</strong><small>{short(c.sha)} · {c.author} · {new Date(c.date).toLocaleDateString('zh-CN')}{c.parents.length>1?' · 合并提交（对比第一父提交）':''}</small></button>)}{!selected&&<p>尚无提交</p>}</div></>}
    {mode==='changes'&&<><div className="toolbar"><button className={range?.kind==='staged'?'chosen':''} onClick={()=>inspect({kind:'staged'})}>已暂存差异</button><button className={range?.kind==='working'?'chosen':''} onClick={()=>inspect({kind:'working'})}>未暂存差异</button></div><div className="repo-list">{view.changes.map(c=><button key={c.path} title={c.path} onClick={()=>{if(c.index==='?'&&c.working==='?'){if(assetFormat(c.path)==='external')void api.revealEngineeringAsset(pid,eid,c.path).catch(e=>setError(message(e)));else openFile(eid,c.path);return;}inspect({kind:c.working!==' '?'working':'staged'});}}><strong>{c.path}</strong><small>暂存 {c.index===' '?'—':c.index} · 工作区 {c.working===' '?'—':c.working}</small></button>)}{!view.changes.length&&<p>没有本地变化</p>}</div></>}
    {mode==='compare'&&<div className="repo-compare">{version('基准',base,setBase)}<input aria-label="基准提交 SHA" placeholder="完整提交 SHA" value={base} onChange={e=>setBase(e.target.value.trim())}/>{version('目标',target,setTarget)}<input aria-label="目标提交 SHA" placeholder="完整提交 SHA" value={target} onChange={e=>setTarget(e.target.value.trim())}/><button disabled={!exact(base)||!exact(target)} onClick={()=>inspect({kind:'commits',base,target})}>比较所选版本</button></div>}
    {diff&&<div className="repo-diff-files"><h4>变化文件 · {diff.files.length}</h4>{diff.files.map(f=><button key={f.path} title={f.path} className={file===f.path?'chosen':''} onClick={()=>setFile(f.path)}>{f.status}　{f.path}</button>)}</div>}
   </div>
   <div className="repo-patch"><div className="filebar">{file||'文件差异'}<span className="grow"/>{range?.kind==='commits'&&<small>{short(range.base)} → {short(range.target)}</small>}</div>{file?<pre>{patch?patch.split('\n').map((line,i)=><span key={i} className={line.startsWith('+')&&!line.startsWith('+++')?'repo-add':line.startsWith('-')&&!line.startsWith('---')?'repo-remove':line.startsWith('@@')?'repo-hunk':''}>{line+'\n'}</span>):'正在读取差异…'}</pre>:<p>选择提交或比较范围，再选择变化文件。</p>}</div>
  </div></>}
 </div>;
}
