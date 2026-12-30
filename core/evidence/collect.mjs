// No commands, path hints or success flags from the candidate are executed.
// Recipes are installed by a trusted host. A manifest is data, never a permit.
import {sha,strictJson,hash,fullSha} from '../workflow/state.mjs';
import {check,safePath,validId} from '../continuity/repository.mjs';
import {attempt} from './attempt.mjs';
import {resolveSource} from '../continuity/intake.mjs';

export const journal='project/PROJECT_MANAGEMENT.json';
export const digest=v=>sha(JSON.stringify(v));
export function frozen(w){
  const parts=w?.requirements.split('PAIS_DESIGN_CONTRACT_V1:');
  check(parts?.length===2,'contract');
  const rule=strictJson(parts[1]);
  check(rule.workId===w.id&&rule.goalId===w.goalId&&rule.schema==='pais/design-contract/1','contract');
  check(Array.isArray(rule.acceptanceIds)&&rule.acceptanceIds.length>0&&rule.acceptanceIds.length<=64&&
    rule.acceptanceIds.every(validId)&&new Set(rule.acceptanceIds).size===rule.acceptanceIds.length,'checks');
  return {rule,contract:sha(parts[1])};
}
export function fixedSource(data,p){
  const s=resolveSource({[journal]:Buffer.from(data)},{repo:p.repo,ref:'refs/heads/'+p.branch,work:p.work});
  check(s.kind==='canonical'&&s.s.lifecycle==='active'&&s.w?.responsible&&s.w.boundary&&s.w.dependsOn.every(s.valid),'source');
  const {rule,contract}=frozen(s.w);
  const i=s.j.entries.findIndex(e=>e.id===p.work);
  const at=s.j.entries.findIndex(e=>e.command.kind==='resolve'&&e.command.id===rule.designDecisionId&&e.command.approved);
  check(at>=0&&at<i&&s.s.decisions.find(x=>x.id===rule.designDecisionId)?.state==='approved'&&
    rule.repository?.host==='github.com'&&rule.repository.fullName===p.repo&&rule.repository.ref===s.ref&&
    contract===p.contract,'approval');
  return {...s,rule};
}

// Derive a fixed attempt from the candidate, never from a pasted report.
export async function workflow(p,spec,read){
  const root='/repos/'+p.repo+'/actions/runs';
  check(Number.isSafeInteger(spec.workflow)&&spec.workflow>0&&Array.isArray(spec.jobs)&&spec.jobs.length>0,'workflow');
  const list=await read(root+'?head_sha='+p.candidate+'&per_page=100');
  check(list.total_count===list.workflow_runs.length&&list.total_count<=100,'incomplete');
  const matching=list.workflow_runs.filter(r=>r.workflow_id===spec.workflow&&r.head_sha===p.candidate&&
    r.event==='push'&&r.head_branch===p.branch&&r.repository?.id===p.repoId&&r.head_repository?.id===p.repoId);
  if(matching.length!==1)return {result:matching.length?'ambiguous':'missing'};
  const fixed=matching[0],run=fixed.id,number=fixed.run_attempt;
  check(Number.isSafeInteger(run)&&run>0&&Number.isSafeInteger(number)&&number>0,'run');
  if(spec.path)check(fixed.path===spec.path,'workflow-path');
  if(fixed.status!=='completed')return {result:'blocked',run,number};
  const cache=new Map();
  const get=async url=>{
    if(!cache.has(url))cache.set(url,await read(url));
    return cache.get(url);
  };
  const jobs=[];
  for(let page=1;page<=5;page++){
    const v=await get(root+'/'+run+'/attempts/'+number+'/jobs?per_page=100&page='+page);
    jobs.push(...v.jobs);
    if(jobs.length>=v.total_count)break;
  }
  check(new Set(spec.jobs.map(j=>j.name)).size===spec.jobs.length,'matrix');
  const required=spec.jobs.map(j=>{
    const rows=jobs.filter(row=>row.name===j.name);
    check(rows.length===1&&j.steps.every(s=>typeof s==='string'&&s.trim()),'missing-job');
    return {...j,id:rows[0].id};
  });
  const status=await attempt(u=>u.includes('/jobs?')?get(u):read(u),p,{...spec,run,number,jobs:required});
  const later=await read(root+'?head_sha='+p.candidate+'&per_page=100');
  check(later.total_count===later.workflow_runs.length&&later.workflow_runs.filter(r=>r.workflow_id===spec.workflow&&r.event==='push').length===1&&
    later.workflow_runs.some(r=>r.id===run&&r.run_attempt===number&&r.status==='completed'&&r.conclusion===fixed.conclusion),'changed');
  return {...status,workflow:spec.workflow,original:digest(required.map(j=>{
    const v=jobs.find(k=>k.id===j.id);
    return [v.id,v.name,v.conclusion,v.steps?.map(s=>[s.name,s.conclusion])??[]];
  }))};
}

