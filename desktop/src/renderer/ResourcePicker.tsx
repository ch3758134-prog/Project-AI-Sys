import {useEffect,useState} from 'react';
import {projectIndexChoices} from '../shared/project-assets.ts';
const api=window.pais;
export function repositoryName(input:string):string{
 return input.trim().replace(/^https:\/\/github\.com\//i,'').replace(/^git@github\.com:/i,'').replace(/\/$/,'').replace(/\.git$/i,'');
}
export type BranchOptions=Awaited<ReturnType<typeof api.remoteBranches>>;
export function useBranches(repo:string){
 const [state,setState]=useState<{repo:string;result?:BranchOptions;error?:string;busy:boolean}>(),[reload,setReload]=useState(0);
 const current=state?.repo===repo?state:undefined;
 useEffect(()=>{
  let live=true;
  if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)){setState(undefined);return;}
  setState({repo,busy:true});
  void api.remoteBranches(repo).then(result=>{if(live)setState({repo,result,busy:false});}).catch(e=>{if(live)setState({repo,error:String(e),busy:false});});
  return()=>{live=false;};
 },[repo,reload]);
 return {result:current?.result,error:current?.error||'',busy:!!current?.busy,retry:()=>setReload(n=>n+1)};
}
export function BranchChoice({value,change,branches,label='分支',disabled=false}:{value:string;change:(v:string)=>void;branches:BranchOptions|undefined;label?:string;disabled?:boolean}){
 const choices=[...new Set([...(branches?.branches||[]),...(value?[value]:[])])];
 return <label>{label}<select value={value} disabled={disabled} onChange={e=>change(e.target.value)}><option value="">选择分支</option>{choices.map(b=><option key={b} value={b}>{b}</option>)}</select></label>;
}
type FileChoiceProps={repo:string;branch:string;value:string;change:(s:string,sha?:string)=>void;label:string;optional?:boolean;disabled?:boolean;purpose?:'project-index'};
export function RemoteFileChoice(props:FileChoiceProps){return <FileChoice key={props.repo+'\n'+props.branch} {...props}/>;}
function FileChoice({repo,branch,value,change,label,optional=false,disabled=false,purpose}:FileChoiceProps){
 const [open,setOpen]=useState(false),[result,setResult]=useState<Awaited<ReturnType<typeof api.remoteFiles>>|undefined>(),[error,setError]=useState(''),[busy,setBusy]=useState(false),[query,setQuery]=useState(''),[reload,setReload]=useState(0);
 useEffect(()=>{let live=true;setResult(undefined);setError('');setBusy(false);
  if(!open||!repo||!branch)return;setBusy(true);
  void api.remoteFiles(repo,branch).then(x=>{if(live)setResult(x);}).catch(e=>{if(live)setError(String(e));}).finally(()=>{if(live)setBusy(false);});
  return()=>{live=false;};
 },[repo,branch,open,reload]);
 const suggestions=purpose==='project-index'&&!query.trim()?projectIndexChoices(result?.files||[]):[];
 const files=(result?.files||[]).filter(f=>f.path.toLowerCase().includes(query.trim().toLowerCase()));
 return <div className="resource-choice"><label>{label}</label><div className="resource-choice-line"><span title={value}>{value||'未选择'}</span><button type="button" disabled={disabled||!repo||!branch} onClick={()=>{setQuery('');setOpen(v=>!v);}}>{open?'收起':'选择文件…'}</button>{optional&&value&&<button type="button" disabled={disabled} onClick={()=>change('')}>清除</button>}</div>
 {open&&<div className="resource-choice-panel">{busy?<small>正在读取仓库目录…</small>:error?<><p className="inline-error">{error}</p><button type="button" onClick={()=>setReload(n=>n+1)}>重试</button></>:<><input aria-label="搜索仓库文件" placeholder="搜索文件名或目录" value={query} onChange={e=>setQuery(e.target.value)}/>{result&&<small>{result.sha.slice(0,10)} · {files.length} 项{result.truncated?' · 目录不完整':''}{files.length>200?' · 请筛选后选择':''}</small>}{suggestions.length>0&&<div className="resource-choice-files"><small>已发现的项目入口候选（请选择实际入口）</small>{suggestions.map(file=><button type="button" key={file} disabled={disabled} className={file===value?'chosen':''} onClick={()=>{change(file,result?.sha);setOpen(false);}}>{file}</button>)}</div>}<div className="resource-choice-files">{files.slice(0,200).map(f=><button type="button" disabled={disabled} key={f.path} title={f.path} className={f.path===value?'chosen':''} onClick={()=>{change(f.path,result?.sha);setOpen(false);}}>{f.path}</button>)}</div>{result&&!files.length&&<small>没有匹配文件</small>}</>}</div>}
 </div>;
}
