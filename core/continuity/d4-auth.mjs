// No credential, token derivative, stderr, or proxy endpoint in locks, telemetry or results.
import fs from 'node:fs';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import {atomic,canonical,exists,read,id,sha} from '../workflow/state.mjs';
import {executable} from '../workflow/git.mjs';
import {check} from './repository.mjs';
import {beginObservation,observeIdentity} from './d4-rotation.mjs';
import {chooseRoute,routeGuard} from './d4-route.mjs';

export function environment(env,proxy){
  const out={GH_PROMPT_DISABLED:'1',GH_NO_UPDATE_NOTIFIER:'1',GH_NO_EXTENSION_UPDATE_NOTIFIER:'1'};
  for(const k of ['PATH','Path','SystemRoot','WINDIR','TEMP','TMP','TMPDIR','HOME','USERPROFILE','APPDATA','LOCALAPPDATA'])
    if(env[k])out[k]=env[k];
  if(proxy)out.HTTPS_PROXY=proxy;
  return out;
}
export function provider(home,account,proxy,env=process.env){
  const gh=executable('gh'),args=['auth','token','--hostname','github.com','--user',account.login];
  const opts={cwd:home,windowsHide:true,env:environment(env,proxy)};
  function stored(secure){
    const r=spawnSync(gh,[...args,'--no-refresh',...(secure?['--secure-storage']:[])],
      {...opts,encoding:'utf8',timeout:4500,maxBuffer:8192,stdio:['ignore','pipe','ignore']});
    const value=r.stdout?.trim();
    check(!r.error&&r.status===0&&value&&/^[!-~]+$/.test(value),'keyring-unavailable');
    return value;
  }
  return {
    read(){
      const value=stored(true);
      check(value===stored(false),'credential-source-changed');
      return value;
    },
    rotate(record){
      // Only gh can finish a refresh after the caller goes away. No stdin, IPC, or Git capability.
      return new Promise((resolve,reject)=>{
        const child=spawn(gh,[...args,'--secure-storage'],{...opts,detached:true,stdio:'ignore'});
        child.once('error',()=>reject(Object.assign(Error('gh-unavailable'),{reason:'gh-unavailable'})));
        child.once('exit',code=>resolve(code===0));
        if(child.pid)record(child.pid);
        child.unref();
      });
    }
  };
}
const alive=pid=>{try{process.kill(pid,0);return true;}catch(e){return e.code!=='ESRCH';}};
function release(file,owner){
  check(read(file).op===owner.op,'auth-lock-changed');
  fs.unlinkSync(file);
}
export async function maintain(directory,account,policy,until,adapters={}){
  check(/^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}$/.test(account.login)&&typeof account.id==='string'&&
    /^[1-9]\d{0,19}$/.test(account.id),'invalid-account');
  const home=canonical(directory),base=path.join(home,'auth-'+sha('github.com/'+account.id));
  const lock=base+'.lock',result=base+'.json',start=Date.now(),deadline=Math.min(until,start+30000);
  const valid=()=>check(Date.now()<deadline,'auth-timeout');
  const owner={op:id(),pid:process.pid,at:start,phase:'checking'};
  let leader=false,observed,interrupted=false;
  for(;;){
    valid();
    try{fs.writeFileSync(lock,JSON.stringify(owner),{flag:'wx',mode:0o600});leader=true;break;}
    catch(e){check(e.code==='EEXIST','auth-lock-unavailable');}
    if(!exists(lock))continue;
    let last;
    try{last=read(lock);}catch{await sleep(80);continue;}
    check(Number.isSafeInteger(last.pid)&&last.pid>0&&last.op,'auth-lock-invalid');
    observed=last.op;
    if(!alive(last.pid)){
      // A crash between launching gh and recording its PID cannot be resolved from age.
      check(last.phase==='checking'||last.phase==='running'&&Number.isSafeInteger(last.child)&&last.child>0&&!alive(last.child),'auth-review');
      interrupted=true;break;
    }
    await sleep(100);
  }
  let keep=false,proxy;
  const finish=(phase,wait=0)=>atomic(result,{op:owner.op,phase,at:Date.now(),retryAt:Date.now()+wait,route:proxy?'system':'direct'});
  try{
    const prev=exists(result)?read(result):null;
    if(prev)check(Number.isFinite(prev.retryAt)&&prev.retryAt<=Date.now(),'auth-cooldown');
    proxy=await (adapters.route??chooseRoute)(policy);
    const client=(adapters.provider??provider)(home,account,proxy);
    valid();
    const prior=client.read();
    valid();
    if(interrupted){
      // Verify by GET only before retiring the stale marker. Never launch a replacement exchange here.
      return {token:prior,proxy,verified:()=>release(lock,{op:observed})};
    }
    const cooldown=op=>delay=>{
      if(!exists(lock)&&read(result).op===op)atomic(result,{op,phase:'recheck',at:Date.now(),
        retryAt:Date.now()+Math.max(60000,Number.isFinite(delay)?delay:0),route:proxy?'system':'direct'});
    };
    if(prev?.phase==='ready'&&(prev.op===observed||prev.at>=start))
      return {token:prior,proxy,failed:cooldown(prev.op)};
    // Check the actual stored login before allowing one official maintenance attempt.
    // Old 401 is recoverable, but cannot become a verified pre-rotation identity.
    check(!adapters.provider||typeof adapters.request==='function','isolated-identity-required');
    const observe=value=>observeIdentity(account,value,policy,proxy,deadline,adapters.request);
    const before=await observe(prior);
    valid();
    check(client.read()===prior,'credential-source-changed');
    const record=beginObservation(home,account,owner.op,proxy,before);
    routeGuard(policy,proxy);valid();
    owner.phase='launching';atomic(lock,owner);
    let timer;
    valid();
    const exchange=client.rotate(pid=>{
      // If the PID cannot be published, leave the ambiguous marker in place for review.
      owner.phase='running';owner.child=pid;
      try{atomic(lock,owner);}catch{keep=true;check(false,'auth-review');}
    });
    let ok;
    try{
      ok=await Promise.race([exchange,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),Math.max(0,deadline-Date.now()));})]);
    }finally{clearTimeout(timer);}
    if(ok===null){
      keep=true;
      // No continuation to a business operation. The next caller must re-read the keyring.
      const done=()=>{finish('interrupted',60000);release(lock,owner);};
      exchange.then(done,done).catch(()=>{});
      check(false,'auth-timeout');
    }
    const token=client.read();
    valid();check(ok,'maintenance-unconfirmed');
    const changed=prior!==token;
    check(changed||before==='matched','account-unavailable');
    const after=changed?await observe(token):null;
    check(!changed||after==='matched','account-unavailable');
    valid();
    if(changed)check(client.read()===token,'credential-source-changed');
    valid();record(changed,after);valid();
    finish('ready');
    return {token,proxy,rotated:prior!==token,failed:cooldown(owner.op)};
  }catch(e){
    if(leader&&!keep&&e.reason!=='auth-cooldown')finish('recheck',e.reason==='rate-limited'?e.wait:60000);
    throw e;
  }finally{if(leader&&!keep)release(lock,owner);}
}
