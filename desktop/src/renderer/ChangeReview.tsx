import {parseLocalEvidence} from '../shared/local-evidence.ts';
import {useState} from 'react';
import {reviewChanges,reviewCursor} from '../shared/change-review.ts';
import type {ReviewCursor,ChangeRow} from '../shared/change-review.ts';
import type {ManagementView} from '../main/management-store.ts';

type Props={view:ManagementView;cursor?:ReviewCursor;compact?:boolean;acknowledge:(c:ReviewCursor)=>void;go:(r:string)=>void;openEvidence:(url:string)=>void};
const names={work:'工作',goal:'目标',decision:'决定',project:'项目'};
export function ChangeReview({view,cursor,compact=false,acknowledge,go,openEvidence}:Props){
 const [category,setCategory]=useState<'all'|ChangeRow['category']>('all'),[limit,setLimit]=useState(30);
 if(!view.journal)return null;
 const result=reviewChanges(view.journal,cursor),next=reviewCursor(view.journal),rows=result.rows.filter(r=>category==='all'||r.category===category);
 const header=result.initial?'首次查看 · 已有 '+result.total+' 条管理记录':'已阅至修订 '+result.from+' · 新增 '+result.rows.length+' 条记录';
 return <section className="v6-section m5-review"><div className="v6-section-head"><h3>{compact?'管理变化':'尚未阅览的管理记录'}</h3><div className="v6-links">{compact&&<button onClick={()=>go('history')}>查看变化 ›</button>}{!compact&&next&&result.rows.length>0&&<button onClick={()=>acknowledge(next)}>标记已阅至当前版本</button>}</div></div>
 <p className="m2-caption">{header}{view.state==='failed'?' · 刷新失败，以下为已取得版本':''}</p>
 {result.invalidatedWorks.length+result.invalidatedGoals.length>0&&<div className="m5-invalid"><strong>接受决定需复核</strong>{result.invalidatedWorks.map(w=><button key={w.id} onClick={()=>go('managed-work:'+w.id)}>{w.title} ›</button>)}{result.invalidatedGoals.map(g=><button key={g.id} onClick={()=>go('plan')}>{g.title} ›</button>)}</div>}
 {!compact&&<><p className="v6-muted">已阅仅表示你已查看这批记录，不代表同意、检查或接受成果，也不改变共享项目。</p><div className="v6-filter"><select value={category} onChange={e=>{setCategory(e.target.value as typeof category);setLimit(30);}}><option value="all">全部变化</option>{Object.entries(names).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></div></>}
 {rows.slice(0,compact?3:limit).map(r=>compact?<button key={r.id} className="v6-line" onClick={()=>go(r.route)}><span>{r.title}</span><small>{new Date(r.at).toLocaleDateString('zh-CN')} · {r.actor}</small></button>:<details className="m2-block" key={r.id}><summary>{r.title}</summary><p className="m2-caption">{new Date(r.at).toLocaleString('zh-CN')} · {r.actor} · {names[r.category]}</p><p className="m5-detail">{r.detail}</p><div className="v6-links"><button onClick={()=>go(r.route)}>进入关联对象 ›</button>{r.reference&&((r.reference.startsWith('https://github.com/')||parseLocalEvidence(r.reference))?<button onClick={()=>openEvidence(r.reference!)}>查看当时依据 ↗</button>:<span>{r.reference}</span>)}</div></details>)}
 {!rows.length&&<p className="v6-muted">{result.rows.length?'该分类无新增记录。':'没有尚未阅览的管理记录。'}</p>}{!compact&&rows.length>limit&&<button onClick={()=>setLimit(n=>n+30)}>查看更多（剩余 {rows.length-limit} 条）</button>}
 </section>;
}
