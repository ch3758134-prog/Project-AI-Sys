import {useState} from 'react';
import {AdaptiveSplit} from './AdaptiveSplit';
import type {FormEvent} from 'react';
import type {Chats,ChatCommand,ChatRole} from '../shared/chat-routing.ts';
import type {Project} from '../shared/types.ts';
import type {Work} from '../shared/management.ts';

type Mode='role'|'bind'|'replace'|'branch'|'promote';
type Props={project:Project;chats:Chats;works:Work[];observedRoles:string[];legacy:string;change:(rev:number,cmd:ChatCommand)=>Promise<void>;open:(role:string)=>void;openUrl:(url:string)=>void;copy:(role:string)=>void;recovery:(role:string)=>string;goWork:(id:string)=>void;error?:string};
export function ChatOrganization({project,chats,works,observedRoles,legacy,change,open,openUrl,copy,recovery,goWork,error:loadError}:Props){
 const [mode,setMode]=useState<Mode|null>(null),[branchId,setBranchId]=useState(''),[role,setRole]=useState(''),[base,setBase]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const roles:ChatRole[]=[...chats.roles,...[...new Set(observedRoles)].filter(id=>id&&!chats.roles.some(r=>r.id===id)).map(id=>({id,title:id,scope:'',history:[],branches:[]}))];
 const selected=roles.find(r=>r.id===role);
 const [activeRole,setActiveRole]=useState('');
 const active=roles.find(r=>r.id===activeRole)||roles.find(r=>r.id===chats.manager)||roles[0];
 function edit(m:Mode,id='',branch=''){setBranchId(branch);setMode(m);setRole(id);setBase(chats.revision);setError('');}
 async function apply(cmd:ChatCommand,rev=chats.revision){setBusy(true);setError('');try{await change(rev,cmd);setMode(null);}catch(e){setError(String(e));}finally{setBusy(false);}}
 function save(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget),get=(k:string)=>String(f.get(k)||'');if(!mode)return;
  if(mode==='role')void apply({kind:'role',id:role||get('id'),title:get('title'),scope:get('scope')},base);
  else if(mode==='promote')void apply({kind:'promote',id:role,branchId,note:get('note'),handoff:get('handoff')},base);
  else void apply({kind:mode,id:role,url:get('url'),title:get('title')||selected?.title||role,note:get('note'),handoff:mode==='replace'?get('handoff'):undefined,manager:f.has('manager')},base);
 }
 return <div className="v6-content m2-page"><div className="v6-heading"><h1>研发组织</h1><button disabled={busy||!!loadError} onClick={()=>edit('role')}>＋ 角色</button></div>
 <p className="m2-caption">长期责任与当前网页对话关联；仅保存在此电脑，不改变 GitHub 授权。</p>
 {(loadError||error&&!mode)&&<p className="inline-error">{loadError||error}</p>}
 {!roles.length&&<p className="v6-muted">尚未登记研发角色。可先建立总管理角色；已有共享工作分配的责任名称会自动出现。</p>}
 {!chats.manager&&roles.length>0&&<p className="v6-muted">请选择一个总管理角色。其他角色直接进入各自的专业对话。</p>}
 {active&&<AdaptiveSplit className="organization-split" leftClass="organization-index" rightClass="organization-detail" storageKey={project.id+'.organization'} label="调整研发角色列表宽度" initial={235} left={roles.map(r=><button className={'output-index-row '+(r.id===active.id?'chosen':'')} key={r.id} onClick={()=>setActiveRole(r.id)}><strong>{r.title}</strong><small>{chats.manager===r.id?'总管理 · ':''}{r.current?'已绑定':'未绑定'} · {works.filter(w=>w.responsible===r.id&&!['accepted','cancelled'].includes(w.state)).length} 项工作</small></button>)} right={[active].map(r=>{const stored=chats.roles.some(x=>x.id===r.id),current=works.filter(w=>w.responsible===r.id&&!['accepted','cancelled'].includes(w.state));return <section key={r.id} className="m2-block chat-role">
 <div className="m2-line"><strong>{r.title}{chats.manager===r.id?' · 总管理':''}</strong><small>{r.current?'第 '+(r.history.length+1)+' 代 · 已绑定':'未绑定对话'}</small></div>
 {r.scope&&<p>{r.scope}</p>}{r.title!==r.id&&<p className="v6-muted">{r.id}</p>}
 <div className="v6-links">{r.current?<><button className="primary" onClick={()=>open(r.id)}>打开当前对话 ↗</button><button onClick={()=>copy(r.id)}>复制接续信息</button><button disabled={busy||!!loadError} onClick={()=>edit('replace',r.id)}>更换对话</button><button disabled={busy||!!loadError} onClick={()=>edit('branch',r.id)}>关联探索分支</button></>:<button disabled={busy||!!loadError} onClick={()=>edit('bind',r.id)}>绑定已有对话</button>}
 {stored&&<><button disabled={busy||!!loadError} onClick={()=>edit('role',r.id)}>编辑职责</button>{chats.manager!==r.id&&<button disabled={busy||!!loadError} onClick={()=>void apply({kind:'manager',id:r.id})}>设为总管理</button>}</>}</div>
 {current.length>0&&<div className="chat-work-list">{current.map(w=><button key={w.id} className="v6-line" onClick={()=>goWork(w.id)}><span>{w.title}</span><small>工作详情 ›</small></button>)}</div>}
 {(r.history.length>0||r.branches.length>0)&&<details><summary>历史对话与探索分支（{r.history.length+r.branches.length}）</summary>{[...r.history.map((v,i)=>({v,label:'历史第 '+(i+1)+' 代'})),...r.branches.map(v=>({v,label:'探索分支'}))].map(({v,label})=><div className="m2-block" key={v.id}><div className="m2-line"><span>{label} · {new Date(v.at).toLocaleDateString('zh-CN')}</span><div className="v6-links"><button onClick={()=>openUrl(v.url)}>打开原对话 ↗</button>{label==='探索分支'&&<button disabled={busy||!!loadError} onClick={()=>edit('promote',r.id,v.id)}>接替当前对话</button>}</div></div><p>{v.note}</p>{v.promotedFrom&&<p>探索来源：{v.promotedFrom.note}</p>}{v.handoff&&<p>{v.handoff}</p>}</div>)}</details>}
 {r.current?.handoff&&<details><summary>当前代次交接记录</summary><p>{r.current.note}</p><p className="chat-handoff">{r.current.handoff}</p></details>}
 </section>;})}/>}
 {mode&&<div className="overlay"><form className="modal record-editor m2-editor bounded-editor" onSubmit={save}><div className="v6-heading bounded-editor-header"><h2>{({role:'研发角色',bind:'绑定已有对话',replace:'更换当前对话',branch:'关联探索分支',promote:'探索分支接替当前对话'})[mode]}</h2><button type="button" disabled={busy} onClick={()=>setMode(null)}>×</button></div><div className="bounded-editor-body">
 {error&&<p className="inline-error">{error}</p>}
 {mode==='role'?<>{!role&&<label>稳定角色标识<input required name="id" placeholder="例如：研发总管理"/></label>}<label>角色名称<input name="title" required defaultValue={selected?.title||role}/></label><label>长期职责<textarea name="scope" rows={3} defaultValue={selected?.scope||''}/></label></>:<>
 <p>{selected?.title||role}</p>{mode==='bind'&&<label>显示名称<input name="title" required defaultValue={selected?.title||role}/></label>}
 {mode==='promote'?<p>接续已登记的探索分支，保留当前对话历史。</p>:<><label>原对话链接<input name="url" type="url" required placeholder="https://chatgpt.com/c/…" defaultValue=""/></label>
 {mode==='bind'&&legacy&&<button type="button" onClick={e=>{const input=e.currentTarget.form?.elements.namedItem('url');if(input instanceof HTMLInputElement)input.value=legacy;}}>使用原项目已保存链接</button>}<p className="v6-muted">从正在使用的 ChatGPT 对话地址栏复制地址，不使用分享链接或项目首页。</p></>}
 {mode==='bind'&&<label className="check-row"><input name="manager" type="checkbox" defaultChecked={!chats.manager&&roles.length===1}/>作为项目总管理对话</label>}
 {mode!=='bind'&&<label>{mode==='replace'||mode==='promote'?'换代理由':'探索目的'}<textarea name="note" required rows={2}/></label>}
 {(mode==='replace'||mode==='promote')&&<><div className="v6-links"><button type="button" onClick={()=>copy(role)}>复制完整接续材料</button><button type="button" onClick={e=>{const x=e.currentTarget.form?.elements.namedItem('handoff');if(x instanceof HTMLTextAreaElement){const material=recovery(role);x.value=material.length>10000?material.slice(0,9950)+'\n（交接摘要已截断；请复制完整接续材料并阅读原件。）':material;}}}>填入当前记录摘要</button></div><label>交接内容或实际交接记录位置<textarea name="handoff" required rows={5} maxLength={10000} placeholder="有效目标、当前工作、真实成果版本、未决问题、授权与恢复入口"/></label><p className="v6-muted">旧对话仍可阅读；此操作只更改本地默认入口，不撤销远端授权。请在原管理协议中完成实际责任交接。</p></>}
 {mode==='branch'&&<p className="v6-muted">在网页端创建分支后粘贴新地址；不改变当前负责对话或工作授权。</p>}</>}
 </div><div className="actions bounded-editor-footer"><button type="button" disabled={busy} onClick={()=>setMode(null)}>取消</button><button className="primary" disabled={busy}>{busy?'保存中…':'保存'}</button></div></form></div>}
 </div>;
}
