import {useEffect,useState} from 'react';
import type {RecordRevision} from '../main/record-history.ts';
import {Reader} from './Reader';
import {ResearchSources} from './ResearchSources';
import type {ResearchReference} from '../shared/research-references.ts';
type Props={openReference?:(r:ResearchReference)=>void;pid:string;itemId:string;revision:string;location?:string;onError:(s:string)=>void;follow:(s:string)=>boolean;current:()=>void;excerpt:(q:string,h:string,revision:string)=>void};
export function RecordRevisionView({pid,itemId,revision,location,onError,follow,current,excerpt,openReference}:Props){
 const [record,setRecord]=useState<RecordRevision>(),[error,setError]=useState('');
 const line=location?Number(/:\s*(\d+)(?:[–-]|$)/.exec(location)?.[1])||undefined:undefined;
 useEffect(()=>{let alive=true;setRecord(undefined);setError('');void window.pais.readRecordRevision(pid,itemId,revision).then(r=>{if(alive)setRecord(r);}).catch(e=>{if(alive)setError(String(e));});return()=>{alive=false;};},[pid,itemId,revision]);
 return <div className="asset-reader"><div className="asset-version"><strong>{record?.title||'引用记录'}</strong><span>记录版本：{new Date(revision).toLocaleString('zh-CN')}</span><button onClick={current}>查看当前记录</button></div>{error?<div className="v6-content"><p className="inline-error">无法取得确切历史正文：{error}</p><p>原引用仍保留；不会用当前正文替代。</p></div>:!record?<div className="v6-content">读取原记录…</div>:<><div className="asset-version"><span>{record.status}{record.version?' · 产品版本 '+record.version:''}</span></div><ResearchSources references={record.references} open={openReference}/><Reader identity={pid+':'+itemId+':'+revision} text={record.body} source={record.source} initialHeading={line?undefined:location} initialLine={line} onError={onError} onDocument={follow} onExcerpt={(q,h)=>excerpt(q,h,revision)}/></>}</div>;
}
