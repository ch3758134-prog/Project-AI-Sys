import {inputsAt,derive,collect as autoCollect} from './collect.mjs';
import {historicalRun} from '../continuity/read-history.mjs';
import {scan,protectedPath} from '../continuity/preflight.mjs';
// Review packets have no write capability. Never use packet fields to locate
// policy, credentials, files or jobs. Reconstruct from the selected copy.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {canonical,exists,fullSha,hash,sha,strictJson} from '../workflow/state.mjs';
import {check,context,safePath,validId} from '../continuity/repository.mjs';
import {objects,resolveSource} from '../continuity/intake.mjs';
import {inspectLocal,localDocument} from '../continuity/desktop.mjs';
import {append,replay,workValid,sameHistory} from '../../desktop/src/shared/management.ts';
import {attempt,targetHead} from './attempt.mjs';

const encode=x=>JSON.stringify(x);
const digest=x=>sha(encode(x));
const parse=b=>strictJson(new TextDecoder('utf8',{fatal:true}).decode(b));
const max=524288;
const tag=x=>typeof x==='string'&&/^[A-Za-z0-9_-][\w.-]{0,79}$/.test(x);

export function trustPath(repo,branch,work){
  return path.join(os.homedir(),'.project-ai-sys','reviews',digest([repo,branch,work]));
}
function bytes(dir,name){
  const f=canonical(path.join(dir,name)),s=fs.lstatSync(f);
  check(s.isFile()&&s.nlink===1&&s.size<=max,'original');
  return fs.readFileSync(f);
}
function rules(w){
  const segments=w?.requirements?.split('PAIS_DESIGN_CONTRACT_V1:');
  if(segments?.length!==2)return;
  try{
    const c=strictJson(segments[1]);
    const ids=c.acceptanceIds;
    if(c.schema==='pais/design-contract/1'&&c.workId===w.id&&c.goalId===w.goalId&&
      Array.isArray(ids)&&ids.length&&ids.length<=64&&ids.every(tag)&&new Set(ids).size===ids.length)
      return {c,ids,contract:sha(segments[1])};
  }catch{/* Untrusted descriptions stay observations. */}
}
function plan(view,source,requested){
  const works=source.s?.works??[],live=works.filter(w=>['active','submitted','review','assigned'].includes(w.state));
  const w=requested==='@doc'?null:requested?works.find(x=>x.id===requested):live.length===1?live[0]:!live.length?works.find(x=>x.id===view.accepted?.id):null;
  check(!requested||requested==='@doc'||w,'wrong-work');
  const original=w?.submission,submitted=['accepted','review','submitted'].includes(w?.state);
  const ref=submitted&&fullSha(original?.version)&&original.reference==='https://github.com/'+view.repo+'/commit/'+original.version?original.version:null;
  const historical=w?.state==='accepted'&&source.kind==='canonical'&&source.valid(w.id)?historicalRun(source.j,w):null;
  const candidate=w?.state==='accepted'?historical?.tested??
    view.resume?.items?.find(x=>x.id===w.id&&x.index&&x.version===ref)?.version??null:submitted?ref:w?.state==='active'?view.oid:null;
  const r=rules(w);
  const errors=[];
  if(!w)errors.push(live.length?'select-work':'documents-only');
  if(source.kind!=='canonical')errors.push(source.kind);
  if(!r)errors.push('no-contract');
  if(source.s?.lifecycle!=='active'||!['active','submitted','review'].includes(w?.state))errors.push('observation');
  if(w&&(!w.boundary||!w.responsible||!w.dependsOn.every(id=>source.valid(id))))errors.push('prerequisite');
  if(r){
    const d=source.s.decisions.find(x=>x.id===r.c.designDecisionId);
    if(d?.state!=='approved'||!(d.resolutionEvent?.order<=source.j.entries.findIndex(e=>e.id===w.id))||
      r.c.repository?.fullName!==view.repo||r.c.repository?.ref!=='refs/heads/'+view.branch||
      r.c.repository?.host!=='github.com')errors.push('design');
  }
  if(!candidate)errors.push('missing-candidate');
  return {w,r,errors,candidate,historical,ref};
}

