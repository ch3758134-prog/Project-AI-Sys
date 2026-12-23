import {useMemo,useState} from 'react';
import type {Source} from '../shared/types.ts';
import {parseCsv,filteredRows} from '../shared/csv-reading.ts';
import type {Delimiter,CsvRow} from '../shared/csv-reading.ts';
import {DeferredCodeView} from './DeferredCodeView';
const PAGE=100;
export function CsvReader({source,identity,line,onExcerpt}:{source:Source;identity:string;line?:number;onExcerpt?:(q:string,h:string)=>void}){
 const [delimiter,setDelimiter]=useState<Delimiter>(','),[header,setHeader]=useState(true),[query,setQuery]=useState(''),[page,setPage]=useState(0),[raw,setRaw]=useState(!!line),[sort,setSort]=useState<{column:number;descending:boolean}>(),[selected,setSelected]=useState<CsvRow>();
 const parsed=useMemo(()=>parseCsv(source.text,delimiter),[source.text,delimiter]);
 const rows=useMemo(()=>filteredRows(parsed.rows.slice(header?1:0),query,sort),[parsed,header,query,sort]);
 const pages=Math.max(1,Math.ceil(rows.length/PAGE)),current=Math.min(page,pages-1);
 function reset(){setPage(0);setSelected(undefined);}
 function quote(){if(selected)onExcerpt?.(selected.raw.slice(0,4000),source.path+' : '+selected.line+'–'+selected.endLine);}
 return <div className="asset-reader csv-reader"><div className="toolbar asset-tools"><button className={!raw?'chosen':''} onClick={()=>setRaw(false)}>表格</button><button className={raw?'chosen':''} onClick={()=>setRaw(true)}>原文</button>{!raw&&<><select aria-label="分隔符" value={delimiter} onChange={e=>{setDelimiter(e.target.value as Delimiter);setSort(undefined);reset();}}><option value=",">逗号</option><option value=";">分号</option><option value="&#9;">制表符</option></select><label><input type="checkbox" checked={header} onChange={e=>{setHeader(e.target.checked);reset();}}/>首行为表头</label><input placeholder="筛选行" value={query} onChange={e=>{setQuery(e.target.value);reset();}}/><span className="grow"/>{onExcerpt&&<button disabled={!selected} onClick={quote}>摘录选中行</button>}</>}</div>
 {raw?<DeferredCodeView source={source} identity={identity+':raw'} line={line||selected?.line} onExcerpt={onExcerpt}/>:<>{(parsed.error||parsed.truncated)&&<div className="csv-warning">{parsed.error||'达到表格读取上限'}，仅显示已解析行，可切换原文。</div>}<div className="csv-scroll"><table><thead><tr><th>原文行</th>{Array.from({length:parsed.columns},(_,i)=><th key={i}><button title="按列排序" onClick={()=>{setSort(v=>({column:i,descending:v?.column===i?!v.descending:false}));reset();}}>{(header?parsed.rows[0]?.cells[i]:undefined)||('列 '+(i+1))}{sort?.column===i?(sort.descending?' ↓':' ↑'):''}</button></th>)}</tr></thead><tbody>{rows.slice(current*PAGE,(current+1)*PAGE).map(r=><tr key={r.line} className={selected?.line===r.line?'selected':''} onClick={()=>setSelected(r)}><td><button title="查看原始行" onClick={()=>{setSelected(r);setRaw(true);}}>{r.line}</button></td>{Array.from({length:parsed.columns},(_,i)=><td key={i}>{r.cells[i]??''}</td>)}</tr>)}</tbody></table>{!rows.length&&<p className="v6-muted">没有符合条件的数据行。</p>}</div><div className="toolbar asset-tools"><span>{rows.length} 行 · {parsed.columns} 列</span><span className="grow"/><button disabled={current===0} onClick={()=>setPage(current-1)}>上一页</button><span>{current+1} / {pages}</span><button disabled={current+1>=pages} onClick={()=>setPage(current+1)}>下一页</button></div></>}
 </div>;
}
