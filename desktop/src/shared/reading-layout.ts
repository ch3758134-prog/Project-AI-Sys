export type SidebarMode='project'|'files'|'resources';
export function sidebarFor(route:string,isDocument:boolean):SidebarMode{
 return route.startsWith('engine-file:')?'files':isDocument?'resources':'project';
}
export function rememberTab(tabs:readonly string[],route:string,limit=30):string[]{
 if(tabs.includes(route))return [...tabs];
 return [...tabs.slice(-Math.max(0,limit-1)),route].slice(-limit);
}
export function visibleTabs(pinned:readonly string[],opened:readonly string[],current:string,isDocument:boolean,valid:(r:string)=>boolean):string[]{
 return [...new Set([...pinned,...opened,...(isDocument?[current]:[])])].filter(valid);
}
export function nextAfterClose(tabs:readonly string[],route:string):string|undefined{
 const idx=tabs.indexOf(route);
 return idx<0?undefined:tabs[idx-1]||tabs[idx+1];
}
export function paneRatio(value:number):number{return Number.isFinite(value)?Math.min(75,Math.max(25,value)):50;}
