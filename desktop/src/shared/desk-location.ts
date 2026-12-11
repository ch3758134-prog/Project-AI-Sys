/** A workspace location includes the selected context and exact evidence position. */
export type ReadingPosition={revision?:string;location?:string};
export type DeskLocation={route:string;scope:string;position?:ReadingPosition};
export function locationFor(route:string,scope:string,position?:ReadingPosition):DeskLocation{
 return {route,scope:route==='home'?'':scope,...(position&&(position.revision||position.location)?{position:{revision:position.revision||undefined,location:position.location||undefined}}:{})};
}
export function sameLocation(a:DeskLocation,b:DeskLocation):boolean{
 return a.route===b.route&&a.scope===b.scope&&a.position?.revision===b.position?.revision&&a.position?.location===b.position?.location;
}
export function appendLocation(history:DeskLocation[],current:DeskLocation):DeskLocation[]{
 return sameLocation(history.at(-1)||{route:'',scope:''},current)?history:[...history.slice(-99),current];
}
/** A restored preference is not authority: the renderer still resolves the actual object. */
export function parseLocation(raw:unknown):DeskLocation|undefined{
 if(!raw||typeof raw!=='object')return;
 const v=raw as Partial<DeskLocation>;
 if(typeof v.route!=='string'||!v.route||v.route.length>4096||typeof v.scope!=='string'||v.scope.length>300)return;
 const p=v.position;
 if(p!==undefined&&(!p||typeof p!=='object'||p.revision!==undefined&&(typeof p.revision!=='string'||p.revision.length>300)||p.location!==undefined&&(typeof p.location!=='string'||p.location.length>4000)))return;
 return locationFor(v.route,v.scope,p);
}
export function sourcePosition(url:string,path:string):ReadingPosition|undefined{
 try{
  const h=new URL(url).hash;
  const l=/^#L([1-9]\d*)(?:-L?[1-9]\d*)?$/.exec(h),p=/^#page=([1-9]\d*)$/.exec(h);
  if(l&&Number.isSafeInteger(Number(l[1])))return {location:path+' : '+l[1]};
  if(p&&Number.isSafeInteger(Number(p[1])))return {location:'PDF 第 '+p[1]+' 页'};
  if(h.length>1&&/\.(md|markdown|html?|htm)$/i.test(path))return {location:'#'+decodeURIComponent(h.slice(1))};
 }catch{}
 return undefined;
}

/** A return to an open reader uses its saved scroll/cursor state, not the old entry anchor.
 * Exact evidence navigation continues to use locationFor directly. */
export function resumeReading(v:DeskLocation):DeskLocation{
 return locationFor(v.route,v.scope,v.position?.revision?{revision:v.position.revision}:undefined);
}
export function changeReadingRevision(v:DeskLocation,revision:string):DeskLocation{
 return locationFor(v.route,v.scope,revision?{revision}:undefined);
}
