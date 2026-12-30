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
  // Both pre-index software decisions are bound to their reviewed prefixes.
  if(prefix==='6b947e85fc2bc7dcf598f370fc9fc5cb1af2f3c2b84c1b72bc0613092e125834'){
    const m=journal.entries[n-2].command.note.match(/程序 ([a-f0-9]{40})、软件提审及报告 ([a-f0-9]{40})。Windows (\d+)/);
    if(m&&m[1]===work.submission?.version&&work.submission.reference==='https://github.com/'+journal.source.repo+'/commit/'+m[1])
      return {tested:m[1],submitted:m[2],report:m[2],run:Number(m[3]),number:1,accepted:'cbe8ba09d3d8cf4decc01fe6405f1eb57e453b23'};
  }
  if(prefix==='8f6514380dbe8349bd86119de01d7bccc4d99d6f19705b0fd7189fb90fb4c9e3'){
    const m=journal.entries[n-2].command.note.match(/程序 ([a-f0-9]{40})、报告与提交 ([a-f0-9]{40})。Windows (\d+)/);
    if(m&&m[1]===work.submission?.version)return {tested:m[1],submitted:m[2],report:m[2],run:Number(m[3])};
  }
  return reviewed.find(r=>r.event===work.acceptance&&r.prefix===prefix);
}

// A submission has an independent namespace. Never turn its material or a
// chat reference into a permission. A receipt here is historical evidence.
const token=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9_-]{0,95}$/.test(s);
export function itemPath(work,submission){
  if(token(work)&&token(submission))return 'project/verification/items/'+work+'/'+submission+'.json';
}
export function itemRecord(bytes,source,w){
  if(!bytes||bytes.length>262144||source.kind!=='canonical'||!w?.submission)return;
  try{
    const r=strictJson(new TextDecoder('utf8',{fatal:true}).decode(bytes)),p=r.proof;
    const s=w.submission,j=source.j;
    if(!itemPath(w.id,s.id)||r.schema!=='pais/item/1'||p?.schema!=='pais/fixed/1'||r.stamp!==digest(p)||
      p.work!==w.id||p.repo!==j.source.repo||p.branch!==j.source.ref||r.submission!==s.id||
      !fullSha(p.candidate)||p.candidate!==s.version||s.note!=='Fixed submission '+r.stamp||
      s.reference!=='https://github.com/'+p.repo+'/commit/'+p.candidate||
      p.requirements!==sha(w.requirements)||!fullSha(p.tree)||!Number.isSafeInteger(p.run)||p.run<=0||
      !Number.isSafeInteger(p.number)||p.number<=0||!Array.isArray(p.files)||!p.files.length)return;
    const row={tested:p.candidate,run:p.run,number:p.number,archived:true,stamp:r.stamp,
      status:'submitted',delivered:false};
    if(!r.acceptance)return w.state==='submitted'&&!r.delivery&&!r.returned?row:undefined;
    const accepted=j.entries.find(e=>e.id===w.acceptance);
    if(r.acceptance!==w.acceptance||!source.valid(w.id)||!fullSha(r.submittedAt)||
      accepted?.command.note!=='Owner accept '+r.stamp+' '+r.submittedAt)return;
    row.submitted=r.submittedAt;row.status='accepted';
    const d=r.delivery;
    if(d&&d.target==='repository'&&d.stamp===r.stamp&&d.candidate===p.candidate&&
      fullSha(d.acceptedAt)&&token(d.operation)&&Number.isFinite(Date.parse(d.at))){
      row.delivered=true;row.status='recorded';row.accepted=d.acceptedAt;
    }
    return row;
  }catch{return;}
}

export function workEvidence(source,w,legacy,item){
  if(!w||source.kind!=='canonical')return;
  if(w.state==='submitted')return itemRecord(item,source,w);
  if(w.state!=='accepted'||!source.valid(w.id))return;
  const modern=itemRecord(item,source,w);
  if(modern)return modern;
  const proof=historicalRun(source.j,w)??archived(legacy,source,w);
  if(!proof)return;
  // This older receipt did not bind its delivery fields to an event. Only the
  // exact independently checked object can prove that particular delivery.
  const delivered=!!(proof.archived&&legacy&&w.id==='desktop-d53-guide-20261229'&&
    sha(legacy)==='c9eb6d113d0399e07da8502817cda81931969bf4125bb6662cff74ff8690c584');
  return {...proof,status:delivered?'recorded':'accepted',delivered};
}
