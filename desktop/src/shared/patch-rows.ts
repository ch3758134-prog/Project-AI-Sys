export type PatchRow={text:string;kind:'metadata'|'hunk'|'context'|'add'|'remove';oldLine?:number;newLine?:number};

/** Interpret real unified diff rows; never infer line numbers outside a hunk. */
export function patchRows(patch:string):PatchRow[]{
 const lines=patch.split('\n');if(lines.at(-1)==='')lines.pop();
 let old=0,next=0,oldLeft=0,nextLeft=0;
 const rows:PatchRow[]=[];
 for(const text of lines){
  const h=/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(text);
  if(h){
   old=Number(h[1]);next=Number(h[3]);oldLeft=h[2]===undefined?1:Number(h[2]);nextLeft=h[4]===undefined?1:Number(h[4]);
   rows.push({text,kind:'hunk'});continue;
  }
  if(oldLeft>0&&nextLeft>0&&text.startsWith(' ')){rows.push({text,kind:'context',oldLine:old++,newLine:next++});oldLeft--;nextLeft--;}
  else if(oldLeft>0&&text.startsWith('-')){rows.push({text,kind:'remove',oldLine:old++});oldLeft--;}
  else if(nextLeft>0&&text.startsWith('+')){rows.push({text,kind:'add',newLine:next++});nextLeft--;}
  else{rows.push({text,kind:'metadata'});if(text.startsWith('diff --git ')){oldLeft=0;nextLeft=0;}}
 }
 return rows;
}
