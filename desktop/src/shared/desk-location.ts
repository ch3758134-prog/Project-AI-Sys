/** A workspace location includes the selected context and exact evidence position. */
export type ReadingPosition={revision?:string;location?:string};
export type DirectoryLocation={repo:string;sha:string;path:string};
export type DeskLocation={route:string;scope:string;position?:ReadingPosition;directory?:DirectoryLocation};
/** Directory state is an exact observed Git identity, never a new data authority. */
export function parseDirectoryLocation(raw:unknown):DirectoryLocation|undefined{
 if(!raw||typeof raw!=='object')return;
 const v=raw as Partial<DirectoryLocation>;
 if(typeof v.repo!=='string'||!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(v.repo)||v.repo.split('/').some(x=>x==='.'||x==='..')||typeof v.sha!=='string'||!/^[a-f0-9]{40}$/.test(v.sha)||typeof v.path!=='string'||v.path.length>2048)return;
 if(v.path&&v.path.split('/').some(x=>!x||x==='.'||x==='..'||x.toLowerCase()==='.git'||/[\\:\x00-\x1f]/.test(x)))return;
 return {repo:v.repo.toLowerCase(),sha:v.sha,path:v.path};
}
export function locationFor(route:string,scope:string,position?:ReadingPosition,directory?:DirectoryLocation):DeskLocation{
 const fixed=route==='resources'?parseDirectoryLocation(directory):undefined;
 return {route,scope:route==='home'||fixed?'':scope,...(fixed?{directory:fixed}:{}),...(position&&(position.revision||position.location)?{position:{revision:position.revision||undefined,location:position.location||undefined}}:{})};
}
export function sameLocation(a:DeskLocation,b:DeskLocation):boolean{
 return a.route===b.route&&a.scope===b.scope&&a.position?.revision===b.position?.revision&&a.position?.location===b.position?.location&&a.directory?.repo===b.directory?.repo&&a.directory?.sha===b.directory?.sha&&a.directory?.path===b.directory?.path;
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
 const directory=v.directory===undefined?undefined:parseDirectoryLocation(v.directory);
 if(v.directory!==undefined&&(!directory||v.route!=='resources'))return;
 return locationFor(v.route,v.scope,p,directory);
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
 return locationFor(v.route,v.scope,v.position?.revision?{revision:v.position.revision}:undefined,v.directory);
}
export function changeReadingRevision(v:DeskLocation,revision:string):DeskLocation{
 return locationFor(v.route,v.scope,revision?{revision}:undefined,v.directory);
}

/** Select the identity of the reader, not the identity of an attached citation. */
export function readingObjectIdentity(input:{selectedRevision?:string;recordUpdated?:string;attachment?:boolean;engine?:boolean;remoteSha?:string}):{local:boolean;revision?:string}{
 const {selectedRevision,recordUpdated,attachment,engine,remoteSha}=input;
 const historicalRecord=!!recordUpdated&&!attachment&&!!selectedRevision&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(selectedRevision);
 if(historicalRecord)return {local:true,revision:selectedRevision};
 if(engine||attachment)return {local:true,revision:selectedRevision&&/^[a-f0-9]{64}$/.test(selectedRevision)?selectedRevision:undefined};
 if(remoteSha&&/^[a-f0-9]{40}$/.test(remoteSha))return {local:false,revision:remoteSha};
 if(recordUpdated)return {local:true,revision:recordUpdated};
 return {local:false};
}