// All expected checks are enumerated by the frozen work, never by the result.
async function collect(id,policy,read,load){
  const spec=policy.checks.find(q=>q.id===id);
  const out={id,result:'missing'};
  if(!spec)return out;
  try{
    check(safePath(id+'.proof')&&tag(spec.environment)&&tag(spec.verifier)&&hash(spec.record)&&hash(spec.original),'rule');
    const b=load(id+'.json'),proof=load(id+'.proof');
    check(sha(b)===spec.record&&proof.length>0&&sha(proof)===spec.original,'original');
    const e=parse(b);
    for(const key of ['repo','branch','candidate','work','tree','contract','repoId'])check(e[key]===policy[key],'identity');
    check(e.id===id&&e.environment===spec.environment&&e.verifier===spec.verifier&&e.original===spec.original&&
      hash(spec.inputs)&&spec.inputs===e.inputs&&e.clean===true,'inputs');
    Object.assign(out,{record:spec.record,original:spec.original,environment:e.environment,verifier:e.verifier,inputs:e.inputs});
    if(!Number.isFinite(Date.parse(e.finished))||Date.parse(e.finished)>Date.now()||
      !(Date.parse(spec.expires)>Date.now()))return {...out,result:'expired'};
    out.finished=e.finished;
    if(e.status==='failed')return {...out,result:'failed'};
    if(['skipped','blocked','untested'].includes(e.status))return {...out,result:e.status};
    check(e.status==='passed'&&e.exit===0&&e.failed===0&&e.skipped===0&&Number.isSafeInteger(e.passed)&&
      e.passed>0&&e.passed===spec.count,'incomplete');
    if(spec.kind==='local')return {...out,result:'passed'};
    check(spec.kind==='actions'&&e.run===spec.run&&e.number===spec.number,'source');
    if(!read)return {...out,result:'offline'};
    return {...out,...await attempt(read,policy,spec)};
  }catch{return {...out,result:'unverified'};}
}

function simulate(j,w,candidate,ready){
  if(!w||!['active','submitted','review'].includes(w.state))return [];
  const list=[];
  for(const intent of ['accept','return']){
    if(!ready&&(intent==='accept'||w.state==='active'))continue;
    try{
      let clone=structuredClone(j);
      const steps=[...(w.state==='active'?['submit']:[]),...(w.state!=='review'?['review']:[]),intent];
      for(const action of steps){
        let command={kind:'transition',id:w.id,action,note:'仅内存预演'};
        if(action==='submit')Object.assign(command,{version:candidate,reference:'https://github.com/'+j.source.repo+'/commit/'+candidate});
        clone=append(clone,clone.entries.length,{id:'preview-'+action+'-'+clone.entries.length,
          actor:{name:'preview',role:'manager'},at:new Date().toISOString(),command});
      }
      const state=replay(clone),next=state.works.find(x=>x.id===w.id);
      check(sameHistory(j,clone)&&(intent==='accept'?workValid(state,next):next.state==='assigned'),'preview');
      list.push({steps,state:next.state});
    }catch{/* Invalid transitions never become recommendations. */}
  }
  return list;
}

// Policy and the observation always come from the trusted host, independently
// of the export. A positive result only permits showing hypothetical states.
export async function review({view,source,requested,policy,load,read,tree,scope=false,issues=[]}){
  const {w,r,errors,candidate,historical,ref}=plan(view,source,requested);
  errors.push(...issues);
  const packet={schema:'pais/review/1',repo:view.repo,branch:view.branch,source:source.kind,
    head:view.oid,reference:ref,historicalRun:historical?.run??null,work:w?.id??null,state:w?.state??null,candidate,tree:tree??null,contract:r?.contract??null,
    journal:source.digest??null,dependencies:w?.dependsOn.map(id=>({id,valid:source.valid(id)}))??[],
    remote:null,checks:[],errors,decision:'hold',preview:[],writeAuthorized:false,formalSyncAuthorized:false};
  if(!scope)errors.push('scope');
  const bound=r&&policy&&policy.schema==='pais/review-policy/1'&&policy.enabled===true&&
    policy.repo===view.repo&&policy.branch===view.branch&&policy.work===w.id&&
    policy.contract===r.contract&&policy.journal===packet.journal&&hash(policy.journal)&&
    policy.head===view.oid&&fullSha(candidate)&&policy.candidate===candidate&&
    policy.tree===tree&&fullSha(tree)&&Date.parse(policy.expires)>Date.now()&&
    Array.isArray(policy.checks)&&policy.checks.length===r.ids.length&&
    r.ids.every(id=>policy.checks.filter(q=>q?.id===id).length===1);
  if(!bound)errors.push(policy?'policy-mismatch':'no-policy');
  else {
    packet.policy=digest(policy);packet.repoId=policy.repoId;
    if(errors.length)read=undefined;
    if(read){
      try{
        packet.remote=await targetHead(read,policy);
        if(packet.remote!==view.oid)errors.push('remote-changed');
      }catch{errors.push('identity');read=undefined;}
    }
  }
  if(!packet.remote)errors.push('offline');
  for(const id of r?.ids??[])packet.checks.push(bound?await collect(id,policy,read,load):{id,result:'missing'});
  if(bound&&read){
    try{check(await targetHead(read,policy)===packet.remote,'changed');}
    catch{errors.push('remote-changed');}
  }
  if(packet.checks.some(x=>x.result!=='passed'))errors.push('checks');
  if(bound&&(!(Date.parse(policy.expires)>Date.now())||policy.checks.some(x=>!(Date.parse(x.expires)>Date.now()))))errors.push('expired');
  const safe=errors.every(x=>x==='checks');
  if(safe){
    packet.preview=simulate(source.j,w,candidate,!errors.length);
    if(packet.preview.some(p=>p.state==='accepted'))packet.decision='review';
    else if(packet.preview.some(p=>p.state==='assigned')&&packet.checks.some(x=>x.result==='failed'))packet.decision='return';
  }
  return packet;
}

