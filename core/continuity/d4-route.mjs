// Network policy lives in the owner's existing target record, never in a clone.
import https from 'node:https';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {check} from './repository.mjs';

export function systemProxy(){
  check(process.platform==='win32'&&process.env.SystemRoot,'proxy-unsupported');
  const key='HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings';
  const r=spawnSync(path.join(process.env.SystemRoot,'System32','reg.exe'),['query',key],
    {encoding:'utf8',windowsHide:true,timeout:3000,maxBuffer:131072});
  check(r.status===0&&!r.error,'proxy-unavailable');
  return parseSettings(r.stdout);
}
export function parseSettings(text){
  const get=name=>text.split(/\r?\n/).find(s=>s.trimStart().startsWith(name+' '))?.trim().split(/\s+/).slice(2).join(' ');
  check(get('ProxyEnable')==='0x1'&&!get('AutoConfigURL')&&(!get('AutoDetect')||get('AutoDetect')==='0x0'),'proxy-unavailable');
  const endpoint=get('ProxyServer');
  check(/^127\.0\.0\.1:[1-9]\d{0,4}$/.test(endpoint)&&Number(endpoint.split(':')[1])<=65535,'proxy-unsupported');
  return 'http://'+endpoint;
}
export function routeGuard(policy,proxy,read=systemProxy){
  if(!proxy)return;
  check(read()===proxy&&policy?.proxy===proxy,'proxy-changed');
}
export function routeError(error){
  // Node https wraps AbortSignal.timeout in AbortError with a DOMException cause
  // whose numeric code is 23. A user abort or numeric code alone is not a timeout.
  const seen=new Set();
  let timeout=false,aborted=false,network=false;
  for(let e=error;e!=null;e=e.cause){
    if(seen.size===8||seen.has(e)||typeof e!=='object')return 'transport-unknown';
    seen.add(e);
    const code=e.code;
    if(/CERT|TLS|SSL|SELF_SIGNED|ISSUER|VERIFY_LEAF|X509/.test(code))return 'tls-invalid';
    if(e.name==='TimeoutError')timeout=true;
    if(e.name==='AbortError'||code==='ABORT_ERR')aborted=true;
    if(['ETIMEDOUT','ECONNREFUSED','EAI_AGAIN','ENOTFOUND','ENETUNREACH','EHOSTUNREACH','UND_ERR_CONNECT_TIMEOUT'].includes(code))network=true;
  }
  return timeout||(!aborted&&network)?'network':'transport-unknown';
}
// Do not inherit a global dispatcher, proxy or relaxed TLS settings. No redirects.
export function httpsRead(url,{method,headers,signal},proxy){
  const [major,minor]=process.versions.node.split('.').map(Number);
  check(!proxy||major>24||major===24&&minor>=5||major===22&&minor>=21,'proxy-unsupported');
  const agent=new https.Agent({keepAlive:false,...proxy?{proxyEnv:{HTTPS_PROXY:proxy}}:{}});
  return new Promise((resolve,reject)=>{
    const req=https.request(url,{agent,method,headers,signal,rejectUnauthorized:true},body=>{
      const status=body.statusCode;
      resolve({ok:status>=200&&status<300,status,body,headers:{get:name=>body.headers[name.toLowerCase()]}});
    });
    req.once('error',reject);
    req.end();
  });
}
export async function probe(proxy,send=httpsRead){
  // A fast connection failure must not mask a certificate or redirect failure on the other host.
  const results=await Promise.allSettled(['https://api.github.com/','https://github.com/login/oauth/access_token'].map(async url=>{
    let r;
    try{r=await send(url,{method:'HEAD',headers:{'User-Agent':'PAIS-D4'},signal:AbortSignal.timeout(3500)},proxy);}
    catch(e){check(false,e.reason??routeError(e));}
    r.body.resume();
    check(r.status>=200&&r.status<300||url.includes('/oauth/')&&[404,405].includes(r.status),'probe-denied');
  }));
  const errors=results.filter(r=>r.status==='rejected').map(r=>r.reason);
  if(errors.length)throw errors.find(e=>e.reason!=='network')??errors[0];
}
export async function chooseRoute(policy,test=probe,read=systemProxy){
  if(policy===undefined||policy?.mode==='direct')return;
  check(['fallback','proxy-only'].includes(policy?.mode)&&typeof policy.proxy==='string'&&policy.proxy,'invalid-network-policy');
  if(policy.mode==='fallback'){
    try{await test();return;}catch(e){if(e.reason!=='network')throw e;}
  }
  routeGuard(policy,policy.proxy,read);
  await test(policy.proxy);
  return policy.proxy;
}
