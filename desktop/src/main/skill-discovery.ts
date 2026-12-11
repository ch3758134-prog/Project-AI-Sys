import fs from 'node:fs/promises';
import {scoped} from './files.ts';
import {skillEntries} from '../shared/skill-discovery.ts';
import type {SkillDiscovery} from '../shared/skill-discovery.ts';
const ignored=new Set(['.git','node_modules','objects','listings','dist','out','.venv','build']);
/** Explicit user-initiated discovery within a registered engineering root. No execution. */
export async function discoverSkills(root:string,bounds={directories:1000,entries:200}):Promise<SkillDiscovery>{
 const pending=[''],paths:string[]=[];let directories=0,skipped=0,limited=false;
 while(pending.length){
  if(directories>=bounds.directories){limited=true;break;}
  const rel=pending.pop()!;directories++;
  let rows;try{rows=await fs.readdir(await scoped(root,rel),{withFileTypes:true});}catch{skipped++;continue;}
  rows.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
  for(const row of rows){
   const file=rel?rel+'/'+row.name:row.name;
   if(row.isSymbolicLink()||ignored.has(row.name.toLowerCase())){skipped++;continue;}
   if(row.isDirectory())pending.push(file);
   else if(row.isFile()&&row.name==='SKILL.md'){
    if(paths.length>=bounds.entries){limited=true;break;}paths.push(file);
   }
  }
  if(limited)break;
 }
 return {entries:skillEntries(paths),directories,skipped,limited};
}
