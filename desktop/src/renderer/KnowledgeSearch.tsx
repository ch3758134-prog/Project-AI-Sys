import {useMemo,useRef,useState,useEffect} from 'react';
import type {SearchEntry,SearchHit} from '../shared/knowledge-search.ts';
import {findEntries,researchContext} from '../shared/knowledge-search.ts';
import type {Project} from '../shared/types.ts';
import type {ObservedIndex} from '../shared/observed-text.ts';
import {searchObserved} from '../shared/observed-text.ts';
import type {Chats} from '../shared/chat-routing.ts';
export function KnowledgeSearch({project,entries,query,setQuery,close,open,onError,observed,chats,onDraft}:{observed:ObservedIndex;chats:Chats;onDraft:(question:string,context:string)=>void;project:Project;entries:SearchEntry[];query:string;setQuery:(q:string)=>void;close:()=>void;open:(h:SearchHit)=>void;onError:(s:string)=>void}){
 const [category,setCategory]=useState(''),[scanned,setScanned]=useState<{query:string;hits:SearchHit[];notes:string[]}>();
 const [busy,setBusy]=useState(false),[selected,setSelected]=useState<SearchHit[]>([]),[preview,setPreview]=useState(false),[question,setQuestion]=useState(''),[copyStatus,setCopyStatus]=useState(''),[role,setRole]=useState(''),[opening,setOpening]=useState(false);
 const epoch=useRef(0);useEffect(()=>()=>{epoch.current++;},[]);
 const q=query.trim(),local=useMemo(()=>findEntries(entries,q,400),[entries,q]),engine=scanned?.query===q?scanned:undefined;
 const read=useMemo(()=>searchObserved(observed,q),[observed,q]),combined=[...local.hits,...read.hits,...(engine?.hits||[])],kinds=[...new Set(combined.map(h=>h.kind))],filtered=combined.filter(h=>!category||h.kind===category);
 async function scan(){const token=++epoch.current,term=q;setBusy(true);setScanned(undefined);const hits:SearchHit[]=[],notes:string[]=[];
  for(const e of project.engines){if(token!==epoch.current)return;
   try{const result=await window.pais.search(project.id,e.id,term);if(token!==epoch.current)return;
    notes.push(e.name+'：'+result.scanned+' 文件 / '+result.directories+' 目录，'+result.results.length+' 命中'+(result.unreadable||result.excluded||result.unsupported?'；不可读取 '+result.unreadable+'，排除 '+result.excluded+'，非文本 '+result.unsupported:'')+(result.limits.length?'；'+result.limits.join('、')+'（不完整）':''));
    for(const r of result.results)hits.push({route:'engine-file:'+e.id+':'+encodeURIComponent(r.path),title:r.path,kind:'工程正文',origin:e.name,location:r.path+' : '+r.line,match:'文本命中',snippet:r.text,score:3});
   }catch(e2){notes.push(e.name+'：'+String(e2));}
   if(token===epoch.current)setScanned({query:term,hits:[...hits],notes:[...notes]});
  }
  if(token===epoch.current)setBusy(false);
 }
 function key(h:SearchHit){return JSON.stringify([h.route,h.location,h.match,h.snippet,h.revision,h.evidence]);}
 function toggle(h:SearchHit){setSelected(v=>v.some(x=>key(x)===key(h))?v.filter(x=>key(x)!==key(h)):v.length<20?[...v,h]:v);}
 const chat=chats.roles.find(r=>r.id===role)?.current;
 const context=preview?researchContext(project.name+(project.repo?' · '+project.repo:''),question,selected):'';
 return <div className="overlay"><div className="modal knowledge-search"><div className="v6-heading"><h2>项目检索</h2><button onClick={close}>×</button></div><div className="knowledge-search-controls"><input autoFocus placeholder="搜索名称、认识、摘录、工作要求" value={query} onChange={e=>{epoch.current++;setBusy(false);setCategory('');setQuery(e.target.value);}}/><button disabled={busy||!q||q.length>160||!project.engines.length} onClick={()=>void scan()}>{busy?'检索工程中…':'检索工程正文'}</button></div>
 <div className="knowledge-search-controls"><select aria-label="结果类型" value={category} onChange={e=>setCategory(e.target.value)}><option value="">全部类型</option>{kinds.map(k=><option key={k}>{k}</option>)}</select><small>已登记记录、仓库文件名：{local.total} 项{local.total>local.hits.length?'（部分显示）':''} · 已读原件：{read.total} 项 · 工程正文：{engine?engine.hits.length+' 项':'尚未检索'}</small></div>
 <small>本次运行已收录 {observed.rows.length} 个原件文本或 PDF 页{observed.limited?'（有截断或淘汰）':''}。未读取部分不在此范围，工程扫描结果未固定版本。</small>{engine?.notes.length? <details><summary>工程检索覆盖</summary>{engine.notes.map((s,i)=><div key={i}>{s}</div>)}</details>:null}
 {preview?<div className="knowledge-context"><label>研究问题<input value={question} onChange={e=>setQuestion(e.target.value)}/></label><div className="context-selection">{selected.map(h=><div key={key(h)}><span>{h.title} · {h.match}</span><button onClick={()=>toggle(h)}>移除</button></div>)}</div><textarea aria-label="待复制上下文" readOnly value={context}/><div className="knowledge-search-controls"><select aria-label="专项 AI 对话" value={role} onChange={e=>setRole(e.target.value)}><option value="">选择已绑定的 AI 对话</option>{chats.roles.filter(r=>r.current).map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select><button disabled={!chat||!selected.length||opening} onClick={()=>{if(!chat)return;setOpening(true);void window.pais.copyText(context).then(()=>window.pais.openChat(chat.url)).then(()=>setCopyStatus('已复制并打开对话，请手动发送')).catch(e=>onError(String(e))).finally(()=>setOpening(false));}}>复制并打开对话</button><button disabled={!selected.length} onClick={()=>onDraft(question,context)}>建立研究草稿</button></div></div>:<div className="search-results knowledge-results">{filtered.slice(0,400).map(h=><div className="knowledge-hit" key={key(h)}><input type="checkbox" aria-label={'选取 '+h.title} checked={selected.some(x=>key(x)===key(h))} disabled={selected.length>=20&&!selected.some(x=>key(x)===key(h))} onChange={()=>toggle(h)}/><button onClick={()=>open(h)}><strong>{h.title}</strong><small>{h.kind} · {h.match}{h.origin?' · '+h.origin:''}{h.location?' · '+h.location:''}</small><span>{h.snippet}</span>{h.evidence&&<small>摘录原件：{h.evidence.title} · {h.evidence.location||'正文'}</small>}</button></div>)}{q&&!filtered.length&&!busy&&<p className="v6-muted">当前范围内无匹配结果。</p>}{filtered.length>400&&<small>显示前 400 项，可缩小查询范围。</small>}</div>}
 <div className="knowledge-search-controls"><small>已选 {selected.length}/20 项</small>{copyStatus&&<small role="status">{copyStatus}</small>}<button disabled={!selected.length} onClick={()=>{setSelected([]);setPreview(false);setCopyStatus('');}}>清空</button><span className="grow"/>{preview?<><button onClick={()=>setPreview(false)}>返回结果</button><button className="primary" disabled={!selected.length} onClick={()=>{setCopyStatus('');void window.pais.copyText(context).then(()=>setCopyStatus('已复制')).catch(e=>onError(String(e)));}}>复制研究上下文</button></>:<button disabled={!selected.length} onClick={()=>{setQuestion(q);setPreview(true);setCopyStatus('');}}>组织 AI 研究上下文</button>}</div></div></div>;
}
