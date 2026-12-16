import {RichText} from './MarkdownContent';
import {parseLocalEvidence} from '../shared/local-evidence.ts';
import type {ReactNode} from 'react';
import type {Domain,Picture} from '../shared/project-picture.ts';
import type {ViewAction} from '../shared/project-view.ts';
import {groupDomainSources,projectAttention} from '../shared/project-picture.ts';
import type {State,Work} from '../shared/management.ts';
import {workValid} from '../shared/management.ts';
import {currentPriorities} from '../shared/continuity.ts';
const workNames={planned:'待准备',ready:'待分配',assigned:'待开展',active:'进行中',blocked:'等待',submitted:'已提交',review:'检查中',accepted:'已接受',cancelled:'取消'} as const;
type Props={picture:Picture;state?:State;go:(r:string)=>void;openEvidence:(url:string)=>void};
function short(s:string,n=160){return s.length>n?s.slice(0,n)+'…':s;}
function name(s:State|undefined,w:Work){return w.state==='accepted'&&s&&!workValid(s,w)?'接受需复核':workNames[w.state];}
export function PictureOrigin({picture}:{picture:Picture}){
 const v=picture.view?.value;if(!v)return null;
 return <details className="picture-origin"><summary>{picture.label} · {new Date(v.asOf).toLocaleDateString('zh-CN')}</summary><p>认识对应整理时的依据；版本变化不等于认识失效或需要重新验收。</p>{picture.observation?.failed&&<p className="inline-error">最近同步失败；原有资料仍可阅读，不能确认当前来源。</p>}{picture.observation?.at&&<p>最近资料观测：{new Date(picture.observation.at).toLocaleString('zh-CN')}</p>}{picture.changed.length>0&&<p>已观察到版本变化：{picture.changed.join('、')}</p>}{picture.unknown.length>0&&<p>尚未核对的来源：{picture.unknown.join('、')}</p>}{v.basis.map(b=><div key={(b.repo||v.repo)+'@'+b.ref}><code>{b.repo?b.repo+' / ':''}{b.ref} @ {b.sha.slice(0,12)}</code></div>)}</details>;
}
export function DomainTable({picture,state,go,openEvidence}:Props){
 const depth=(d:Domain)=>{let n=0,p=d.parent;while(p&&n<20){n++;p=picture.domains.find(x=>x.route===p)?.parent||'';}return n;};
 const ordered:Domain[]=[];function visit(parent:string){for(const d of picture.domains.filter(x=>x.parent===parent)){ordered.push(d);visit(d.route);}}visit('');
 return <div className="picture-table"><table><thead><tr><th>项目领域</th><th>已有认识与基础</th><th>记录的关键差距</th><th>资料与成果</th></tr></thead><tbody>{ordered.map(d=><tr key={d.route}><td><button className="picture-link" style={{marginLeft:Math.min(depth(d),4)*12}} onClick={()=>go(d.route)}>{d.title} ›</button>{d.topic&&<small>{d.topic.state}</small>}</td><td>{d.topic?short(d.topic.understanding):d.area?.body?short(d.area.body):d.sources.length||d.records.length?'已有原件与关联记录':'—'}{d.latest?.progress&&<button className="picture-link picture-update" onClick={()=>go('managed-work:'+d.latest!.id)}>较新阶段记录：{short(d.latest.progress.finding,80)} ›</button>}</td><td>{d.topic?.gap?short(d.topic.gap):'—'}{d.latest?.progress&&<small>阶段差距：{short(d.latest.progress.gap,80)}</small>}</td><td>{d.submissions.slice(0,2).map(w=><div className="picture-artifact" key={w.id}><button title={w.title+' · '+w.submission!.version} className="picture-link" onClick={()=>go('managed-work:'+w.id)}>{name(state,w)} · {short(w.title,24)} ›</button>{(w.submission!.reference.startsWith('https://github.com/')||parseLocalEvidence(w.submission!.reference))&&<button className="picture-link" title={w.submission!.reference} onClick={()=>openEvidence(w.submission!.reference)}>成果原件 ↗</button>}</div>)}{d.sources.length||d.records.length?<button className="picture-link" onClick={()=>go(d.route)}>查看资料与认识 ›</button>:d.works.length?<button className="picture-link" onClick={()=>go(d.route)}>关联工作 ›</button>:'—'}</td></tr>)}</tbody></table>{!ordered.length&&<p className="v6-muted">还没有项目内容结构。可从已有专业资料组织内容，而非重新填写工作进度。</p>}</div>;
}
export function ProjectPicture({picture,state,go,openEvidence,actions,openSource,workspaces,availableSuggestions}:Props&{actions?:ReactNode;openSource?:(id:string)=>void;workspaces?:ReactNode;availableSuggestions?:readonly ViewAction[]}){
 const priorities=state?currentPriorities(state):[];
 const suggestions=availableSuggestions||picture.domains.flatMap(d=>d.actions);
 const {decisions,ownerWorks,ownerSuggestions,engineeringChecks}=projectAttention(state,picture.view?.origin==='archive'?[]:suggestions,workValid);
 const researchSuggestions=suggestions.filter(a=>a.actor==='研发');
 const outputs=picture.view?.value.outputs||[];
 return <div className="picture-overview">
 {picture.view?<div className="picture-summary"><div className="v6-section-head"><h3>当前项目认识</h3></div><RichText text={picture.view.value.summary} open={openEvidence}/><PictureOrigin picture={picture}/></div>:<div className="picture-summary"><h3>项目内容与实际成果</h3><p>以下展示已有资料与专业内容。尚未整理综合认识。</p></div>}
 {outputs.length>0?<section className="v6-section picture-outputs"><div className="v6-section-head"><h3>主要产出</h3><button onClick={()=>go('outputs')}>全部 ›</button></div><div className="picture-output-grid">{outputs.map(o=><article key={o.id}><strong>{o.title}</strong>{o.description&&<p>{o.description}</p>}<div className="v6-links">{o.sources.map(id=>{const source=picture.view!.value.sources.find(x=>x.id===id);return source?<button key={id} onClick={()=>openSource?openSource(id):source.url&&openEvidence(source.url)}>{source.title} ›</button>:null;})}</div></article>)}</div></section>:null}
 {(decisions.length+ownerWorks.length+ownerSuggestions.length)>0&&<section className="v6-section picture-owner"><div className="v6-section-head"><h3>需要你参与</h3></div>{decisions.map(d=><button className="v6-line" key={d.id} onClick={()=>go('managed-decision:'+d.id)}><span>{d.title}</span><small>负责人决定</small></button>)}{ownerWorks.map(w=><button className="v6-line" key={w.id} onClick={()=>go('managed-work:'+w.id)}><span>{w.title}</span><small>{w.state==='blocked'?'本人工作 · 等待':'本人工作'}</small></button>)}{ownerSuggestions.map(a=><button className="v6-line" key={a.id} onClick={()=>go('suggestion:'+a.id)}><span>{a.title}</span><small>建议 · 待核对</small></button>)}</section>}
 {(priorities.length>0||researchSuggestions.length>0)&&<section className="v6-section picture-focus"><div className="v6-section-head"><h3>当前发展重点</h3><button onClick={()=>go('works')}>研发工作 ›</button></div>{priorities.length?priorities.map(w=><button className="v6-line" key={w.id} onClick={()=>go('managed-work:'+w.id)}><span>{w.title}<small>{short(w.progress?.next||w.expected,160)}</small></span><small>{name(state,w)}</small></button>):researchSuggestions.slice(0,6).map(a=><button className="v6-line" key={a.id} onClick={()=>go('suggestion:'+a.id)}><span>{a.title}</span><small>{picture.view?.origin==='archive'?'历史研究建议':'研发建议'}</small></button>)}</section>}
 <section className="v6-section picture-domains"><div className="v6-section-head"><h3>各领域发展</h3><button onClick={()=>go('contents')}>项目内容 ›</button></div><DomainTable picture={picture} state={state} go={go} openEvidence={openEvidence}/></section>
 
 {engineeringChecks.length>0&&<details className="picture-origin"><summary>研发检查与等待（{engineeringChecks.length}）</summary>{engineeringChecks.map(w=><button className="v6-line" key={w.id} onClick={()=>go('managed-work:'+w.id)}><span>{w.title}</span><small>{name(state,w)}</small></button>)}</details>}
 {actions&&<details className="picture-origin"><summary>研发协作与认识维护</summary><div className="picture-actions">{actions}</div></details>}
 <div className="picture-workspace-context">{workspaces}</div>
 {picture.unassigned.filter(w=>w.state!=='cancelled').length>0&&<details open={!picture.domains.length?true:undefined} className="picture-origin"><summary>未归入专业领域的工作（{picture.unassigned.filter(w=>w.state!=='cancelled').length}）</summary>{picture.unassigned.filter(w=>w.state!=='cancelled').map(w=><button key={w.id} className="v6-line" onClick={()=>go('managed-work:'+w.id)}><span>{w.title}{w.progress&&<small className="picture-muted">{short(w.progress.finding,120)}</small>}</span><small>{name(state,w)}</small></button>)}</details>}
 </div>;
}
export function DomainPicture({domain,picture,state,go,openEvidence,openSource,children}:Props&{domain:Domain;openSource:(id:string)=>void;children?:ReactNode}){
 const d=domain;
 return <div className="picture-domain">
 {d.topic&&<section className="picture-summary"><PictureOrigin picture={picture}/><h3>{d.topic.state}</h3><RichText text={d.topic.understanding} open={openEvidence}/><h4>记录的差距</h4><RichText text={d.topic.gap||'无单独差距记录'} open={openEvidence}/><details><summary>领域目标</summary><RichText text={d.topic.goal} open={openEvidence}/></details></section>}
 {d.area?.body&&<RichText text={d.area.body} open={openEvidence}/>}
 {children}
 {d.sources.length>0&&<section className="v6-section"><h3>原始资料与依据</h3>{groupDomainSources(d.sources).map(group=><div className="domain-source-group" key={group.key}><button className="v6-line" onClick={()=>openSource(group.primary.id)}><span>{group.versions.find(v=>!v.id.startsWith('file:'))?.title||group.primary.title}</span><small>{group.versions.length>1?(group.primary.id.startsWith('file:')?'项目关联版本 ›':'引用版本 ›'):'阅读 ›'}</small></button>{group.versions.length>1&&<details className="picture-origin domain-source-versions"><summary>{group.versions.length} 项版本引用</summary>{group.versions.map(src=><button className="v6-line" key={src.id} onClick={()=>openSource(src.id)}><span>{src.id.startsWith('file:')?'项目关联':'研究或成果引用'} · {src.url?.split('/')[6]?.slice(0,12)||src.title}</span><small>阅读 ›</small></button>)}</details>}</div>)}</section>}
 {d.works.length>0&&<details className="v6-section picture-origin"><summary>关联研发工作（{d.works.length}）</summary>{d.works.map(w=><details key={w.id} className="picture-work"><summary>{w.title} · {name(state,w)}</summary>{w.progress&&<><RichText text={w.progress.finding} open={openEvidence}/><strong>差距</strong><RichText text={w.progress.gap} open={openEvidence}/><strong>下一步</strong><RichText text={w.progress.next} open={openEvidence}/></>}{w.submission&&<div className="v6-links"><span>{w.submission.version}</span>{(w.submission.reference.startsWith('https://github.com/')||parseLocalEvidence(w.submission.reference))&&<button onClick={()=>openEvidence(w.submission!.reference)}>成果原件 ↗</button>}</div>}<button onClick={()=>go('managed-work:'+w.id)}>工作详情与检查 ›</button></details>)}</details>}
 {d.actions.length>0&&<details className="v6-section picture-origin"><summary>已有研究建议（{d.actions.length}）</summary>{d.actions.map(a=><details className="picture-work" key={a.id}><summary>{a.title} · {a.actor}</summary><RichText text={a.reason} open={openEvidence}/>{a.evidence.map(id=><button key={id} onClick={()=>openSource(id)}>查看依据</button>)}</details>)}</details>}
 
 {d.records.filter(i=>i.kind!=='work').length>0&&<section className="v6-section"><h3>领域内记录</h3>{d.records.filter(i=>i.kind!=='work').map(i=><button className="v6-line" key={i.id} onClick={()=>go('item:'+i.id)}><span>{i.title}</span><small>{i.status}</small></button>)}</section>}
 {!d.topic&&!d.sources.length&&!d.records.length&&!d.works.length&&<p className="v6-muted">此领域尚未关联实际资料。</p>}
 </div>;
}
