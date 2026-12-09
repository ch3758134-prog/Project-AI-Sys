import {useEffect,useMemo,useRef,useState} from 'react';
import type {Project} from '../shared/types.ts';
import {skillEntries} from '../shared/skill-discovery.ts';
import type {SkillDiscovery} from '../shared/skill-discovery.ts';
export type SkillBrowseState={local:Record<string,SkillDiscovery>;errors:Record<string,string>;query:string};
export function SkillBrowser({project,files,sha,truncated,openRemote,openLocal,openRemoteDirectory,syncRemote,syncing,state,saveState}:{openRemoteDirectory:(path:string)=>void;syncRemote:()=>void;syncing:boolean;state:SkillBrowseState;saveState:(update:(old:SkillBrowseState)=>SkillBrowseState)=>void;project:Project;files:readonly {path:string}[];sha?:string;truncated?:boolean;openRemote:(path:string)=>void;openLocal:(engine:string,path:string)=>void}){
 const remote=useMemo(()=>skillEntries(files.map(f=>f.path)),[files]),[busy,setBusy]=useState(false);const {local,errors,query}=state;
 const epoch=useRef(0);useEffect(()=>()=>{epoch.current++;},[]);
 async function scan(){const token=++epoch.current;setBusy(true);saveState(old=>({...old,local:{},errors:{}}));
  for(const e of project.engines){if(token!==epoch.current)return;try{const result=await window.pais.discoverSkills(project.id,e.id);if(token===epoch.current)saveState(v=>({...v,local:{...v.local,[e.id]:result}}));}catch(err){if(token===epoch.current)saveState(v=>({...v,errors:{...v.errors,[e.id]:String(err)}}));}}
  if(token===epoch.current)setBusy(false);
 }
 const match=(path:string)=>path.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
 return <div className="reading-explorer skill-browser"><div className="explorer-search"><input placeholder="查找 Skill 名称或路径" value={query} onChange={e=>{const query=e.target.value;saveState(v=>({...v,query}));}}/><button disabled={busy||!project.engines.length} onClick={()=>void scan()}>{busy?'扫描中…':'扫描工程'}</button></div><div className="explorer-tree">
 {project.repo&&<section><div className="skill-group">仓库 Skill <small title={sha}>{sha?sha.slice(0,8):'未同步'}</small><button disabled={syncing} onClick={syncRemote}>{syncing?'同步中…':'同步'}</button></div>{remote.filter(r=>match(r.path)).map(r=><div className="skill-entry" key={r.path}><button className="resource-nav-row" onClick={()=>openRemote(r.path)} title={r.path}><strong>{r.name}</strong><small>{r.path}</small></button><button className="skill-folder" title="浏览此 Skill 的参考资料和文件" onClick={()=>openRemoteDirectory(r.directory)}>目录</button></div>)}{!remote.length&&<p className="v6-muted">{sha?'索引内没有 Skill 入口':'同步仓库后可浏览 Skill'}</p>}{truncated&&<p className="v6-muted">当前仓库索引不完整</p>}</section>}
 {project.engines.map(e=><section key={e.id}><div className="skill-group">{e.name}</div>{errors[e.id]&&<p className="inline-error">{errors[e.id]}</p>}{local[e.id]?<>{local[e.id].entries.filter(r=>match(r.path)).map(r=><button key={r.path} className="resource-nav-row" title={r.path} onClick={()=>openLocal(e.id,r.path)}><strong>{r.name}</strong><small>{r.path}</small></button>)}{!local[e.id].entries.length&&<p className="v6-muted">扫描范围内没有 Skill 入口</p>}<small className="skill-coverage">扫描 {local[e.id].directories} 个目录{local[e.id].skipped?' · 跳过 '+local[e.id].skipped:''}{local[e.id].limited?' · 结果不完整':''}</small></>:<p className="v6-muted">尚未扫描此工程</p>}</section>)}
 {!project.repo&&!project.engines.length&&<p className="v6-muted">关联仓库或本地工程后浏览其中的 SKILL.md。</p>}</div><div className="skill-coverage">只读原件，不执行 Skill 脚本。</div></div>;
}
