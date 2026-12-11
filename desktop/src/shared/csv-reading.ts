export type CsvRow={cells:string[];line:number;endLine:number;raw:string};
export type CsvTable={rows:CsvRow[];columns:number;truncated:boolean;error?:string};
export type Delimiter=','|';'|'\t';
/** Quoted fields, embedded line endings, escaped quotes and original physical line numbers.
 * No evaluation of formulas or alteration of the source. */
export function parseCsv(text:string,delimiter:Delimiter=',',limits={rows:50000,columns:256,cells:500000}):CsvTable{
 const rows:CsvRow[]=[];let cells:string[]=[],field='',line=1,startLine=1,start=0,quoted=false,closed=false,total=0,columns=0,truncated=false,error:string|undefined;
 function pushField(){if(cells.length>=limits.columns||total>=limits.cells){truncated=true;return false;}cells.push(field);total++;field='';closed=false;return true;}
 function pushRow(end:number){if(rows.length>=limits.rows||!pushField()){truncated=true;return false;}rows.push({cells,line:startLine,endLine:line,raw:text.slice(start,end)});columns=Math.max(columns,cells.length);cells=[];return true;}
 for(let i=0;i<text.length;i++){
  const ch=text[i],newline=ch==='\r'||ch==='\n',step=ch==='\r'&&text[i+1]==='\n'?2:1;
  if(quoted){if(ch==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else if(newline){field+=text.slice(i,i+step);i+=step-1;line++;}else field+=ch;continue;}
  if(ch===delimiter){if(!pushField())break;continue;}
  if(newline){if(!pushRow(i))break;i+=step-1;line++;start=i+1;startLine=line;continue;}
  if(closed){error='第 '+line+' 行：引号结束后存在非分隔字符';break;}
  if(ch==='"'){if(field){error='第 '+line+' 行：字段中出现未转义引号';break;}quoted=true;continue;}
  field+=ch;
 }
 if(!error&&!truncated){if(quoted)error='第 '+startLine+' 行：引号未闭合';else if(start<text.length)pushRow(text.length);}
 return {rows,columns,truncated,error};
}
export function filteredRows(rows:readonly CsvRow[],query:string,sort?:{column:number;descending:boolean}):CsvRow[]{
 const q=query.trim().toLocaleLowerCase(),result=rows.filter(r=>!q||r.cells.some(v=>v.toLocaleLowerCase().includes(q)));
 if(sort)result.sort((a,b)=>{const x=a.cells[sort.column]||'',y=b.cells[sort.column]||'';const order=x.localeCompare(y,'zh-CN',{numeric:true});return (sort.descending?-order:order)||a.line-b.line;});
 return result;
}