// Parse only structured results from the host's separate, pinned output store.
// A local record does not prove that any hardware was used.
export function verifySuite(bytes,spec,p){
  check(Buffer.isBuffer(bytes)&&bytes.length&&bytes.length<=1048576&&hash(spec.verifier)&&hash(spec.inputs)&&
    hash(spec.original)&&sha(bytes)===spec.original,'original');
  const x=strictJson(new TextDecoder('utf8',{fatal:true}).decode(bytes));
  for(const k of ['work','candidate','repo','branch','contract'])check(x[k]===p[k],'identity');
  check(x.schema==='pais/test-result/1'&&x.check===spec.id&&x.verifier===spec.verifier&&x.inputs===spec.inputs&&
    x.environment===spec.environment&&validId(x.environment)&&x.clean===true&&Number.isSafeInteger(x.exit),'execution');
  check(Array.isArray(x.cases)&&x.cases.length>0&&x.cases.length<=10000&&
    x.cases.every(t=>validId(t.name)&&['pass','fail','skip'].includes(t.result))&&
    new Set(x.cases.map(t=>t.name)).size===x.cases.length,'cases');
  const names=x.cases.map(t=>t.name).sort();
  check(spec.cases.length>0&&digest(names)===digest([...spec.cases].sort()),'coverage');
  const result=x.exit!==0||x.cases.some(c=>c.result==='fail')?'failed':x.cases.some(c=>c.result==='skip')?'skipped':'passed';
  return {result,count:names.length,original:spec.original,inputs:x.inputs,verifier:x.verifier,environment:x.environment};
}

