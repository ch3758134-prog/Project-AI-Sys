import {parseJournal,replay,workValid} from '../../desktop/src/shared/management.ts';
import {strictJson,sha,fullSha} from '../workflow/state.mjs';
import {JOURNAL} from '../workflow/git.mjs';
import {check,safePath,split0} from './repository.mjs';

export const locations=[JOURNAL,'docs/PROJECT_MANAGEMENT.json','docs/project-management/current/PROJECT_MANAGEMENT.json'];
export const reserved=name=>name.split('/').at(-1).toLowerCase()==='project_management.json';
const specs=[':(icase,glob)**/PROJECT_MANAGEMENT.json'];
export function objects(c,oid,explicit){
  check(fullSha(oid)&&(!explicit||safePath(explicit)),'invalid-source');
  const names=[...new Set([...locations,...(explicit?[explicit]:[])])];
  const rows=split0(c.run(['ls-tree','-z',oid,'--',...names]));
  return Object.fromEntries(rows.map(row=>{
    const [info,name]=row.split('\t');
    check(names.includes(name)&&/^100(644|755) blob /.test(info),'invalid-source-type');
    return [name,c.run(['cat-file','blob',info.split(' ')[2]],{bytes:true})];
  }));
}

// Missing input and rejected input are deliberately distinct.
export function resolveSource(files,{repo,ref,explicit,work}){
  const found=Object.keys(files);
  const base={found,ref,explicit:explicit??null,eligible:false};
  if(explicit&&!found.includes(explicit))return {...base,kind:'explicit-missing'};
  if(!found.length)return {...base,kind:'not-found-at-known-paths'};
  if(found.length!==1)return {...base,kind:'ambiguous'};
  const name=found[0],bytes=files[name];
  if(!Buffer.isBuffer(bytes)||bytes.length>2097152)return {...base,kind:'unreadable'};
  const digest=sha(bytes);
  try{
    const j=parseJournal(strictJson(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
    if(!repo||!j.source||j.source.repo!==repo||'refs/heads/'+j.source.ref!==ref)
      return {...base,digest,kind:'source-mismatch'};
    const s=replay(j),w=s.works.find(v=>v.id===work);
    const valid=id=>{const item=s.works.find(v=>v.id===id);return !!item&&workValid(s,item);};
    const kind=name===JOURNAL?'canonical':'alternate';
    const eligible=kind==='canonical'&&!!w&&s.lifecycle==='active'&&w.state==='active'&&
      !!w.responsible&&w.dependsOn.every(valid)&&w.requirements.includes('PAIS_DESIGN_CONTRACT_V1:');
    return {...base,digest,kind,eligible,j,s,w,valid};
  }catch{return {...base,digest,kind:'incompatible'};}
}

export function sourceAt(c,p,oid){
  return resolveSource(objects(c,oid),p);
}

// Recheck active sessions too, including intervening changes later reverted.
export function unchangedSources(c,base,tip){
  check(fullSha(base)&&fullSha(tip),'invalid-source');
  if(base!==tip)check(c.ancestor(base,tip)&&!c.g('log','-1','--format=%H','--full-history',
    base+'..'+tip,'--',...specs),'management-changed');
  check(!c.g('status','--porcelain=v1','--ignored','--ignore-submodules=all','-uall','--',...specs),
    'local-management-changed');
}

export function allowUnmanagedLab(c,p,oid){
  check(p.transport==='lab'&&p.entry&&!reserved(p.entry),'explicit-lab-only');
  check(!c.g('log','-1','--format=%H',oid,'--',...specs),'management-removed');
}
