import {RichText} from './MarkdownContent';
import {parseLocalEvidence} from '../shared/local-evidence.ts';
import type {ReactNode} from 'react';
import type {Domain,Picture} from '../shared/project-picture.ts';
import type {State,Work} from '../shared/management.ts';
import {workValid} from '../shared/management.ts';
import {currentPriorities} from '../shared/continuity.ts';
const workNames={planned:'待准备',ready:'待分配',assigned:'待开展',active:'进行中',blocked:'等待',submitted:'已提交',review:'检查中',accepted:'已接受',cancelled:'取消'} as const;
type Props={picture:Picture;state?:State;go:(r:string)=>void;openEvidence:(url:string)=>void};
function short(s:string,n=160){return s.length>n?s.slice(0,n)+'…':s;}
function name(s:State|undefined,w:Work){return w.state==='accepted'&&s&&!workValid(s,w)?'接受需复核':workNames[w.state];}
export function PictureOrigin({picture}:{picture:Picture}){
 const v=picture.view?.value;if(!v)return null;
 return <details className="picture-origin"><summary>{picture.label} · {new Date(v.asOf).toLocaleDateString('zh-CN')}</summary><p>以下认识对应整理时的依据，不是当前验证结论。</p>{picture.changed.length>0&&<p>已观察到版本变化：{picture.changed.join('、')}</p>}{picture.unknown.length>0&&<p>尚未核对的来源：{picture.unknown.join('、')}</p>}{v.basis.map(b=><div key={b.ref}><code>{b.ref} @ {b.sha.slice(0,12)}</code></div>)}</details>;
}
export function DomainTable({picture,state,go,openEvidence}:Props){
 const depth=(d:Domain)=>{let n=0,p=d.parent;while(p&&n<20){n++;p=picture.domains.find(x=>x.route===p)?.parent||'';}return n;};
 const ordered:Domain[]=[];function visit(parent:string){for(const d of picture.domains.filter(x=>x.parent===parent)){ordered.push(d);visit(d.route);}}visit('');
 return <div className="picture-table"><table><thead><tr><th>项目领域</th><th>已有认识与基础</th><th>记录的关键差距</th><th>成果与工作</th></tr></thead><tbody>{ordered.map(d=><tr key={d.route}><td><button className="picture-link" style={{marginLeft:Math.min(depth(d),4)*12}} onClick={()=>go(d.route)}>{d.title} ›</button>{d.topic&&<small>{d.topic.state}</small>}</td><td>{d.topic?short(d.topic.understanding):d.area?.body?short(d.area.body):d.sources.length||d.records.length?'已有原件与关联记录':'—'}{d.latest?.progress&&<button className="picture-link picture-update" onClick={()=>go('managed-work:'+d.latest!.id)}>较新阶段记录：{short(d.latest.progress.finding,80)} ›</button>}</td><td>{d.topic?.gap?short(d.topic.gap):'—'}{d.latest?.progress&&<small>阶段差距：{short(d.latest.progress.gap,80)}</small>}</td><td>{d.submissions.slice(0,2).map(w=><div className="picture-artifact" key={w.id}><button title={w.title+' · '+w.submission!.version} className="picture-link" onClick={()=>go('managed-work:'+w.id)}>{name(state,w)} · {short(w.title,24)} ›</button>{(w.submission!.reference.startsWith('https://github.com/')||parseLocalEvidence(w.submission!.reference))&&<button className="picture-link" title={w.submission!.reference} onClick={()=>openEvidence(w.submission!.reference)}>成果原件 ↗</button>}</div>)}{d.works.length?<button className="picture-link" onClick={()=>go(d.route)}>{d.works.length} 项关联工作 ›</button>:d.records.length?<button className="picture-link" onClick={()=>go(d.route)}>{d.records.length} 条关联记录 ›</button>:d.sources.length?<button className="picture-link" onClick={()=>go(d.route)}>{d.sources.length} 份关联资料 ›</button>:'—'}</td></tr>)}</tbody></table>{!ordered.length&&<p className="v6-muted">还没有项目内容结构。可从已有专业资料组织内容，而非重新填写工作进度。</p>}</div>;
}
export function ProjectPicture({picture,state,go,openEvidence,actions}:Props&{actions?:ReactNode}){
 const priorities=state?currentPriorities(state):[],needs=state?.works.filter(w=>['submitted','review','blocked'].includes(w.state)||w.state==='accepted'&&!workValid(state,w))||[],decisions=state?.decisions.filter(d=>d.state==='pending')||[];
 const suggestions=picture.domains.flatMap(d=>d.actions);
 return <div className="picture-overview">
 {picture.view?<div className="picture-summary"><div className="v6-section-head"><h3>项目发展概况</h3><span className="picture-muted">{picture.label} · {new Date(picture.view.value.asOf).toLocaleDateString('zh-CN')}</span></div><p>{short(picture.view.value.summary,360)}</p>{picture.view.value.summary.length>360&&<details><summary>完整项目认识</summary><RichText text={picture.view.value.summary} open={openEvidence}/></details>}<PictureOrigin picture={picture}/></div>:<div className="picture-summary"><h3>项目内容与实际成果</h3><p>尚无综合认识；以下直接展示已有领域、原件及正式工作，不推断完成度。</p></div>}
 <div className="picture-actions">{actions}</div>
<div className="picture-focus picture-attention"><section><h3>{priorities.length?'近期研发重点':'待核对的研发建议'} <small>{priorities.length||suggestions.length}</small></h3>{priorities.length?priorities.map(w=><button className="picture-link picture-action" key={w.id} onClick={()=>go('managed-work:'+w.id)}>{w.title}<small>{short(w.progress?.next||w.expected,100)}</small></button>):suggestions.length?<><small className="picture-muted">{picture.label||'已有认识'}中的建议，尚非正式安排</small>{suggestions.slice(0,6).map(a=><button className="picture-link picture-action" key={a.id} onClick={()=>go('suggestion:'+a.id)}>{a.title}<small>{a.actor}</small></button>)}</>:<p className="v6-muted">尚未记录近期重点或研究建议</p>}</section><section><h3>待决定与检查 <small>{decisions.length+needs.length}</small></h3>{decisions.map(d=><button className="picture-link picture-action" key={d.id} onClick={()=>go('managed-decision:'+d.id)}>{d.title}<small>负责人决定</small></button>)}{needs.map(w=><button className="picture-link picture-action" key={w.id} onClick={()=>go('managed-work:'+w.id)}>{w.title}<small>{name(state,w)}</small></button>)}{!needs.length&&!decisions.length&&<p className="v6-muted">无已记录待处理事项</p>}</section></div>
 <section className="v6-section picture-domains"><div className="v6-section-head"><h3>各领域发展</h3><button onClick={()=>go('contents')}>项目内容 ›</button></div><DomainTable picture={picture} state={state} go={go} openEvidence={openEvidence}/></section>
 
 {picture.unassigned.filter(w=>w.state!=='cancelled').length>0&&<details open={!picture.domains.length?true:undefined} className="picture-origin"><summary>未归入专业领域的工作（{picture.unassigned.filter(w=>w.state!=='cancelled').length}）</summary>{picture.unassigned.filter(w=>w.state!=='cancelled').map(w=><button key={w.id} className="v6-line" onClick={()=>go('managed-work:'+w.id)}><span>{w.title}{w.progress&&<small className="picture-muted">{short(w.progress.finding,120)}</small>}</span><small>{name(state,w)}</small></button>)}</details>}
 </div>;
}
export function DomainPicture({domain,picture,state,go,openEvidence,openSource,children}:Props&{domain:Domain;openSource:(id:string)=>void;children?:ReactNode}){
 const d=domain;
 return <div className="picture-domain">
 {d.topic&&<section className="picture-summary"><PictureOrigin picture={picture}/><h3>{d.topic.state}</h3><RichText text={d.topic.understanding} open={openEvidence}/><h4>记录的差距</h4><RichText text={d.topic.gap||'无单独差距记录'} open={openEvidence}/><details><summary>领域目标</summary><RichText text={d.topic.goal} open={openEvidence}/></details></section>}
 {d.area?.body&&<RichText text={d.area.body} open={openEvidence}/>}
 {children}
 {d.works.length>0&&<section className="v6-section"><h3>关联研发工作</h3>{d.works.map(w=><details key={w.id} className="picture-work"><summary>{w.title} · {name(state,w)}</summary>{w.progress&&<><RichText text={w.progress.finding} open={openEvidence}/><strong>差距</strong><RichText text={w.progress.gap} open={openEvidence}/><strong>下一步</strong><RichText text={w.progress.next} open={openEvidence}/></>}{w.submission&&<div className="v6-links"><span>{w.submission.version}</span>{(w.submission.reference.startsWith('https://github.com/')||parseLocalEvidence(w.submission.reference))&&<button onClick={()=>openEvidence(w.submission!.reference)}>成果原件 ↗</button>}</div>}<button onClick={()=>go('managed-work:'+w.id)}>工作详情与检查 ›</button></details>)}</section>}
 {d.actions.length>0&&<section className="v6-section"><h3>已有研究建议</h3>{d.actions.map(a=><details className="picture-work" key={a.id}><summary>{a.title} · {a.actor}</summary><RichText text={a.reason} open={openEvidence}/>{a.evidence.map(id=><button key={id} onClick={()=>openSource(id)}>查看依据</button>)}</details>)}</section>}
 {d.sources.length>0&&<section className="v6-section"><h3>原始资料与依据</h3>{d.sources.map(src=><button className="v6-line" key={src.id} onClick={()=>openSource(src.id)}><span>{src.title}</span><small>阅读 ›</small></button>)}</section>}
 {d.records.filter(i=>i.kind!=='work').length>0&&<section className="v6-section"><h3>领域内记录</h3>{d.records.filter(i=>i.kind!=='work').map(i=><button className="v6-line" key={i.id} onClick={()=>go('item:'+i.id)}><span>{i.title}</span><small>{i.status}</small></button>)}</section>}
 {!d.topic&&!d.sources.length&&!d.records.length&&!d.works.length&&<p className="v6-muted">此领域尚未关联实际资料。</p>}
 </div>;
}