export async function collect(p,host){
  check(fullSha(p.candidate)&&validId(p.work)&&hash(p.contract)&&hash(p.journal)&&
    Number.isSafeInteger(p.repoId)&&p.repoId>0&&p.branch==='main'&&/^[\w.-]+\/[\w.-]+$/.test(p.repo),'policy');
  const seal=digest(p);
  const snapshot=await host.snapshot(p.candidate);
  check(snapshot.oid===p.candidate&&fullSha(snapshot.tree)&&snapshot.tree===p.tree,'candidate');
  const source=fixedSource(await host.file(p.candidate,journal),p);
  check(source.eligible&&source.digest===p.journal,'journal');
  const {acceptanceIds:ids,designFiles}=source.rule;
  check(Array.isArray(designFiles)&&designFiles.length>0&&ids.length===p.checks.length&&
    ids.every(id=>p.checks.filter(q=>q.id===id).length===1),'requirements');
  for(const f of designFiles){
    check(safePath(f.path)&&hash(f.sha256)&&sha(await host.file(p.candidate,f.path))===f.sha256,'design');
  }
  const checks=[];
  for(const id of ids){
    const spec=p.checks.find(s=>s.id===id);
    let fact;
    try{
      if(spec.kind==='document'){
        check(safePath(spec.path)&&spec.path.endsWith('.md')&&source.rule.allowedPaths.includes(spec.path)&&
          Array.isArray(spec.required)&&spec.required.length>0&&spec.required.every(s=>typeof s==='string'&&s.trim()),'document');
        const bytes=Buffer.from(await host.file(p.candidate,spec.path));
        check(bytes.length>0&&bytes.length<=524288,'document');
        const text=new TextDecoder('utf8',{fatal:true}).decode(bytes);
        fact={result:spec.required.every(s=>text.includes(s))?'passed':'failed',original:sha(bytes)};
      }else if(spec.kind==='actions')fact=host.read?await workflow(p,spec,host.read):{result:'offline'};
      else if(spec.kind==='suite')fact=verifySuite(await host.original(id),spec,p);
      else fact={result:'unsupported'};
    }catch{fact={result:'unverified'};}
    checks.push({id,...fact});
  }
  check(seal===digest(p),'policy-changed');
  const record={schema:'pais/automatic/1',repo:p.repo,branch:p.branch,repoId:p.repoId,work:p.work,candidate:p.candidate,
    tree:p.tree,journal:p.journal,contract:p.contract,requirements:digest(p.checks),checks};
  return {...record,stamp:digest(record),ready:checks.every(x=>x.result==='passed'),writeAuthorized:false};
}

export async function verify(p,host,original){
  const current=await collect(p,host);
  check(digest(current)===digest(original),'evidence-changed');
  return current;
}

// A one-time external recipe fixes the work and its trusted baseline. The
// candidate, tree, input hashes, job IDs and results are derived, not typed.
export async function derive(recipe,candidate,host){
  check(recipe.schema==='pais/recipe/1'&&recipe.enabled===true&&fullSha(recipe.base)&&fullSha(candidate)&&
    hash(recipe.baseline)&&recipe.branch==='main'&&validId(recipe.work),'recipe');
  const raw=await host.file(recipe.base,journal);
  check(sha(raw)===recipe.baseline,'baseline');
  const s=resolveSource({[journal]:Buffer.from(raw)},{repo:recipe.repo,ref:'refs/heads/main',work:recipe.work});
  check(s.eligible,'unapproved');
  const {rule,contract}=frozen(s.w);
  const snap=await host.snapshot(candidate);
  check(snap.oid===candidate&&fullSha(snap.tree),'tree');
  const checks=recipe.checks.map(x=>{
    if(x.kind!=='actions')return x;
    check(safePath(x.path)&&/^\.github\/workflows\/[\w.-]+\.ya?ml$/.test(x.path)&&hash(x.definition),'workflow');
    return x;
  });
  for(const x of checks.filter(x=>x.kind==='actions')){
    check(sha(await host.file(recipe.base,x.path))===x.definition&&sha(await host.file(candidate,x.path))===x.definition,'workflow-changed');
  }
  check(rule.acceptanceIds.length===checks.length,'matrix');
  return {...recipe,candidate,tree:snap.tree,checks,contract,journal:recipe.baseline};
}

export function inputsAt(c,candidate,w){
  const {rule,contract}=frozen(w);
  check(fullSha(candidate)&&rule.designFiles.length>0&&rule.designFiles.length<=16,'design');
  const rows=rule.designFiles.map(f=>{
    check(safePath(f.path)&&hash(f.sha256),'path');
    const oid=c.g('rev-parse','--verify',candidate+':'+f.path);
    check(fullSha(oid)&&c.g('ls-tree',candidate,'--',f.path).startsWith('100644 blob ')&&
      Number(c.g('cat-file','-s',oid))<=2097152,'file');
    const actual=sha(c.run(['cat-file','blob',oid],{bytes:true}));
    return [f.sha256,actual];
  });
  return {matched:rows.filter(([x,y])=>x===y).length,total:rows.length,inputs:digest([candidate,contract,rows])};
}