export function compare(packet,text){
  check(typeof text==='string'&&Buffer.byteLength(text)<=max,'packet');
  const given=strictJson(text);
  return encode(given)===encode(packet);
}

function scopeOf(c,view,source,work,rule,candidate,p){
  if(!p||!rule||!fullSha(p.base)||!fullSha(candidate)||(p.schema==='pais/recipe/1'?p.head!==undefined&&p.head!==view.oid:!fullSha(p.head))||candidate===p.base)return false;
  try{
    const ref='refs/heads/'+view.branch,repo=view.repo;
    const at=oid=>resolveSource(objects(c,oid),{repo,ref,work:work.id});
    const base=at(p.base),tested=at(candidate);
    check(base.eligible&&tested.eligible&&base.digest===tested.digest&&base.w.requirements===work.requirements&&
      c.ancestor(candidate,view.oid)&&sameHistory(tested.j,source.j),'baseline');
    const start=base.j.entries.findLast(e=>e.command.id===work.id&&
      (e.command.action==='start'||e.command.kind==='assign'&&e.command.start));
    const until=Date.parse(start.at)+rule.c.budget.totalMinutes*60000;
    check(Number.isFinite(until)&&until>Date.now()&&Date.parse(start.at)<=Date.now(),'expired');
    check(rule.c.designFiles.length>0&&rule.c.designFiles.every(f=>safePath(f.path)&&
      c.g('ls-tree',p.base,'--',f.path).startsWith('100644 blob ')&&
      sha(c.run(['cat-file','blob',p.base+':'+f.path],{bytes:true}))===f.sha256),'design');
    const paths=rule.c.allowedPaths.map(x=>x.endsWith('/**')?x.slice(0,-2):x);
    check(paths.length&&paths.every(x=>safePath(x.replace(/\/$/,''))),'paths');
    const out={checked:0},problems=[];
    const guide=p.schema==='pais/recipe/1'&&work.id==='desktop-d53-guide-20261229'&&p.document==='project/verification/DAILY_HANDOVER.md';
    scan(c,p.base,candidate,paths,out,x=>problems.push(x),n=>protectedPath(n)&&!(guide&&n===p.document));
    check(out.complete&&out.checked>0&&!problems.length,'scope');
    if(candidate!==view.oid){
      check(['submitted','review'].includes(work.state)&&c.g('rev-list','--parents','-n','1',view.oid)===view.oid+' '+candidate,'lineage');
      const changed=c.g('diff','--name-only','--no-renames',candidate,view.oid).split('\n');
      check(changed.every(x=>paths.includes(x)&&/^(?:project\/(?:STATUS\.md|INDEX\.md|PROJECT_(?:MANAGEMENT|VIEW)\.json|verification\/[\w.-]+\.md)|AGENTS\.md)$/.test(x)),'materials');
    }
    return true;
  }catch{return false;}
}

