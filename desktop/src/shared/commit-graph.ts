/** Build only the parent topology present in a topologically ordered history page.
 * Unseen parents are boundary continuations, not invented commits. */
export type GraphCommit={sha:string;parents:readonly string[]};
export type GraphEdge={from:number;to:number;part:'upper'|'through'|'lower'};
export type GraphRow={sha:string;lane:number;edges:GraphEdge[];boundary:boolean};
export function commitGraph(commits:readonly GraphCommit[],limit=14):{rows:GraphRow[];width:number;limited:boolean}{
 const rows:GraphRow[]=[];let lanes:string[]=[];let width=1;
 const remaining=new Set(commits.map(c=>c.sha));
 for(const commit of commits){
  remaining.delete(commit.sha);
  const before=[...lanes],existing=before.indexOf(commit.sha),lane=existing<0?before.length:existing;
  const parents=[...new Set(commit.parents)];
  const after=before.filter(sha=>sha!==commit.sha);
  let at=Math.min(lane,after.length);
  for(const parent of parents)if(!after.includes(parent))after.splice(at++,0,parent);
  width=Math.max(width,lane+1,before.length,after.length);
  if(width>limit)return {rows:[],width:0,limited:true};
  const edges:GraphEdge[]=[];
  if(existing>=0)edges.push({from:existing,to:lane,part:'upper'});
  for(let i=0;i<before.length;i++)if(i!==existing)edges.push({from:i,to:after.indexOf(before[i]),part:'through'});
  for(const parent of parents)edges.push({from:lane,to:after.indexOf(parent),part:'lower'});
  rows.push({sha:commit.sha,lane,edges,boundary:parents.some(parent=>!remaining.has(parent))});
  lanes=after;
 }
 return {rows,width,limited:false};
}
