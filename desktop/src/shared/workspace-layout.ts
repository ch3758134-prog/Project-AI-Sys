/** UI-only layout policy: a pane preference is not a minimum requirement on a small screen. */
export function paneWidth(value:number,min:number,max:number,fallback:number):number{
 const safe=Number.isFinite(value)&&value>0?value:fallback;
 return Math.round(Math.max(min,Math.min(max,safe)));
}
export function splitBudget(available:number,preferred:number,min=160,max=480,detailMin=320){
 const stacked=available<min+detailMin+6;
 const ceiling=Math.max(min,Math.min(max,available-detailMin-6));
 return {stacked,width:paneWidth(preferred,min,ceiling,min),max:ceiling};
}
export function shellBudget(available:number,nav:number,inspector:number,navVisible:boolean,compare:boolean){
 const mainMin=compare?680:540;
 const navMax=Math.max(150,Math.min(460,available-mainMin-5));
 const navWidth=paneWidth(nav,150,navMax,240);
 const remaining=available-(navVisible?navWidth+5:0);
 const inspectorOverlay=remaining<mainMin+205;
 const inspectorMax=inspectorOverlay?Math.max(180,Math.min(480,remaining-20)):Math.min(480,remaining-mainMin-5);
 return {navWidth,navMax,inspectorOverlay,inspectorWidth:paneWidth(inspector,180,inspectorMax,280),inspectorMax};
}
