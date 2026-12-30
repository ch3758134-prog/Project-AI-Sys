// Historical display only. A submission can refer to a report. Do not infer
// the tested revision from free text, latest CI, a parent, or matching trees.
import {sha} from '../workflow/state.mjs';

// Reviewed public run, its head SHA and the parsed journal through the
// corresponding acceptance. New records without this evidence stay unknown.
import reviewed from '../evidence/reviewed.json' with {type:'json'};

export function historicalRun(journal,work){
  if(journal.source?.repo!=='ch3758134-prog/Project-AI-Sys'||journal.source.ref!=='main')return;
  const n=journal.entries.findIndex(e=>e.id===work.acceptance&&e.command.id===work.id)+1;
  const row=n&&reviewed.find(r=>r.event===work.acceptance);
  if(!row||sha(JSON.stringify({...journal,entries:journal.entries.slice(0,n)}))!==row.prefix)return;
  return row;
}
