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

/** Restore presentation settings only; never touch routes, tabs, notes or actual project records. */
export function isPanePreference(key:string,pid:string):boolean{
 const prefix='desk6.'+pid+'.';
 return !!pid&&(key.startsWith(prefix+'navWidth.')||key.startsWith(prefix+'relationWidth.')||key===prefix+'sideWidth'||key===prefix+'inspectorWidth'||key.startsWith('layout.split.'+pid+'.'))||['layout.reader.outline','layout.reader.rawRatio','layout.code.outline','layout.pdf.outline','layout.pdf.text'].includes(key);
}
export function readerPaneBudget(available:number,preferred:number,otherOpen:boolean){
 const max=Math.max(100,Math.min(380,Math.floor((available-240)/(otherOpen?2:1)),Math.floor(available*.36)));
 return {width:paneWidth(preferred,100,max,190),max};
}

/** A reading editor shares the surface only when both actual activities fit. */
export function readingEditorBudget(available:number,preferred=420){
 const minimumReader=420,minimumEditor=320,gap=1;
 const width=Math.max(0,Number.isFinite(available)?available:0);
 const docked=width>=minimumReader+minimumEditor+gap;
 const max=docked?Math.min(620,width-minimumReader-gap):0;
 return {docked,width:docked?paneWidth(preferred,minimumEditor,max,420):0,max};
}
