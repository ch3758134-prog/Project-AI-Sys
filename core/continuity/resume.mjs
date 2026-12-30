// One observation for local UI, remote UI and headless callers. No strings
// from project files are interpreted as commands, permissions or test verdicts.
import {sha,strictJson} from '../workflow/state.mjs';
import {safePath} from './repository.mjs';
import {resolveSource} from './intake.mjs';
import {itemPath,workEvidence} from './read-history.mjs';

const bounded=n=>safePath(n)&&!/(^|\/)(?:\.|credentials|secrets?|private|tokens?)(?:[./_-]|$)/i.test(n);
const report=n=>bounded(n)&&/^(?:docs|project)\//.test(n)&&
  /(?:^|\/)(?:verification|evidence|scenarios|[^/]*(?:STATUS|VERIFICATION|TEST-RESULT|LEDGER|REPORT))/i.test(n)&&
  !n.startsWith('project/verification/items/')&&/\.(md|json|tap|trx|xml)$/i.test(n);
const rank=n=>/\/(?:TEST_MANIFEST|verification|test-results?)\.json$/i.test(n)?-1:
  /SCENARIO_LEDGER|STATUS\.md$/i.test(n)?0:/\/evidence\/.*README\.md$/i.test(n)?1:
  /(?:\.trx|\.tap|test-results?\.json)$/i.test(n)?2:/\/evidence\//i.test(n)?3:4;
