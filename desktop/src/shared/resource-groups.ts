/** Group existing resource routes by explicit project-domain relations, never by guessed filenames. */
export type ResourceGroup={id:string;title:string;routes:readonly string[]};
export const UNGROUPED_RESOURCE='__ungrouped';
export function groupResources<T extends {route:string}>(rows:readonly T[],groups:readonly ResourceGroup[],filter=''){
 const membership=new Map<string,string[]>();
 for(const g of groups)for(const route of new Set(g.routes)){
  const ids=membership.get(route)||[];if(!ids.includes(g.id))membership.set(route,[...ids,g.id]);
 }
 const counts=new Map<string,number>();
 const bins=new Map<string,T[]>();
 const seen=new Set<string>();
 for(const row of rows){
  if(seen.has(row.route))continue;seen.add(row.route);
  const ids=membership.get(row.route)||[UNGROUPED_RESOURCE];
  for(const id of ids)counts.set(id,(counts.get(id)||0)+1);
  if(filter&&!ids.includes(filter))continue;
  const id=filter||ids[0];const bin=bins.get(id)||[];bin.push(row);bins.set(id,bin);
 }
 const labels=[...groups.map(g=>({id:g.id,title:g.title})),{id:UNGROUPED_RESOURCE,title:'未关联主题'}];
 return {options:labels.filter(g=>counts.has(g.id)).map(g=>({...g,count:counts.get(g.id)!})),sections:labels.filter(g=>bins.has(g.id)).map(g=>({...g,rows:bins.get(g.id)!}))};
}