export async function prepare(root,{work='',login,transport,expected,head,prior,checkpoint,doc}={}){
  check(work===''||work==='@doc'||validId(work),'selection');
  const view=inspectLocal(root,checkpoint);
  check(view.workspaceKey&&(!expected||expected===view.workspaceKey)&&(!head||head===view.oid),'changed');
  const c=context(root),ref='refs/heads/'+view.branch;
  const source=resolveSource(objects(c,view.oid),{repo:view.repo,ref});
  const {w,r,candidate}=plan(view,source,work);
  // Choose only from this pinned tree, never a path taken from an imported packet.
  const focus=checkpoint?.key===view.workspaceKey?checkpoint.focus:null;
  const chosen=doc??(work==='@doc'&&focus?.startsWith('file:')?focus.slice(5):
    !w||work==='@doc'?view.docs[0]?.name:undefined);
  let document;
  if(chosen!==undefined){
    check(view.docs.some(d=>d.name===chosen),'document');
    localDocument(root,view.oid,chosen);
    const blob=c.g('rev-parse','--verify',view.oid+':'+chosen);
    check(fullSha(blob),'document');
    document={name:chosen,blob};
  }
  let tree,policy,read;
  const issues=[];
  if(candidate)try{tree=c.g('rev-parse','--verify',candidate+'^{tree}');}catch{issues.push('object');}
  const dir=trustPath(view.repo,view.branch,w?.id??'');
  const load=name=>bytes(dir,name);
  function trust(){
    if(!w||!exists(path.join(dir,'policy.json')))return;
    check(path.relative(c.root,dir).startsWith('..'+path.sep)||path.isAbsolute(path.relative(c.root,dir)),'location');
    return parse(load('policy.json'));
  }
  try{policy=trust();}catch{issues.push('unreadable');}
  if(login!==undefined&&policy){
    if(login===true)login=policy.login;
    if(login!==policy.login||typeof login!=='string'||!/^(?:[a-zA-Z0-9-]{1,39})?$/.test(login))issues.push('identity');
    else {
      // Do not resolve credentials until the source and the pinned policy match.
      let session;
      read=url=>(session??=transport(login))(url);
    }
  }
  const guard=v=>[v.workspaceKey,v.oid,v.next,v.comparison,v.changes];
  if(['reconcile','check-transfer','stopped'].includes(view.next)||checkpoint?.paused)issues.push('stop');
  if(view.changes.conflict||view.comparison==='diverged'||['MERGE_HEAD','REBASE_HEAD','CHERRY_PICK_HEAD','REVERT_HEAD','rebase-merge','rebase-apply']
      .some(x=>exists(path.join(c.dot,x))))issues.push('conflict');
  if(issues.length||!['active','review','submitted'].includes(w?.state))read=undefined;
  const scope=scopeOf(c,view,source,w,r,candidate,policy);
  if(!scope)read=undefined;
  const recipe=policy?.schema==='pais/recipe/1'?policy:undefined;
  const packet=await review({view,source,requested:work,tree,scope,policy:recipe?undefined:policy,load,read,issues});
  if(recipe&&scope&&w&&r&&candidate&&tree){
    // The external recipe predates the result. Never trust a test matrix or
    // an account selector extracted from the candidate or pasted material.
    const host={
      file:(oid,n)=>{
        check(fullSha(oid)&&safePath(n)&&c.g('ls-tree',oid,'--',n).startsWith('100644 blob '),'file');
        return c.run(['cat-file','blob',oid+':'+n],{bytes:true});
      },
      original:id=>load(id+'.proof'),
      snapshot:oid=>({oid,tree:c.g('rev-parse','--verify',oid+'^{tree}')})
    };
    try{
      check(recipe.repo===view.repo&&recipe.branch===view.branch&&recipe.work===w.id&&
        (!recipe.candidate||recipe.candidate===candidate)&&Date.parse(recipe.expires)>Date.now(),'recipe');
      const generated=await derive(recipe,candidate,host);
      check(generated.tree===tree&&generated.contract===r.contract,'binding');
      const problems=packet.errors.filter(e=>!['no-policy','offline','checks'].includes(e));
      if(read&&!problems.length){
        packet.remote=await targetHead(read,recipe);
        check(packet.remote===view.oid,'advanced');
      }
      const facts=await autoCollect(generated,{...host,read:packet.remote?read:undefined});
      packet.checks=facts.checks;packet.evidence=facts.stamp;packet.repoId=recipe.repoId;packet.policy=digest(recipe);
      if(!facts.ready)problems.push('checks');
      if(!packet.remote)problems.push('offline');
      else check(await targetHead(read,recipe)===packet.remote,'advanced');
      check(Date.parse(recipe.expires)>Date.now(),'expired');
      for(const row of facts.checks)if(row.verifier)
        check(sha(host.original(row.id))===row.original,'changed');
      packet.errors=problems;
      if(!problems.length){
        packet.preview=simulate(source.j,w,candidate,true);
        if(packet.preview.some(p=>p.state==='accepted'))packet.decision='review';
      }
    }catch(e){
      packet.decision='hold';packet.preview=[];
      packet.errors=packet.errors.filter(x=>x!=='no-policy');
      packet.errors.push(e.reason==='advanced'?'remote-changed':e.reason==='identity'?'identity':'policy-mismatch');
    }
  }
  check(encode(guard(inspectLocal(root,checkpoint)))===encode(guard(view)),'changed');
  if(policy){
    check(encode(policy)===encode(trust()),'changed');
    for(const row of packet.checks)if(row.record)check(sha(load(row.id+'.json'))===row.record&&sha(load(row.id+'.proof'))===row.original,'changed');
  }
  if(packet.preview.length)check(scopeOf(c,view,source,w,r,candidate,policy),'changed');
  if(document)packet.document=document;
  if(w&&r&&candidate&&source.kind==='canonical'){
    try{
      packet.automatic=inputsAt(c,candidate,w);
      check(packet.automatic.matched===packet.automatic.total,'design');
    }catch{
      packet.decision='hold';packet.preview=[];packet.errors.push('design');
    }
  }
  if(prior!==undefined)check(compare(packet,prior),'mismatch');
  return {packet,matched:prior!==undefined,remaining:view.changes};
}
