// Historical display only. A submission can refer to a report. Do not infer
// the tested revision from free text, latest CI, a parent, or matching trees.
import {sha} from '../workflow/state.mjs';

// Reviewed public run, its head SHA and the parsed journal through the
// corresponding acceptance. New records without this evidence stay unknown.
const reviewed=new Map([
  [177,['c7aa93649b00082032acb3b780013917d48ae9c9727a8384519e9d4dbc2c82f8','034026be02a4e64948a8f4e5880680d2cd7f8e55',51945608751]],
  [192,['eec4e1891f42ac777808f0628a6f7d056ba69df87e0da975c0c9fca503af8ebb','b2c97e74e87eb3cac7869d7976ceec958318f284',51964037831]],
  [199,['8ec30ef49ce39333899309cd35c9cac1bd0dfbfa8189c37930bbaf8e0e038123','4d7fe81f48b48eb893ec90439f41df2837f615b6',51975668250]],
  [230,['0d263ef413a0246392100cd3330f728bfb2f9bf4600d9f3d115a7d477146ada8','8ce4c8710e467b1a1e20f6e7a756f17354af1444',52454372087]],
  [232,['7a9f108d1f9bdf1f9983ee5f33390549b4e331e76e0b007365fe5c24fbed292e','e9ca9fdf28ebc22d032e819e50d429f84a75e9f5',52479410769]]
]);

export function historicalRun(journal,work){
  if(journal.source?.repo!=='ch3758134-prog/Project-AI-Sys'||journal.source.ref!=='main')return;
  const n=journal.entries.findIndex(e=>e.id===work.acceptance&&e.command.id===work.id)+1;
  const row=reviewed.get(n);
  if(!row||sha(JSON.stringify({...journal,entries:journal.entries.slice(0,n)}))!==row[0])return;
  return {tested:row[1],run:row[2]};
}
