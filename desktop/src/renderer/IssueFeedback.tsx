import {useEffect,useState} from 'react';
import type {IssueDiscussion} from '../shared/types.ts';
import {Reader} from './Reader';

export function IssueFeedback({pid,itemId,url,onError,onDocument}:{pid:string;itemId:string;url:string;onError:(s:string)=>void;onDocument:(s:string)=>boolean}){
    const [data,setData]=useState<IssueDiscussion>(),[error,setError]=useState(''),[selected,setSelected]=useState<number>(),[attempt,setAttempt]=useState(0),[loading,setLoading]=useState(true);
    useEffect(()=>{
        let live=true;setLoading(true);setError('');
        void window.pais.issueDiscussion(pid,itemId).then(d=>{
            if(live){setData(d);setSelected(n=>d.comments.some(c=>c.id===n)?n:d.comments.at(-1)?.id);}
        }).catch(e=>{if(live)setError(String(e));}).finally(()=>{if(live)setLoading(false);});
        return()=>{live=false;};
    },[pid,itemId,attempt]);
    const c=data?.comments.find(c=>c.id===selected);
    return <div className="v7-feedback">
        <div className="v7-feedback-tools"><strong>共享协作反馈</strong><button disabled={loading} onClick={()=>setAttempt(n=>n+1)}>{loading?'读取中…':'刷新'}</button><button onClick={()=>void window.pais.openLink(url).catch(e=>onError(String(e)))}>GitHub 原件 / 回复 ↗</button><span className="grow"/>{data&&<small>{data.comments.length} 条{data.truncated?'（仅前500条）':''} · {new Date(data.observedAt).toLocaleString('zh-CN')}</small>}</div>
        {error&&<div className="inline-error">{error}{data?'；保留本次打开时的上次结果。':''}</div>}
        {data&&data.comments.length>0?<><div className="v7-feedback-list">{[...data.comments].reverse().map(x=><button className={x.id===selected?'active':''} key={x.id} onClick={()=>setSelected(x.id)}><strong>{x.author}</strong><span>{x.body.replace(/\s+/g,' ').slice(0,100)||'（空正文）'}</span><small>{new Date(x.createdAt).toLocaleDateString('zh-CN')}</small></button>)}</div>{c&&<Reader key={c.id+':'+c.updatedAt} text={c.body} identity={pid+':comment:'+c.id+':'+c.updatedAt} source={c.url} onError={onError} onDocument={onDocument}/>}</>:!loading&&!error?<p className="v6-muted">该 Issue 暂无评论。</p>:null}
    </div>;
}
