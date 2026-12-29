// Local observations are not a write permit, an acceptance or proof of what initiated a change.
import path from 'node:path';
import fs from 'node:fs';
import {atomic,canonical,exists,read,sha,strictJson} from '../workflow/state.mjs';
import {check} from './repository.mjs';
import {routeGuard,routeError,httpsRead} from './d4-route.mjs';

export async function observeIdentity(account,token,policy,proxy,deadline,request=httpsRead){
  routeGuard(policy,proxy);
  const left=deadline-Date.now();
  check(left>0,'auth-timeout');
  let res;
  try{
    res=await request('https://api.github.com/user',{method:'GET',redirect:'error',
      headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','User-Agent':'PAIS-D4'},
      signal:AbortSignal.timeout(Math.min(7000,left))},proxy);
  }catch(e){check(false,e.reason==='proxy-unsupported'?e.reason:routeError(e));}
  if(res.status!==200){
    res.body?.destroy?.();
    if(res.status===401)return 'unauthorized';
    const header=k=>res.headers?.get(k);
    if(res.status===429||res.status===403&&(header('retry-after')||header('x-ratelimit-remaining')==='0')){
      const seconds=Number(header('retry-after'))||0,reset=Number(header('x-ratelimit-reset'))||0;
      const wait=Math.max(60000,seconds*1000,reset*1000-Date.now());
      throw Object.assign(Error('rate-limited'),{reason:'rate-limited',wait:Number.isFinite(wait)?wait:60000});
    }
    check(false,res.status>=300&&res.status<400?'redirect-refused':'api-denied');
  }
  const chunks=[];let size=0;
  try{
    for await(const part of res.body){
      size+=part.length;
      check(size<=262144,'response-limit');
      chunks.push(part);
    }
  }catch(e){check(false,e.reason==='response-limit'?'response-limit':routeError(e));}
  let user;
  try{user=strictJson(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));}
  catch{check(false,'invalid-identity');}
  check(typeof user?.login==='string'&&Number.isSafeInteger(user.id)&&user.id>0,'invalid-identity');
  check(user.login===account.login&&String(user.id)===account.id,'wrong-account');
  return 'matched';
}

const schema='pais/rotation/1';
const fileFor=(home,a)=>path.join(canonical(home),'rotation-'+sha(JSON.stringify(['github.com',a.id,a.login]))+'.json');
function validate(row){
  check(row&&Object.keys(row).sort().join(',')==='after,before,changed,end,op,route,stable,start,state'&&
    /^[a-f0-9-]{36}$/.test(row.op)&&['direct','system'].includes(row.route)&&
    Number.isSafeInteger(row.start)&&row.start>0&&['matched','unauthorized'].includes(row.before),'rotation-invalid');
  if(row.state==='incomplete'){
    check(row.after===null&&row.changed===null&&row.end===null&&row.stable===false,'rotation-invalid');
    return;
  }
  check(row.stable===true&&Number.isSafeInteger(row.end)&&row.end>=row.start&&row.end-row.start<=30000,'rotation-invalid');
  if(row.state==='unchanged'){
    check(row.before==='matched'&&row.changed===false&&row.after===null,'rotation-invalid');
    return;
  }
  check(row.changed===true&&row.after==='matched'&&
    row.state===(row.before==='matched'?'observed':'missing-before'),'rotation-invalid');
}
function load(file){
  if(!exists(file))return {schema,last:null,complete:null};
  const st=fs.lstatSync(file);
  check(st.isFile()&&st.nlink===1&&st.size<16384,'rotation-invalid');
  const data=read(file);
  check(data?.schema===schema&&Object.keys(data).sort().join(',')==='complete,last,schema','rotation-invalid');
  validate(data.last);
  if(data.complete!==null){validate(data.complete);check(data.complete.state==='observed','rotation-invalid');}
  check(data.last.state!=='observed'||JSON.stringify(data.complete)===JSON.stringify(data.last),'rotation-invalid');
  return data;
}
export function rotationSummary(home,account){
  try{
    const data=load(fileFor(home,account));
    if(!data.last)return;
    return {state:data.last.state,at:data.last.end??data.last.start,completeAt:data.complete?.end};
  }catch{return {state:'unreadable'};}
}
// Calls are serialized by the existing account lock. Persist an unfinished attempt before gh.
export function beginObservation(home,account,op,proxy,before){
  const file=fileFor(home,account),previous=load(file);
  const pending={op,route:proxy?'system':'direct',start:Date.now(),end:null,before,after:null,
    changed:null,stable:false,state:'incomplete'};
  validate(pending);
  atomic(file,{schema,last:pending,complete:previous.complete});
  return (changed,after)=>{
    const state=!changed?'unchanged':before==='matched'?'observed':'missing-before';
    const last={...pending,end:Date.now(),after,changed,stable:true,state};
    validate(last);
    check(load(file).last.op===op,'rotation-invalid');
    atomic(file,{schema,last,complete:state==='observed'?last:previous.complete});
  };
}
