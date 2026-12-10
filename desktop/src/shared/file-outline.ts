export type FileSymbol={name:string;kind:string;line:number};
export type OutlineResult={symbols:FileSymbol[];limited:boolean};
/** C file-level lexical candidates only, not an AST or a compiled semantic index. */
export function cOutline(text:string,limit=1000):OutlineResult{
 const symbols:FileSymbol[]=[];let limited=false;
 const emit=(name:string,kind:string,line:number)=>{if(symbols.length>=limit){limited=true;return;}symbols.push({name,kind,line});};
 const clean=text.replace(/\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\r\n]*|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g,m=>m.replace(/[^\r\n]/g,' '));
 const original=text.split(/\r\n|\r|\n/),lines=clean.split(/\r\n|\r|\n/);
 let continued=false,depth=0,head:{name:string;line:number}[]=[];
 const control=new Set(['if','for','while','switch','sizeof','_Alignof','return','do','else']);
 for(let i=0;i<lines.length&&!limited;i++){
  const line=lines[i],raw=original[i];
  if(continued){continued=/\\\s*$/.test(raw);continue;}
  if(/^\s*#/.test(line)){
   const macro=/^\s*#\s*define\s+([A-Za-z_]\w*)/.exec(line);
   const include=/^\s*#\s*include\s*(?:"([^"]+)"|<([^>]+)>)/.exec(raw);
   if(macro)emit(macro[1],'宏',i+1);else if(include)emit(include[1]||include[2],'头文件',i+1);
   continued=/\\\s*$/.test(raw);continue;
  }
  for(const match of line.matchAll(/[A-Za-z_]\w*|[{}();=,*\[\]]|[^\s]/g)){
   const token=match[0];
   if(token==='{'){
    if(depth===0){
     if(head.at(-1)?.name===')'&&!head.some(t=>t.name==='=')){
      let balance=0,open=-1;
      for(let n=head.length-1;n>=0;n--){if(head[n].name===')')balance++;else if(head[n].name==='('&&--balance===0){open=n;break;}}
      const candidate=head[open-1];if(open>1&&candidate&&/^[A-Za-z_]\w*$/.test(candidate.name)&&!control.has(candidate.name))emit(candidate.name,'函数候选',candidate.line);
     }
     head=[];
    }
    depth++;continue;
   }
   if(token==='}'){depth=Math.max(0,depth-1);if(!depth)head=[];continue;}
   if(depth)continue;
   if(token===';'){head=[];continue;}
   if(head.length>=2048){head=[];continue;}
   head.push({name:token,line:i+1});
  }
 }
 return {symbols,limited};
}

/** Convert the TypeScript language service navigation tree, excluding its synthetic file root. */
type NavigationItem={text:string;kind:string;spans?:readonly {start:number}[];nameSpan?:{start:number};childItems?:readonly NavigationItem[]};
export function navigationOutline(tree:NavigationItem|undefined,lineAt:(offset:number)=>number,textLength:number,limit=1000):OutlineResult{
 const symbols:FileSymbol[]=[];const seen=new Set<string>();let limited=false;
 function walk(items:readonly NavigationItem[],depth:number){
  if(depth>30){if(items.length)limited=true;return;}
  for(const item of items){
   if(limited)return;
   const start=item.nameSpan?.start??item.spans?.[0]?.start;
   if(item.text&&typeof start==='number'&&Number.isInteger(start)&&start>=0&&start<=textLength){
    const line=lineAt(start),key=item.text+':'+line;
    if(!seen.has(key)){
     if(symbols.length>=limit){limited=true;return;}
     seen.add(key);symbols.push({name:item.text,kind:item.kind||'符号',line});
    }
   }
   if(item.childItems)walk(item.childItems,depth+1);
  }
 }
 walk(tree?.childItems??[],0);
 return {symbols:symbols.sort((a,b)=>a.line-b.line),limited};
}
