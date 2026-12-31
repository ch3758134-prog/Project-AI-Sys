import {parseJournal,replay} from '../../desktop/src/shared/management.ts';
import {sha,strictJson} from '../workflow/state.mjs';
import {check} from '../continuity/repository.mjs';

// A recorded work is a locator only. Its text cannot authorize an operation.
// An existing, unrecorded selection is never silently upgraded.
export function discoverWork(route,docs,request={}){
  const paths=route.paths.filter(p=>p.endsWith('/PROJECT_MANAGEMENT.json'));
  if(!paths.length)return null;
  check(paths.length===1,'ambiguous-journal');
  let j,s;
  try{j=parseJournal(strictJson(docs[paths[0]]));s=replay(j);}
  catch{check(false,'legacy-journal');}
  check(j.source?.repo===route.repo&&j.source.ref===route.source,'journal-source');
  const rows=s.works.filter(x=>request.id?x.id===request.id:x.state==='active');
  if(!rows.length)return null;
  check(rows.length===1,'choose-work');
  const w=rows[0];
  const revision=sha(JSON.stringify([w.id,w.goalId,w.requirements,w.expected,w.completion,w.dependsOn]));
  return {id:w.id,revision,document:paths[0],anchor:revision,recorded:true,state:w.state,
    phase:['submitted','review'].includes(w.state)?'review':'resume',
    task:'change',groups:['general'],topics:[],covered:[],exclude:[],
    confirmed:s.lifecycle==='active'&&['active','submitted','review'].includes(w.state),conflict:false};
}
