export type SkillEntry={path:string;directory:string;name:string};
export type SkillDiscovery={entries:SkillEntry[];directories:number;skipped:number;limited:boolean};
/** Discover the conventional entry file, not similarly named documents. */
export function skillEntries(paths:readonly string[]):SkillEntry[]{
 const rows=new Map<string,SkillEntry>();
 for(const path of paths){
  const parts=path.split('/');
  if(parts.at(-1)!=='SKILL.md'||parts.some(p=>!p||p==='.'||p==='..'||p.toLowerCase()==='.git'||/[\\:\x00-\x1f]/.test(p)))continue;
  const directory=parts.slice(0,-1).join('/');
  rows.set(path,{path,directory,name:parts.at(-2)||'根目录 Skill'});
 }
 return [...rows.values()].sort((a,b)=>a.path.localeCompare(b.path,'zh-CN'));
}
