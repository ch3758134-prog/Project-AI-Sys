import fs from 'node:fs';
import path from 'node:path';
import {fullSha,exists} from '../workflow/state.mjs';
import {objects,resolveSource,locations} from './intake.mjs';
import {context,check,safePath,validId,state} from './repository.mjs';
import {dirty,branch,local} from './progress.mjs';

const identity=url=>/^(?:https:\/\/github\.com\/|git@github\.com:)([\w.-]+\/[\w.-]+?)(?:\.git)?$/i.exec(url)?.[1]??null;
const reference=r=>typeof r==='string'&&/^refs\/heads\//.test(r)&&r.slice(11).split('/').every(validId);
const initial=()=>({readOnly:true,writeAuthorized:false,formalSyncAuthorized:false,
  observedAt:new Date().toISOString(),otherDevicesUnpublished:'unknown',environment:'not-checked',
  saved:'unknown',verification:'unknown',accepted:null,next:'inspect-source'});

// Remote callers supply already observed immutable objects. This routine never contacts a service.
// Every file lookup must be accounted for, including absent paths. Unavailable is not absent.
export function observe({repo,ref,oid,sourceRef=ref,sourceOid=oid,explicit,work,product,files,
  entries=[],runs=[],requiredWorkflow,online=false}){
  check(typeof repo==='string'&&repo.split('/').length===2&&repo.split('/').every(validId)&&
    reference(ref)&&reference(sourceRef)&&fullSha(oid)&&fullSha(sourceOid)&&
    (!explicit||safePath(explicit))&&(!work||validId(work))&&(!product||validId(product)),'invalid-observation');
  const result={...initial(),repo,ref,oid,work:work??null,product:product??null,online,
    saved:online?'observed-at-ref':'unknown',entries:entries.filter(safePath)};
  const names=[...new Set([...locations,...(explicit?[explicit]:[])])];
  const input=Object.fromEntries(names.filter(n=>!Object.hasOwn(files,n)||files[n]!==null).map(n=>[n,files[n]]));
  const m=resolveSource(input,{repo,ref:sourceRef,explicit,work});
  const cross=sourceRef!==ref||sourceOid!==oid;
  result.management={ref:sourceRef,oid:sourceOid,separate:cross,kind:m.kind,paths:m.found,
    digest:m.digest??null,lifecycle:m.s?.lifecycle??null,events:m.j?.entries.length??null,
    workState:m.w?.state??'unknown',active:m.s?.works.filter(x=>x.state==='active').length??null,
    contract:m.w?.requirements?.includes('PAIS_DESIGN_CONTRACT_V1:')??false};
  if(m.w?.state==='accepted'&&m.valid(m.w.id)&&!cross){
    const v=m.w.submission?.version;
    if(fullSha(v)&&m.w.submission.reference==='https://github.com/'+repo+'/commit/'+v)
      result.accepted={candidate:v,event:m.w.acceptance,scope:'record-only',packageVerified:false};
  }
  // Never borrow an older head, another branch's result, or a previous attempt.
  const jobs=runs.filter(r=>r.repo===repo&&r.ref===ref&&r.oid===oid&&r.workflow===requiredWorkflow&&
    Number.isSafeInteger(r.run)&&Number.isSafeInteger(r.attempt));
  const last=jobs.sort((a,b)=>b.run-a.run||b.attempt-a.attempt)[0];
  if(last&&requiredWorkflow)result.verification={workflow:last.workflow,run:last.run,
    attempt:last.attempt,state:last.status==='completed'?(last.conclusion??'unknown'):last.status,scope:'workflow-only'};
  if(cross)result.next='compare-management-and-code';
  else if(m.kind==='not-found-at-known-paths')result.next='locate-authority';
  else if(m.s)result.next=m.s.lifecycle!=='active'?'check-lifecycle':
    m.kind==='alternate'?'read-existing-policy':!work?'select-work':m.w?.state==='accepted'?'stop-accepted':
    !m.eligible?'check-work-state':'check-authorization';
  return result;
}

