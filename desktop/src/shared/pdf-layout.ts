export type PageSize={width:number;height:number};
export function pageScale(size:PageSize,fit:boolean,width:number,scale:number,pixelBudget=4000000):number{
 const requested=fit&&width>40?(width-32)/size.width:scale;
 return Math.min(Math.max(.25,Math.min(3,requested)),Math.sqrt(pixelBudget/(size.width*size.height)));
}
export function pageWindow(page:number,count:number,radius=2):number[]{
 if(!Number.isSafeInteger(count)||count<1)return [];
 const center=Math.max(1,Math.min(count,Math.floor(page)||1)),r=Math.max(0,Math.min(4,Math.floor(radius)||0));
 return Array.from({length:Math.min(count,center+r)-Math.max(1,center-r)+1},(_,i)=>Math.max(1,center-r)+i);
}
export function nearestPage(top:number,rows:readonly {page:number;top:number;bottom:number}[]):number|undefined{
 return rows.reduce<{page:number;distance:number}|undefined>((best,row)=>{
  const distance=top<row.top?row.top-top:top>row.bottom?top-row.bottom:0;
  return !best||distance<best.distance?{page:row.page,distance}:best;
 },undefined)?.page;
}
