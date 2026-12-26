import {readFileSync} from 'node:fs';
import {parseJournal,replay,workValid} from '../../desktop/src/shared/management.ts';
import {strictJson,sha,fullSha,hash,keys} from '../workflow/state.mjs';

const identity=['repo','ref','candidate','workflow','run','attempt','job','jobName','artifact','artifactDigest'];
const requireMatch=(ok,reason)=>{if(!ok)throw Error(reason);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
function decode(bytes){
  return strictJson(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}

// The policy and authoritative M2 snapshot must be supplied by the reviewer.
// No execution from a candidate, network requests, mutation, or write permit.
export function check(policyBytes,evidenceBytes,journalBytes,candidate,now=Date.now()){
  const p=keys(decode(policyBytes),['schema','work','required','evidenceSha256',...identity],'policy');
  const e=keys(decode(evidenceBytes),['schema','runState','jobState','runResult','jobResult','expired','expiresAt','checkout','checks',...identity],'evidence');
  requireMatch(p.schema==='pais/evidence-policy/1'&&e.schema==='pais/evidence/1','unsupported schema');
  requireMatch(fullSha(candidate)&&candidate===p.candidate&&candidate===e.checkout,'candidate or checkout mismatch');
  requireMatch(typeof p.work==='string'&&/^[A-Za-z0-9_.-]+$/.test(p.work)&&
    /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(p.repo)&&
    typeof p.ref==='string'&&p.ref.startsWith('refs/heads/')&&
    /^\.github\/workflows\/[\w.-]+\.ya?ml$/.test(p.workflow)&&
    typeof p.jobName==='string'&&p.jobName.trim()&&[p.run,p.attempt,p.job,p.artifact].every(positive)&&
    /^sha256:[a-f0-9]{64}$/.test(p.artifactDigest)&&hash(p.evidenceSha256),'invalid policy');
  for(const key of identity)requireMatch(e[key]===p[key],key+' mismatch');
  requireMatch(e.runState==='completed'&&e.jobState==='completed'&&e.runResult==='success'&&e.jobResult==='success','run or job unsuccessful');
  requireMatch(e.expired===false&&typeof e.expiresAt==='string'&&Date.parse(e.expiresAt)>now,'artifact expired or unavailable');
  requireMatch(p.required&&typeof p.required==='object'&&!Array.isArray(p.required)&&Object.keys(p.required).length>0,'empty requirements');
  keys(e.checks,Object.keys(p.required),'checks');
  for(const [name,count] of Object.entries(p.required)){
    const result=keys(e.checks[name],['passed','failed','skipped'],name);
    requireMatch(positive(count)&&result.passed===count&&result.failed===0&&result.skipped===0,'incomplete check '+name);
  }
  requireMatch(sha(evidenceBytes)===p.evidenceSha256,'evidence byte digest mismatch');
  const j=parseJournal(decode(journalBytes)),state=replay(j);
  requireMatch(j.source?.repo===p.repo&&'refs/heads/'+j.source.ref===p.ref,'M2 source mismatch');
  const w=state.works.find(x=>x.id===p.work);
  requireMatch(w&&['submitted','review','accepted'].includes(w.state),'no current submission');
  requireMatch(w.submission?.version===candidate&&w.submission.reference==='https://github.com/'+p.repo+'/commit/'+candidate,'submitted source mismatch');
  const valid=id=>{const item=state.works.find(x=>x.id===id);return Boolean(item&&workValid(state,item));};
  requireMatch(w.dependsOn.every(valid)&&(w.state!=='accepted'||valid(w.id)),'prerequisite or acceptance invalid');
  return {ok:true,work:w.id,state:w.state,candidate,run:p.run,checks:Object.keys(p.required),scope:'offline-evidence-match',formalSyncAuthorized:false};
}
if(import.meta.main){
  let code=2;
  try{
    const args=process.argv.slice(2),opts=new Map();
    for(let i=0;i<args.length;i+=2){
      const k=args[i],v=args[i+1];
      requireMatch(['--policy','--evidence','--journal','--candidate'].includes(k)&&!opts.has(k)&&v&&!v.startsWith('--'),'unknown, duplicate or missing argument');
      opts.set(k,v);
    }
    requireMatch(opts.size===4,'need --policy --evidence --journal --candidate');
    code=4;
    const bytes=['--policy','--evidence','--journal'].map(k=>readFileSync(opts.get(k)));
    code=3;console.log(JSON.stringify(check(...bytes,opts.get('--candidate'))));
  }catch(error){
    console.log(JSON.stringify({ok:false,code,reason:code===4?'cannot read supplied input':error.message,formalSyncAuthorized:false}));
    process.exitCode=code;
  }
}