function localObservation(c,{sourceRef,explicit,work}){
  const ref=branch(c),oid=c.head(),binding=exists(c.dir)?state(c):null;
  const repo=binding?.repo??identity(c.g('config','--local','--get-all','remote.origin.url'));
  check(repo&&reference(ref),'select-repository-and-branch');
  const base={...initial(),repo,ref,oid,online:false,changes:dirty(c),
    hookPresent:exists(c.hook),bound:!!binding,comparison:'unknown'};
  if(binding&&binding.ref!==ref)return {...base,next:'check-bound-branch'};
  const mr=sourceRef??ref;
  check(reference(mr)&&(!explicit||safePath(explicit)),'invalid-management-selection');
  // Resolve only the precise local branch or its exact tracking ref, never a similarly named branch.
  let mo=oid;
  if(mr!==ref){
    const refs=[mr,'refs/remotes/origin/'+mr.slice(11)].map(r=>c.run(['rev-parse','--verify','--quiet',r+'^{commit}'],{optional:true}));
    const matches=[...new Set(refs.filter(r=>r.status===0).map(r=>r.stdout.toString().trim()))];
    if(matches.length!==1)return {...base,sourceRef:mr,next:matches.length?'management-ref-diverged':'management-ref-unavailable'};
    mo=matches[0];
  }
  const found=objects(c,mo,explicit);
  const files=Object.fromEntries([...locations,...(explicit?[explicit]:[])].map(n=>[n,found[n]??null]));
  const entries=c.g('ls-tree','--name-only',oid,'--','AGENTS.md','README.md','WORK.md','docs/INDEX.md',
    'docs/STATUS.md','project/STATUS.md').split('\n').filter(Boolean);
  const result={...base,...observe({repo,ref,oid,sourceRef:mr,sourceOid:mo,explicit,files,entries,
    product:binding?.product,work:work??binding?.work})};
  const tracking=c.run(['rev-parse','--verify','--quiet','refs/remotes/origin/'+ref.slice(11)+'^{commit}'],{optional:true});
  if(tracking.status===0){
    const remote=tracking.stdout.toString().trim();
    result.cachedOrigin=remote;
    result.comparison=remote===oid?'equal':c.ancestor(oid,remote)?'behind':c.ancestor(remote,oid)?'ahead':'diverged';
  }
  const pending=binding&&local(c,'intent');
  if(pending&&!pending.closed)result.next='reconcile';
  else if(binding&&local(c,'halt'))result.next='stopped';
  else if(result.comparison==='diverged'||base.changes.conflict)result.next='preserve-and-compare';
  check(c.head()===oid&&branch(c)===ref,'checkout-changed');
  return result;
}

export function preview(root,options={}){
  try{
    const dot=path.join(path.resolve(root),'.git');
    if(!fs.existsSync(dot))return {...initial(),local:'no-local-git-root'};
    if(!fs.lstatSync(dot).isDirectory())return {...initial(),local:'linked-or-unsupported'};
    return localObservation(context(root),options);
  }catch(e){return {...initial(),local:'limited',reason:e.reason??'unavailable'};}
}
export function describe(x){
  const m=x.management,d=x.changes;
  return ['只读预览  '+[x.repo,x.ref,x.oid?.slice(0,12)].filter(Boolean).join('  '),
    d?'本地  暂存 '+d.staged+'  修改 '+d.modified+'  未跟踪 '+d.untracked+'  冲突 '+d.conflict:'本地  '+(x.reason??x.local),
    '远端  未联网  缓存对比 '+(x.comparison??'unknown')+'  其他设备未上传内容未知',
    '管理  '+(m?[m.ref,m.paths.join(' '),m.kind,m.lifecycle,m.workState].filter(Boolean).join('  '):'未核实'),
    '工作  '+(x.work??'未选定')+'  接受记录 '+(x.accepted?.candidate??'未知')+'  当前验证未知',
    '建议  '+x.next+'  未授予写入'].join('\n');
}
