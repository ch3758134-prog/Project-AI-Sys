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
  const m=names.some(n=>!Object.hasOwn(files,n))?{kind:'unreadable',found:[]}:
    resolveSource(input,{repo,ref:sourceRef,explicit,work});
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
const guidance={
  'inspect-source':'核对管理位置、版本和访问权限',
  'compare-management-and-code':'分别核对管理版本和代码版本，不跨分支套用授权',
  'locate-authority':'在已查位置未找到记录，先核对项目原入口',
  'check-lifecycle':'核对项目阶段，保留原工程的研发方式',
  'read-existing-policy':'按项目原有规则查阅，保持只读',
  'select-work':'请从已有工作中指定要接续的一项',
  'stop-accepted':'工作已接受，保持停止',
  'check-work-state':'核对工作状态与合同，不自动开工',
  'check-authorization':'需要由受管入口核对授权和期限',
  'check-bound-branch':'当前分支与绑定不同，先核对目标',
  'management-ref-diverged':'管理分支与跟踪引用不同，保留两端',
  'management-ref-unavailable':'指定管理分支在本机不可用',
  reconcile:'先核对上次传输，不要重推',stopped:'工作已停止，不自动恢复',
  'preserve-and-compare':'保留当前差异并比对版本'
};
const labels={canonical:'规范位置',alternate:'其他管理位置',ambiguous:'多个来源',incompatible:'记录不兼容',
  'explicit-missing':'指定文件缺失','source-mismatch':'来源不一致','not-found-at-known-paths':'未定位',
  unreadable:'读取不完整',draft:'草稿',active:'活动',assigned:'已分配',unknown:'未知',submitted:'待验收',
  accepted:'已接受',equal:'一致',behind:'落后',ahead:'领先',diverged:'已分叉'};
const title=x=>labels[x]??x;
export function describe(x){
  const m=x.management,d=x.changes;
  return ['只读预览  '+[x.repo,x.ref,x.oid?.slice(0,12)].filter(Boolean).join('  '),
    d?'本地  暂存 '+d.staged+'  修改 '+d.modified+'  未跟踪 '+d.untracked+'  冲突 '+d.conflict:'本地  '+(x.reason??x.local),
    '远端  未联网  缓存对比 '+title(x.comparison??'unknown')+'  其他设备未上传内容未知',
    '管理  '+(m?[m.ref,m.paths.join(' '),title(m.kind),title(m.lifecycle),m.events==null?null:m.events+' 条事件',x.work?title(m.workState):null].filter(Boolean).join('  '):'未核实'),
    '工作  '+(x.work??'未选定')+'  接受记录 '+(x.accepted?.candidate??'未知')+'  当前验证未知',
    '入口  '+(x.entries?.join('  ')||'未核实'),
    '建议  '+(guidance[x.next]??x.next)+'  未授予写入'].join('\n');
}
