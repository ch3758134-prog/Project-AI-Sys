import fs from 'node:fs';
import path from 'node:path';
import {parseJournal,replay,workValid} from '../../desktop/src/shared/management.ts';
import {sha,hash,fullSha,strictJson,canonical,requireThat as must} from '../workflow/state.mjs';
import {git,inspectRepo,JOURNAL} from '../workflow/git.mjs';

const types=['research','build','simulation','hardware'];
const positive=n=>Number.isSafeInteger(n)&&n>0;
const label=s=>typeof s==='string'&&/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,127}$/.test(s);
const decode=b=>strictJson(new TextDecoder('utf-8',{fatal:true}).decode(b));
const digest=o=>sha(JSON.stringify(o));
function exact(o,fields){
  const names=fields?fields.split(' '):[];
  must(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===names.length&&
    names.every(k=>Object.hasOwn(o,k)),'unexpected or missing fields');
}
function list(a,valid){
  must(Array.isArray(a)&&a.length>0&&new Set(a).size===a.length&&a.every(valid),'invalid list');
}
function timestamp(s){
  const n=Date.parse(s);
  must(Number.isFinite(n)&&new Date(n).toISOString()===s,'invalid UTC time');
  return n;
}
function safe(p){
  return typeof p==='string'&&p.length<=512&&p.split('/').every(part=>
    /^[\p{Letter}\p{Number}_. -]+$/u.test(part)&&!/[. ]$/.test(part)&&!/^ /.test(part)&&
    !/^(\.git|con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(part));
}
function file(dir,name){
  const f=path.join(dir,name),s=fs.lstatSync(f);
  canonical(f);
  must(s.isFile()&&s.nlink===1&&s.size>0&&s.size<=2097152,'invalid evidence file');
  return fs.readFileSync(f);
}
function policy(p,actor,target,now){
  exact(p,'repo ref work actor base candidate contract epoch attempt issued expires inputs required');
  must(typeof p.repo==='string'&&p.repo.split('/').length===2&&p.repo.split('/').every(label)&&
    p.ref==='refs/heads/main'&&label(p.work)&&label(actor)&&actor===p.actor,'wrong authority');
  must(fullSha(p.base)&&fullSha(target)&&target===p.candidate&&hash(p.contract)&&hash(p.inputs)&&
    positive(p.epoch)&&positive(p.attempt),'wrong target or version');
  must(timestamp(p.issued)<=now&&now<timestamp(p.expires),'authorization expired or not yet valid');
  must(Array.isArray(p.required),'invalid requirements');
  list(p.required.map(r=>r.type),t=>types.includes(t));
  for(const r of p.required){
    exact(r,'type verifier count');
    must(hash(r.verifier)&&positive(r.count),'invalid verifier');
  }
}

// Use the real M2 reducer; neither a view nor the candidate's copy grants authority.
function task(bytes,p,begin,now){
  const j=parseJournal(decode(bytes)),s=replay(j);
  must(j.source?.repo===p.repo&&'refs/heads/'+j.source.ref===p.ref&&s.lifecycle==='active','wrong project');
  const w=s.works.find(x=>x.id===p.work);
  must(w&&w.responsible===p.actor&&(begin?w.state==='assigned':
    ['active','submitted','review','accepted'].includes(w.state)),'work not eligible');
  const valid=id=>{const prior=s.works.find(x=>x.id===id);return prior&&workValid(s,prior);};
  must(w.dependsOn.every(valid)&&(w.state!=='accepted'||valid(w.id)),'invalid prerequisite');
  if(!begin&&w.state!=='active')must(w.submission?.version===p.candidate&&
    w.submission.reference==='https://github.com/'+p.repo+'/commit/'+p.candidate,'wrong submission');
  const parts=w.requirements.split('PAIS_DESIGN_CONTRACT_V1:');
  must(parts.length===2&&sha(parts[1])===p.contract,'contract mismatch');
  const c=strictJson(parts[1]);
  exact(c,'schema workId goalId designDecisionId classification repository designFiles reviewChecks startWhen allowedPaths deliverables nonGoals acceptanceIds budget stopOn');
  exact(c.repository,'host fullName ref');
  exact(c.startWhen,'kind');
  must(c.schema==='pais/design-contract/1'&&c.workId===p.work&&c.goalId===w.goalId&&
    c.classification==='structural'&&c.startWhen.kind==='explicit-authorization'&&
    c.repository.host==='github.com'&&c.repository.fullName===p.repo&&c.repository.ref===p.ref,'contract scope');
  const decision=s.decisions.find(x=>x.id===c.designDecisionId);
  must(decision?.state==='approved'&&decision.resolutionEvent.order<=j.entries.findIndex(x=>x.id===w.id)&&
    JSON.stringify(c.reviewChecks)==='["D01","D02","D03","D04","D05","D06","D07","D08","D09"]','design not approved');
  for(const a of [c.deliverables,c.nonGoals,c.acceptanceIds])list(a,x=>typeof x==='string'&&x.trim());
  list(c.allowedPaths,x=>typeof x==='string'&&safe(x.replace(/\/\*\*$/,'')));
  must(Array.isArray(c.designFiles),'design required');
  list(c.designFiles.map(f=>f.path),safe);
  list(c.designFiles.map(f=>f.sha256),hash);
  for(const f of c.designFiles)exact(f,'path sha256');
  exact(c.budget,'totalMinutes maxExperimentMinutes progressMinutes');
  const total=c.budget.totalMinutes;
  must(Object.values(c.budget).every(n=>positive(n)&&n<=total)&&total<=10080&&
    timestamp(p.expires)-timestamp(p.issued)<=total*60000,'invalid budget');
  list(c.stopOn,x=>['completed','blocked','budget-expired','cancelled'].includes(x));
  must(c.stopOn.length===4,'stop conditions');
  const start=begin?null:j.entries.findLast(e=>e.command.id===w.id&&
    ((e.command.kind==='transition'&&e.command.action==='start')||(e.command.kind==='assign'&&e.command.start)));
  if(!begin){
    must(start&&timestamp(start.at)<=now&&timestamp(p.issued)>=timestamp(start.at)&&
      timestamp(p.expires)<=timestamp(start.at)+total*60000,'outside work window');
    if(w.correction)must(j.entries.indexOf(start)>j.entries.findIndex(e=>e.id===w.correction.id),'obsolete start');
  }
  return {c,w,start:start?.id??null};
}

// Read Git objects only. No checkout, index refresh, filters or candidate code.
function inspect(repo,dir,p,c,begin){
  inspectRepo(dir,repo);
  const run=(...args)=>git(dir,repo,args);
  const unchanged=()=>must(run('symbolic-ref','HEAD')===p.ref&&run('rev-parse','HEAD')===p.candidate&&
    run('config','--local','--get-all','remote.origin.url')==='https://github.com/'+p.repo+'.git','wrong checkout');
  unchanged();
  must(run('cat-file','-t',p.base)==='commit'&&run('cat-file','-t',p.candidate)==='commit','not a commit');
  for(const f of c.designFiles){
    must(run('ls-tree',p.base,'--',f.path).startsWith('100644 blob ')&&
      sha(git(dir,repo,['cat-file','blob',p.base+':'+f.path],{raw:true}))===f.sha256,'design bytes changed');
  }
  const chain=run('rev-list','--max-count=33','--parents',p.base+'..'+p.candidate);
  if(begin)must(p.base===p.candidate,'begin requires baseline');
  else {
    const commits=chain.split('\n');
    must(chain&&commits.length<=32,'empty or excessive history');
    let next=p.candidate;
    for(const line of commits){
      const [child,parent,...others]=line.split(' ');
      must(child===next&&fullSha(parent)&&others.length===0,'nonlinear history');
      next=parent;
    }
    must(next===p.base,'divergent baseline');
    const protectedNames=[JOURNAL,...c.designFiles.map(f=>f.path)].map(x=>x.toLowerCase());
    for(const line of commits){
      const [child,parent]=line.split(' ');
      const raw=git(dir,repo,['diff-tree','--no-commit-id','--no-renames','--no-ext-diff','--no-textconv',
        '--raw','-r','-z',parent,child,'--'],{raw:true});
      const items=new TextDecoder('utf-8',{fatal:true}).decode(raw).split('\0');
      must(items.pop()===''&&items.length>0&&items.length%2===0,'empty change');
      for(let i=0;i<items.length;i+=2){
        const name=items[i+1];
        must(/^:(100644|100755|000000) (100644|100755|000000) [a-f0-9]+ [a-f0-9]+ [AMD]$/.test(items[i])&&
          safe(name)&&!protectedNames.includes(name.toLowerCase())&&c.allowedPaths.some(rule=>
            rule.endsWith('/**')?name.startsWith(rule.slice(0,-2)):name===rule),'outside scope or unsafe file');
      }
    }
    must(run('rev-parse',p.base+'^{tree}')!==run('rev-parse',p.candidate+'^{tree}'),'no net change');
  }
  const tree=run('rev-parse',p.candidate+'^{tree}');
  unchanged();
  return tree;
}

function evidence(dir,p,records,seal,now){
  exact(records,p.required.map(x=>x.type).join(' '));
  const refs=[];
  for(const r of p.required){
    const bytes=file(dir,r.type+'.json');
    must(sha(bytes)===records[r.type],'unapproved record');
    const e=decode(bytes);
    exact(e,'seal type verifier source ended exit passed failed skipped original');
    must(e.seal===seal&&e.type===r.type&&e.verifier===r.verifier&&
      typeof e.source==='string'&&e.source.trim()&&e.source.length<=512,'wrong evidence identity');
    must(timestamp(e.ended)>=timestamp(p.issued)&&timestamp(e.ended)<=now&&
      e.exit===0&&e.passed===r.count&&e.failed===0&&e.skipped===0,'incomplete or failed checks');
    must(sha(file(dir,r.type+'.proof'))===e.original,'original mismatch');
    refs.push({type:r.type,record:records[r.type],original:e.original});
  }
  return refs;
}

// The reviewer supplies a CURRENT trusted pin out of band, never from the target.
// now is injectable for historical test vectors only. The CLI always uses wall time.
export function gate(mode,repo,dir,pin,actor,target,now=Date.now()){
  must(['begin','seal','review'].includes(mode),'unsupported action',2);
  fs.lstatSync(repo);fs.lstatSync(dir);
  canonical(repo);canonical(dir);
  const separate=(a,b)=>{const s=path.relative(a,b);return path.isAbsolute(s)||s==='..'||s.startsWith('..'+path.sep);};
  must(separate(repo,dir)&&separate(dir,repo),'independent authority required');
  const bytes=file(dir,'authority.json');
  must(sha(bytes)===pin,'untrusted authority');
  const a=decode(bytes);
  exact(a,'schema policy journal records');
  must(a.schema==='pais/review/1','unsupported authority');
  const p=a.policy,begin=mode==='begin';
  policy(p,actor,target,now);
  const journal=file(dir,'journal.json');
  must(sha(journal)===a.journal,'wrong M2 snapshot');
  const {c,w,start}=task(journal,p,begin,now);
  if(mode!=='review')exact(a.records,'');
  const tree=inspect(repo,dir,p,c,begin);
  const seal=digest({policy:p,tree,start});
  const refs=mode==='review'?evidence(dir,p,a.records,seal,now):[];
  must(sha(file(dir,'authority.json'))===pin&&sha(file(dir,'journal.json'))===a.journal,'review inputs changed');
  return {ok:true,mode,work:w.id,state:w.state,submission:w.submission?.reference??null,
    candidate:target,tree,seal,expires:p.expires,refs,reviewEligible:mode==='review',
    formalSyncAuthorized:false};
}
if(import.meta.main){
  const args=process.argv.slice(2);
  try{
    must(args.length===6,'usage: gate.mjs begin|seal|review ABS_REPO ABS_AUTHORITY_DIR PIN ACTOR SHA',2);
    const result=gate(...args);
    must(Date.now()<timestamp(result.expires),'expired during verification');
    console.log(JSON.stringify(result));
  }catch(e){
    const code=e.code===2?2:['ENOENT','EACCES','EPERM'].includes(e.code)?4:3;
    console.log(JSON.stringify({ok:false,reviewEligible:false,formalSyncAuthorized:false,
      error:code===2?e.message:code===4?'input unavailable':e.code===3?e.message:'invalid or unavailable input'}));
    process.exitCode=code;
  }
}