export function sources(files,paths){
  const valid=paths.filter(report).sort((a,b)=>rank(a)-rank(b)||a.localeCompare(b));
  return {names:valid.slice(0,32),more:Math.max(0,valid.length-32),sources:Object.keys(files).filter(n=>files[n])};
}
function observation(bytes,name){
  const row={name};
  if(!bytes||bytes.length>524288)return {...row,kind:'unavailable'};
  const s=new TextDecoder('utf8',{fatal:true}).decode(bytes);
  const tags=[];
  if(/\.md$/i.test(name)){
    const partial=s.match(/^\|\s*[^|\n]+\|\s*PARTIAL\s*\|/gmi)?.length??0;
    if(partial)tags.push('部分覆盖 '+partial+' 项');
    if(/失败|未通过|\bfail(?:ed|ure)?\b/i.test(s))tags.push('含失败记录');
    if(/未完成|待验收|未验证|未实测|尚待|未提供|待实测|\buntested\b/i.test(s))tags.push('含待核实项');
  }else if(/\.json$/i.test(name)){
    const x=strictJson(s);
    const ref=x?.source?.commit;
    if(typeof ref==='string'&&/^[a-f0-9]{40}$/.test(ref))tags.push('报告所指版本 '+ref);
    if(Array.isArray(x?.notVerified)&&x.notVerified.length)tags.push('报告未验证 '+x.notVerified.length+' 项');
    if(Array.isArray(x?.tests))tags.push('清单 '+x.tests.length+' 项，执行另核');
    if(x?.windows_build==='NOT_RUN')tags.push('未运行 Windows 构建');
    if(x?.real_hardware==='NOT_AUTHORIZED')tags.push('未授权实机');
    for(const k of ['passed','failed','skipped','total'])if(Number.isSafeInteger(x?.[k])&&x[k]>=0)tags.push(k+' '+x[k]);
  }else if(/\.tap$/i.test(name)){
    for(const m of s.matchAll(/^# (tests|pass|fail|skipped) ([0-9]{1,8})\s*$/gm))tags.push(m[1]+' '+m[2]);
  }else{
    const count=s.match(/<(?:Counters|testsuite)\s+([^>]{1,2000})>/i);
    for(const m of (count?.[1]??'').matchAll(/\b(tests|total|passed|failed|failures|skipped|errors)="(\d{1,8})"/g))tags.push(m[1]+' '+m[2]);
  }
  return {...row,kind:'reference',sha256:sha(bytes),tags:tags.slice(0,6)};
}
function build(v,files,paths){
  const input=Object.fromEntries(Object.entries(files).filter(([,b])=>b!=null));
  const source=resolveSource(input,{repo:v.repo,ref:'refs/heads/'+v.branch});
  const {names,more,sources:locations}=sources(input,paths);
  const gaps=[];
  if(source.kind==='source-mismatch'){
    let ref;
    try{const j=strictJson(Object.values(input)[0].toString('utf8'));
      if(j.source?.repo===v.repo&&/^[\w./-]{1,128}$/.test(j.source.ref))ref=j.source.ref;
    }catch{}
    gaps.push('记录与当前分支不符'+(ref?'，来源 '+ref:'')+'，仅按本分支资料接手');
  }else if(source.kind==='ambiguous')gaps.push('存在多个管理来源，需确认权威记录');
  else if(!source.s)gaps.push('未定位可用管理记录，保留原工程和资料');
  else{
    if(source.kind==='alternate')gaps.push('沿用原管理路径，只读接入');
    if(source.s.lifecycle!=='active')gaps.push('管理记录尚未启用或已暂停');
  }
  const byId=new Map(source.s?.works.map(w=>[w.id,w])??[]);
  const items=new Map(),queries=[];
  for(const row of v.rows){
    const w=byId.get(row.id);
    if(!w?.submission||!['submitted','accepted','review'].includes(w.state))continue;
    const name=itemPath(w.id,w.submission.id);
    if(name&&paths.includes(name))queries.push({name,w});
    items.set(w.id,w);
  }
  return {source,names,more,locations,gaps,items,queries};
}
function complete(v,plan,legacy,loaded,details){
  const {source,names,more,locations,gaps,items,queries}=plan;
  const rows=[];
  for(const w of items.values()){
    const evidence=workEvidence(source,w,legacy,loaded.get(w.id));
    const expected=queries.some(q=>q.w.id===w.id)||w.submission.note?.startsWith('Fixed submission ');
    if(evidence||expected||w.state!=='accepted'){
      rows.push({id:w.id,state:w.state,version:evidence?.tested??null,run:evidence?.run,attempt:evidence?.number??(evidence?1:undefined),
        record:evidence?.status??'unknown',index:!!evidence,delivered:!!evidence?.delivered});
    }
  }
  if(queries.length>8)gaps.push('仅读取前 8 份分项索引，其余待按项核对');
  if(rows.some(w=>!w.index))gaps.push('部分提交缺少可核实的分项索引');
  if(details.some(d=>d.kind==='unavailable'))gaps.push('部分资料不可读或过大');
  if(details.some(d=>d.tags?.some(t=>/未验证|未运行|部分覆盖|未授权/.test(t))))gaps.push('资料中有待核实项，需查当前版本实际结果');
  if(!names.length&&!rows.length)gaps.push('尚未找到固定验证资料');
  if(v.changes&&(v.changes.modified||v.changes.staged||v.changes.untracked))gaps.push('还有仅本机可见的修改，换机前核对');
  if(!v.online)gaps.push('远端未实时核实');
  const last=rows.find(x=>x.id===v.accepted?.id);
  if(last?.index&&!v.accepted?.tested){
    v.accepted.tested=last.version;v.accepted.candidate=last.version;
    v.accepted.testRun=last.run;v.accepted.testAttempt=last.attempt;v.accepted.archived=true;
  }
  const active=v.rows.filter(x=>['submitted','active','assigned','review','blocked','paused'].includes(x.state));
  const single=active.filter(w=>['active','assigned'].includes(w.state));
  const suggestion=source.s?.lifecycle==='active'&&single.length===1&&!single[0].prerequisiteGap?single[0].id:null;
  v.resume={locations,items:rows.slice(0,32),omitted:Math.max(0,rows.length-32),suggestion,
    documents:names,more,details,gaps,otherDevices:'unknown',writeAuthorized:false};
  return v;
}
// The published notes may refer to existing coordination issues. Keep only
// numbered references to this very repository. Never follow embedded URLs.
const notePaths=paths=>['AGENTS.md','docs/UI-ITERATION.md','WORK.md'].filter(n=>paths.includes(n));
function links(v,notes){
  const ids=new Set();
  for(const b of notes){
    if(!b||b.length>524288)continue;
    for(const m of b.toString('utf8').matchAll(/https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/issues\/([1-9]\d{0,8})\b/g)){
      if(m[1]===v.repo)ids.add(Number(m[2]));
    }
  }
  return [...ids].slice(0,2);
}
async function coordination(v,ids,read){
  v.resume.issues=[];
  for(const id of ids){
    const base='/repos/'+v.repo+'/issues/'+id;
    try{
      const i=await read(base);
      if(i.number!==id||i.pull_request||!Number.isSafeInteger(i.comments)||i.comments<0||i.comments>5000||
        !['open','closed'].includes(i.state)||!Number.isFinite(Date.parse(i.updated_at)))throw Error();
      const issue={id,state:i.state,updatedAt:new Date(i.updated_at).toISOString(),comments:i.comments};
      if(i.comments){
        const list=await read(base+'/comments?per_page=1&page='+i.comments);
        if(!Array.isArray(list)||list.length!==1||!Number.isSafeInteger(list[0].id)||list[0].id<=0||
          list[0].issue_url!=='https://api.github.com'+base||typeof list[0].body!=='string')throw Error();
        issue.comment=list[0].id;issue.digest=sha(list[0].body);
      }
      v.resume.issues.push(issue);
    }catch{v.resume.gaps.push('并行记录 #'+id+' 未能核实');}
  }
}
export function localResume(v,files,paths,legacy,blob){
  const p=build(v,files,paths),loaded=new Map();
  for(const x of p.queries.slice(0,8))try{loaded.set(x.w.id,blob(x.name));}catch{}
  const details=p.names.slice(0,5).map(name=>{
    try{return observation(blob(name),name);}catch{return {name,kind:'unavailable'};}
  });
  complete(v,p,legacy,loaded,details);
  const ids=links(v,notePaths(paths).map(n=>{try{return blob(n);}catch{return null;}}));
  v.resume.issues=ids.map(id=>({id}));
  if(ids.length)v.resume.gaps.push('并行交接 '+ids.map(id=>'#'+id).join('、')+' 仅有引用，联机打开可核对');
  return v;
}
export async function remoteResume(v,files,paths,legacy,blob,read){
  const p=build(v,files,paths),loaded=new Map();
  const details=await Promise.all(p.names.slice(0,4).map(async name=>{
    try{return observation(await blob(name,524288),name);}catch{return {name,kind:'unavailable'};}
  }));
  for(const x of p.queries.slice(0,8))try{loaded.set(x.w.id,await blob(x.name,262144));}catch{}
  complete(v,p,legacy,loaded,details);
  const notes=await Promise.all(notePaths(paths).map(async n=>{try{return await blob(n,524288);}catch{return null;}}));
  await coordination(v,links(v,notes),read);
  return v;
}
