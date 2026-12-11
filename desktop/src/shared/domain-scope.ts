/** A domain scope is a tree of real objects; parent filters include descendants. */
type ScopedDomain={route:string;parent:string;works:readonly {id:string}[];records:readonly {id:string}[]};
export function withinDomain(domains:readonly ScopedDomain[],route:string,scope:string):boolean{
 if(!scope)return true;
 const seen=new Set<string>();
 for(let r=route;r&&!seen.has(r);r=domains.find(d=>d.route===r)?.parent||''){
  if(r===scope)return true;seen.add(r);
 }
 return false;
}
export function scopedIds(domains:readonly ScopedDomain[],scope:string,kind:'works'|'records'):Set<string>|undefined{
 if(!scope||!domains.some(d=>d.route===scope))return undefined;
 return new Set(domains.filter(d=>withinDomain(domains,d.route,scope)).flatMap(d=>d[kind].map(x=>x.id)));
}
export function contextForWork(domains:readonly ScopedDomain[],workId:string,current:string):string{
 const matches=domains.filter(d=>d.works.some(w=>w.id===workId));
 if(current&&matches.some(d=>withinDomain(domains,d.route,current)))return current;
 return matches.length===1?matches[0].route:'';
}
