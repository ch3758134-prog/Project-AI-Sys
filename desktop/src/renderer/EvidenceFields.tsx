import {useState} from 'react';
import type {Project} from '../shared/types.ts';
import type {Workspace} from '../shared/workspace.ts';
import {localEvidence,parseLocalEvidence} from '../shared/local-evidence.ts';
import {BranchChoice,RemoteFileChoice,useBranches} from './ResourcePicker';
const api=window.pais;
export function EvidenceFields({project,data}:{project:Project;data:Workspace}){
 const choices=data.items.filter(i=>!i.attachment&&['knowledge','validation','decision','delivery'].includes(i.kind)&&!!parseLocalEvidence('pais-record:'+i.id+'@'+i.updated));
 const [mode,setMode]=useState<'record'|'file'|'manual'>(project.repo?'file':choices.length?'record':'manual');
 const [record,setRecord]=useState(''),[branch,setBranch]=useState(project.managementRef),[file,setFile]=useState(''),[reference,setReference]=useState(''),[version,setVersion]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const branches=useBranches(mode==='file'?project.repo:'');
 function reset(next:typeof mode){setMode(next);setRecord('');setFile('');setReference('');setVersion('');setError('');}
 function chooseRecord(id:string){
  setRecord(id);const item=choices.find(i=>i.id===id);
  setReference(item?localEvidence(item.id,item.updated):'');setVersion(item?(item.version||item.updated):'');
 }
 function chooseFile(path:string,sha?:string){
  setFile(path);setReference(sha?'https://github.com/'+project.repo+'/blob/'+sha+'/'+path.split('/').map(encodeURIComponent).join('/'):'');setVersion(sha||'');
 }
 async function chooseCommit(){
  setBusy(true);setError('');
  try{const result=await api.remoteFiles(project.repo,branch);setFile('');setReference('https://github.com/'+project.repo+'/commit/'+result.sha);setVersion(result.sha);}catch(e){setError(String(e));}finally{setBusy(false);}
 }
 return <div className="resource-choice">
  <label>成果依据<select value={mode} disabled={busy} onChange={e=>reset(e.target.value as typeof mode)}>{project.repo?<option value="file">选择仓库文件或提交</option>:<option value="record" disabled={!choices.length}>选择已有成果记录</option>}<option value="manual">{project.repo?'粘贴确切版本链接':'填写其他成果依据'}</option></select></label>
  {mode==='record'&&<label>成果记录<select required value={record} onChange={e=>chooseRecord(e.target.value)}><option value="">选择记录</option>{choices.map(i=><option key={i.id} value={i.id}>{i.title}</option>)}</select></label>}
  {mode==='file'&&<>{branches.busy&&<small>正在读取分支…</small>}{branches.error&&<div className="resource-choice-line"><small>{branches.error}</small><button type="button" onClick={branches.retry}>重试</button></div>}<BranchChoice disabled={busy} label="成果分支" value={branch} branches={branches.result} change={b=>{setBranch(b);setFile('');setReference('');setVersion('');}}/><RemoteFileChoice disabled={busy} repo={project.repo} branch={branch} value={file} change={chooseFile} label="成果文件"/><button type="button" disabled={!branch||busy} onClick={()=>void chooseCommit()}>使用该分支当前提交</button>{error&&<p className="inline-error">{error}</p>}</>}
  {mode==='manual'?<label>{project.repo?'确切 GitHub 文件 / commit URL':'其他成果依据'}<textarea name="reference" required rows={3} value={reference} onChange={e=>setReference(e.target.value)}/></label>:<label>{mode==='record'?'固定记录修订':'固定仓库原件'}<input name="reference" required value={reference} readOnly title={reference}/></label>}
  <label>实际版本或记录时间<input name="version" required value={version} onChange={e=>setVersion(e.target.value)}/></label>
 </div>;
}
