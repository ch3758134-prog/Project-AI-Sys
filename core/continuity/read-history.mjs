// Read-only history. No manifest can grant a write or select a new candidate.
import {sha,strictJson,fullSha} from '../workflow/state.mjs';
import reviewed from '../evidence/reviewed.json' with {type:'json'};

export const receiptFile='project/verification/DAILY_RECEIPT.json';
const digest=o=>sha(JSON.stringify(o));

export function archived(bytes,source,w){
  if(!bytes||!w?.acceptance||source.kind!=='canonical'||!source.valid(w.id))return;
  try{
    const r=strictJson(new TextDecoder('utf8',{fatal:true}).decode(bytes));
    const {stamp,ready,writeAuthorized,...record}=r.packet;
    const j=source.j,sub=w.submission,accept=j.entries.find(e=>e.id===w.acceptance);
    if(r.schema!=='pais/internal/1'||record.schema!=='pais/automatic/1'||!ready||writeAuthorized!==false||
      digest(record)!==stamp||r.stamp!==stamp||r.acceptance!==w.acceptance||r.submission!==sub.id||
      r.work!==w.id||r.repo!==j.source.repo||r.branch!==j.source.ref||r.candidate!==sub.version||
      !fullSha(r.candidate)||!fullSha(r.submittedAt)||sub.note!=='内部成果待审 '+stamp||
      sub.reference!=='https://github.com/'+r.repo+'/commit/'+r.candidate||
      accept.command.note!=='负责人决定 '+stamp+' '+r.submittedAt||
      !['candidate','work','repo','branch'].every(k=>r[k]===record[k]))return;
    const raw=w.requirements.split('PAIS_DESIGN_CONTRACT_V1:')[1];
    const ids=strictJson(raw).acceptanceIds;
    if(sha(raw)!==record.contract||!ids.length||record.checks.length!==ids.length||
      !record.checks.every((x,i)=>x.id===ids[i]&&x.result==='passed'))return;
    const check=record.checks.find(x=>Number.isSafeInteger(x.run)&&x.run>0&&Number.isSafeInteger(x.number)&&x.number>0);
    if(!check)return;
    return {tested:r.candidate,submitted:r.submittedAt,run:check.run,number:check.number,archived:true};
  }catch{return;}
}

export function historicalRun(journal,work){
  if(journal.source?.repo!=='ch3758134-prog/Project-AI-Sys'||journal.source.ref!=='main')return;
  const n=journal.entries.findIndex(e=>e.id===work.acceptance&&e.command.id===work.id)+1;
  if(!n)return;
  const prefix=digest({...journal,entries:journal.entries.slice(0,n)});
  // One legacy boundary predating machine-readable receipts. Only this exact
  // reviewed prefix can supply these legacy fields; new writes use archived().
  if(prefix==='8f6514380dbe8349bd86119de01d7bccc4d99d6f19705b0fd7189fb90fb4c9e3'){
    const m=journal.entries[n-2].command.note.match(/程序 ([a-f0-9]{40})、报告与提交 ([a-f0-9]{40})。Windows (\d+)/);
    if(m&&m[1]===work.submission?.version)return {tested:m[1],submitted:m[2],report:m[2],run:Number(m[3])};
  }
  return reviewed.find(r=>r.event===work.acceptance&&r.prefix===prefix);
}
