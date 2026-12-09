export type SourceBlock={start:number;end:number};
export function sourceBlock(start:unknown,end:unknown):SourceBlock|undefined{
 const a=typeof start==='number'?start:Number(start),b=typeof end==='number'?end:Number(end);
 return Number.isSafeInteger(a)&&a>=1&&Number.isSafeInteger(b)&&b>=a?{start:a,end:b}:undefined;
}
export function locateSourceBlock(blocks:readonly SourceBlock[],line:number):number{
 if(!Number.isSafeInteger(line)||line<1)return -1;
 let index=-1,distance=Infinity,width=Infinity;
 for(let i=0;i<blocks.length;i++){
  const b=blocks[i],d=line<b.start?b.start-line:line>b.end?line-b.end:0,w=b.end-b.start;
  if(d<distance||d===distance&&w<width){index=i;distance=d;width=w;}
 }
 return index;
}
/** Use the actual Markdown parser's source positions, never estimated scroll ratios. */
export function markSourceLines(){
 return (tree:unknown)=>{
  const tags=new Set(['h1','h2','h3','h4','h5','h6','p','li','blockquote','pre','table','tr','hr']);
  type Node={type?:string;tagName?:string;position?:{start?:{line?:number};end?:{line?:number}};properties?:Record<string,unknown>;children?:Node[]};
  function visit(node:Node){
   if(node.type==='element'&&tags.has(node.tagName||'')){
    const b=sourceBlock(node.position?.start?.line,node.position?.end?.line);
    if(b)node.properties={...node.properties,'data-source-start':b.start,'data-source-end':b.end};
   }
   for(const child of node.children||[])visit(child);
  }
  if(tree&&typeof tree==='object')visit(tree as Node);
 };
}
