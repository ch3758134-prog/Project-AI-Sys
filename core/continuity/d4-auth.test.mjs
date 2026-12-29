import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {maintain,environment} from './d4-auth.mjs';
import {probe,chooseRoute,routeError,parseSettings,routeGuard} from './d4-route.mjs';
import {githubApi,githubConnection} from './d4-transport.mjs';
import {manager} from './managed.mjs';
import {fixture,change,git} from './d4-lab.mjs';
import {sha} from '../workflow/state.mjs';
const a={login:'alpha',id:'11'},b={login:'bravo',id:'22'};
const later=()=>Date.now()+10000;
function home(t){
  const d=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'D4 auth ')));
  t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d;
}
const user=async()=>Response.json({login:'alpha',id:11});
const fake=rotate=>({request:async(url,init)=>init.headers.Authorization.endsWith('bravo')?Response.json({login:'bravo',id:22}):user(),provider:(_home,account)=>{
  let value='old-'+account.login;
  return {read:()=>value,rotate:async record=>{
    record(process.pid);await rotate(account);value='fresh-'+account.login;return true;
  }};
}});
test('auth: strip ambient identity, config, debug, proxy, TLS and Git overrides',()=>{
  const env=environment({HOME:'ok',GH_CONFIG_DIR:'x',GH_TOKEN:'x',GITHUB_TOKEN:'x',GH_HOST:'x',GH_DEBUG:'x',
    HTTP_PROXY:'x',HTTPS_PROXY:'x',GIT_TRACE:'x',NODE_TLS_REJECT_UNAUTHORIZED:'0',XDG_CONFIG_HOME:'x'});
  assert.equal(env.HOME,'ok');assert.equal(env.GH_PROMPT_DISABLED,'1');
  assert(!Object.values(env).includes('x'));assert(!Object.hasOwn(env,'NODE_TLS_REJECT_UNAUTHORIZED'));
});
test('auth: rotate selected user, reread secure store, no secrets in control files',async t=>{
  const dir=home(t),seen=[];
  const session=await maintain(dir,a,undefined,later(),fake(account=>seen.push(account.id)));
  assert.deepEqual(seen,['11']);assert.equal(session.token,'fresh-alpha');assert.equal(session.rotated,true);
  for(const file of fs.readdirSync(dir))assert.doesNotMatch(fs.readFileSync(path.join(dir,file),'utf8'),/old-|fresh-|alpha/);
});
test('auth: one exchange per concurrent account with independent second account',async t=>{
  const dir=home(t),seen=[],values=new Map();
  const config={request:async(url,init)=>init.headers.Authorization.endsWith('bravo')?Response.json({login:'bravo',id:22}):user(),provider:(_,account)=>({read:()=>values.get(account.id)??'prior-'+account.login,
    rotate:async()=>{seen.push(account.id);await sleep(70);values.set(account.id,account.login);return true;}})};
  const result=await Promise.all([a,a,b].map(v=>maintain(dir,v,undefined,later(),config)));
  assert.deepEqual(seen.sort(),['11','22']);assert.deepEqual(result.map(v=>v.token),['alpha','alpha','bravo']);
});
test('auth: keyring failure, 401 and throttling stop only the affected account',async t=>{
  const dir=home(t);
  await assert.rejects(maintain(dir,a,undefined,later(),{provider:()=>({read(){throw Error('locked');}})}),/locked/);
  await assert.rejects(maintain(dir,a,undefined,later(),fake(()=>{})),/cooldown/);
  const s=await maintain(dir,b,undefined,later(),fake(()=>{}));
  const net=githubApi({account:b},s.token,async()=>new Response('',{status:401}),s);
  await assert.rejects(net.identify(true),/account-unavailable/);
  await assert.rejects(maintain(dir,b,undefined,later(),fake(()=>{})),/cooldown/);
  let wait=0;
  for(const status of [403,429]){
    const limited=githubApi({},'fake',async()=>new Response('',{status,headers:{'Retry-After':'122'}}),{failed:ms=>wait=ms});
    await assert.rejects(limited.identify(false),/rate-limited/);assert.equal(wait,122000);
  }
});
test('auth: expired request, wrong ref, invalid identity never launch a provider',async t=>{
  const d=home(t);
  await assert.rejects(maintain(d,a,undefined,Date.now()-1),/timeout/);
  await assert.rejects(maintain(d,{...a,login:'--user'},undefined,later()),/invalid-account/);
  await assert.rejects(githubConnection(d,{account:a,repo:'a/b',url:'https://github.com/a/b.git',ref:'refs/heads/dev'},later()),/unsupported/);
  assert.equal(fs.readdirSync(d).length,0);
});
test('auth: timeout does not kill exchange and late completion cannot return a session',async t=>{
  // Start the deadline test only after reaching the exchange, even on slow CI disks.
  t.mock.timers.enable({apis:['Date','setTimeout'],now:Date.now()});
  const dir=home(t),started=Promise.withResolvers(),wait=Promise.withResolvers();
  let done=0;
  const pending=maintain(dir,a,undefined,Date.now()+250,fake(async()=>{
    started.resolve();await wait.promise;done++;
  }));
  await Promise.race([started.promise,pending.then(assert.fail)]);
  const rejected=assert.rejects(pending,/auth-timeout/);
  t.mock.timers.tick(250);
  await rejected;
  assert.equal(done,0);wait.resolve();await new Promise(r=>setImmediate(r));assert.equal(done,1);
  assert.equal(fs.readdirSync(dir).some(name=>name.endsWith('.lock')),false);
  await assert.rejects(maintain(dir,a,undefined,later(),fake(()=>done++)),/cooldown/);
  assert.equal(done,1);
});
test('auth: interrupted owner is recovered through stored identity only, ambiguous launch refused',async t=>{
  const dir=home(t),lock=path.join(dir,'auth-'+sha('github.com/11')+'.lock');
  const mark=phase=>fs.writeFileSync(lock,JSON.stringify({op:'prior',pid:2147483647,phase}));
  mark('launching');await assert.rejects(maintain(dir,a,undefined,later(),fake(assert.fail)),/auth-review/);
  mark('checking');const s=await maintain(dir,a,undefined,later(),fake(assert.fail));
  const call=async user=>githubApi({account:a},s.token,async url=>url.endsWith('/user')?Response.json(user):new Response('',{status:404}),s).identify(false);
  await assert.rejects(call({login:'alpha',id:22}),/wrong-account/);assert(fs.existsSync(lock));
  await assert.rejects(call({login:'alpha',id:11}),/private-or-missing/);assert(!fs.existsSync(lock));
});
test('route: explicit Windows loopback only, one fallback before exchange and no TLS downgrade',async()=>{
  const settings=' ProxyEnable    REG_DWORD    0x1\n ProxyServer    REG_SZ    127.0.0.1:7890';
  const proxy=parseSettings(settings),policy={mode:'fallback',proxy};
  for(const raw of [settings+'\n AutoConfigURL    REG_SZ    PAC',settings.replace('127.0.0.1','example.com'),settings.replace('7890','99999')])
    assert.throws(()=>parseSettings(raw),/proxy/);
  const calls=[],test=async url=>{calls.push(url);if(!url)throw {reason:'network'};};
  assert.equal(await chooseRoute(policy,test,()=>proxy),proxy);assert.deepEqual(calls,[undefined,proxy]);
  assert.equal(await chooseRoute({...policy,mode:'proxy-only'},test,()=>proxy),proxy);assert.equal(calls.length,3);
  await assert.rejects(chooseRoute(policy,async()=>{throw {reason:'tls-invalid'};},assert.fail),{reason:'tls-invalid'});
  await assert.rejects(chooseRoute(policy,async()=>{throw {reason:'network'};},()=>proxy),{reason:'network'});
  assert.throws(()=>routeGuard(policy,proxy,()=>proxy+'1'),/proxy-changed/);
  assert.equal(routeError({code:'CERT_HAS_EXPIRED'}),'tls-invalid');
  assert.equal(routeError({code:'ETIMEDOUT'}),'network');
});
test('auth: API errors never reveal request details or try a second credential',async()=>{
  for(const [code,reason] of [['ERR_TLS_CERT_ALTNAME_INVALID','tls-invalid'],['ETIMEDOUT','network'],['OTHER','transport-unknown']]){
    let count=0;
    const n=githubApi({},'synthetic',async()=>{count++;throw Object.assign(Error('synthetic'),{code});});
    await assert.rejects(n.identify(true),{message:reason});assert.equal(count,1);
  }
  await assert.rejects(githubApi({},'x',async()=>new Response(null,{status:302})).identify(false),/redirect-refused/);
});
function lab(t){const x=fixture();t.after(x.clean);return x;}
test('auth + Git: zero maintenance on local inspection, one per save, no repeat after budget',async t=>{
  const {a:root,tmp,base,p,tip,connect}=lab(t);p.limit=1;let n=0;
  const host=manager(tmp,p,undefined,undefined,async()=>{n++;return connect();});
  await host.enable(root,base);assert.equal(n,1);
  const c=change(root,'src/meter.txt','two\n');host.status(root);assert.equal(n,1);
  assert.equal((await host.save(root,c)).state,'confirmed');assert.equal(tip(),c);assert.equal(n,2);
  await assert.rejects(host.save(root,change(root,'src/meter.txt','three\n')),/budget/);assert.equal(n,2);
});
for(const kind of ['stop','head','permit','remote','draft'])test('auth + Git: '+kind+' changes while waiting, no send',async t=>{
  const {a:root,tmp,base,p,tip,connect,url}=lab(t);
  await manager(tmp,p,connect).enable(root,base);
  const c=change(root,'src/meter.txt','two\n');
  let valid=true;
  const host=manager(tmp,p,undefined,()=>{if(!valid)throw Error('revoked');},async()=>{
    if(kind==='stop')host.stop(root);
    if(kind==='head')change(root,'src/new','new');
    if(kind==='permit')valid=false;
    if(kind==='remote')git(url,'fetch','-q',root,c+':refs/heads/main');
    if(kind==='draft')fs.writeFileSync(path.join(root,'draft'),'local');
    return connect();
  });
  await assert.rejects(host.save(root,c),/stopped|candidate-changed|revoked|remote-moved|selection-changed/);
  assert.equal(tip(),kind==='remote'?c:base);assert.equal(host.status(root).used,0);
});
test('auth + Git: restart with unknown write permits only authenticated reconciliation',async t=>{
  const {a:root,tmp,base,p,tip,connect}=lab(t);
  await manager(tmp,p,connect).enable(root,base);
  const c=change(root,'src/meter.txt','two\n');
  let calls=0,n=0;
  const host=manager(tmp,p,undefined,undefined,async()=>({identify:async()=>{if(++calls===3)throw Error('lost');return tip();}}));
  assert.equal((await host.save(root,c)).state,'pending');
  const next=manager(tmp,p,undefined,undefined,async()=>{n++;return connect();});
  await assert.rejects(next.save(root,c),/pending-write/);assert.equal(n,0);
  assert.equal((await next.reconcile(root)).state,'confirmed');assert.equal(n,1);
  assert.equal(next.status(root).used,1);
});
test('auth + Git: invalid scope and expired intent rejected before exchange',async t=>{
  const {a:root,tmp,base,p,tip,connect}=lab(t);
  await manager(tmp,p,connect).enable(root,base);
  const c=change(root,'forbidden.txt','x');
  const host=manager(tmp,p,undefined,undefined,assert.fail);
  assert.equal((await host.save(root,c)).state,'blocked');
  await assert.rejects(manager(tmp,p,undefined,undefined,assert.fail,Date.now()-61000).save(root,c),/expired/);
  assert.equal(tip(),base);
});
test('route: real Node HTTPS uses the selected CONNECT endpoint without exposing authorization',async t=>{
  const http=await import('node:http'),{httpsRead}=await import('./d4-route.mjs');
  const server=http.createServer();let calls=0;
  server.on('connect',(req,socket)=>{
    assert.equal(req.url,'127.0.0.1:1');assert.equal(req.headers.authorization,undefined);calls++;
    socket.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
  await httpsRead('https://127.0.0.1:1/',{method:'GET',headers:{Authorization:'Bearer fixture'},
    signal:AbortSignal.timeout(3000)},'http://127.0.0.1:'+server.address().port).then(res=>res.body.resume(),()=>{});
  assert.equal(calls,1);
});
test('auth: exact gh argv, no token-bearing IPC, stale store mismatch and a single isolated exchange',async t=>{
  const {default:cp}=await import('node:child_process'),{syncBuiltinESMExports}=await import('node:module');
  const {EventEmitter}=await import('node:events');
  const dir=home(t),gh=path.join(dir,process.platform==='win32'?'gh.exe':'gh');
  fs.writeFileSync(gh,'fixture');
  const current=process.env.PATH,original={spawn:cp.spawn,spawnSync:cp.spawnSync};
  const calls=[];let changed=false,mismatch=false;
  try{
    process.env.PATH=dir+path.delimiter+current;
    cp.spawnSync=(file,args,options)=>{
      assert.equal(file,gh);calls.push(args.slice(6));assert.deepEqual(args.slice(0,6),['auth','token','--hostname','github.com','--user','alpha']);
      assert.equal(options.env.GH_TOKEN,undefined);assert.equal(options.stdio[2],'ignore');
      return {status:0,stdout:mismatch&&!args.includes('--secure-storage')?'wrong':changed?'after':'before'};
    };
    cp.spawn=(file,args,options)=>{
      assert.equal(file,gh);calls.push(args.slice(6));assert.deepEqual(args.slice(0,6),['auth','token','--hostname','github.com','--user','alpha']);
      assert.equal(options.stdio,'ignore');assert.equal(options.detached,true);assert.equal(options.timeout,undefined);
      const child=Object.assign(new EventEmitter(),{pid:process.pid,unref(){}});
      changed=true;queueMicrotask(()=>child.emit('exit',0));return child;
    };
    syncBuiltinESMExports();
    const s=await maintain(dir,a,undefined,later(),{request:user});
    assert.equal(s.token,'after');
    const secure=['--no-refresh','--secure-storage'],stored=['--no-refresh'];
    assert.deepEqual(calls,[secure,stored,secure,stored,['--secure-storage'],secure,stored,secure,stored]);
    mismatch=true;
    await assert.rejects(maintain(dir,a,undefined,later(),{request:user}),/credential-source-changed/);
    assert.equal(calls.length,11);
  }finally{Object.assign(cp,original);process.env.PATH=current;syncBuiltinESMExports();}
});
test('route: a fast network error cannot mask a certificate error on the second host',async()=>{
  let calls=0;
  const policy={mode:'fallback',proxy:'http://127.0.0.1:4567'};
  await assert.rejects(chooseRoute(policy,proxy=>probe(proxy,async(url,init)=>{
    calls++;assert.equal(init.method,'HEAD');assert(!init.headers.Authorization);
    if(url.includes('api.github.com'))throw Object.assign(Error(),{code:'ETIMEDOUT'});
    await sleep(10);throw Object.assign(Error(),{code:'CERT_HAS_EXPIRED'});
  }),assert.fail),/tls-invalid/);
  assert.equal(calls,2);
});

import {rotationSummary} from './d4-rotation.mjs';
import {httpsRead} from './d4-route.mjs';
import net from 'node:net';
test('route: actual hung TLS handshake hits probe timer, then one approved fallback with no credentials',async t=>{
  const sockets=new Set(),server=net.createServer(s=>{sockets.add(s);s.on('error',()=>{});s.resume();});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>{for(const s of sockets)s.destroy();server.close();});
  const address='http://127.0.0.1:7890',attempts=[];
  let failure;
  const testRoute=proxy=>probe(proxy,async(url,init,target)=>{
    assert.equal(init.method,'HEAD');assert.equal(init.headers.Authorization,undefined);
    attempts.push(target);
    if(!target&&url.includes('/oauth/')){
      try{return await httpsRead('https://127.0.0.1:'+server.address().port+'/',init);}
      catch(e){failure=e;throw e;}
    }
    return {status:url.includes('/oauth/')?404:200,body:{resume(){}}};
  });
  assert.equal(await chooseRoute({mode:'fallback',proxy:address},testRoute,()=>address),address);
  assert.equal(routeError(failure),'network');
  assert(sockets.size>0);
  assert.deepEqual(attempts,[undefined,undefined,address,address]);
});
test('route: distinguish nested timeout, caller abort, TLS and malformed causes',async()=>{
  const timeout={name:'AbortError',code:'ABORT_ERR',cause:{name:'TimeoutError',code:23}};
  assert.equal(routeError(timeout),'network');
  const cycle={name:'TimeoutError'};cycle.cause=cycle;
  for(const err of [cycle,{code:23},{name:'AbortError',cause:{code:'ETIMEDOUT'}},{code:'ABORT_ERR'},new Error('timeout')])
    assert.equal(routeError(err),'transport-unknown');
  for(const err of [{code:'ERR_TLS_CERT_ALTNAME_INVALID',cause:timeout},{...timeout,cause:{code:'CERT_HAS_EXPIRED'}}])
    assert.equal(routeError(err),'tls-invalid');
  for(const code of ['transport-unknown','tls-invalid','probe-denied']){
    let n=0;
    await assert.rejects(chooseRoute({mode:'fallback',proxy:'x'},async()=>{n++;throw {reason:code};},assert.fail),{reason:code});
    assert.equal(n,1);
  }
});
function scenario({values=['pre-secret','pre-secret','post-secret','post-secret'],responses=[a,a],success=true}={}){
  const trace=[],replies=responses.slice(),reads=values.slice();
  return {trace,config:{
    provider:()=>({read:()=>{trace.push('read');return reads.shift();},
      rotate:async record=>{trace.push('maintain');record(process.pid);return success;}}),
    request:async(url,opts)=>{
      const next=replies.shift();trace.push('user');
      assert.equal(url,'https://api.github.com/user');assert.equal(opts.redirect,'error');assert.equal(opts.method,'GET');
      assert.equal(opts.headers.Authorization,'Bearer '+(trace.includes('maintain')?values[2]:values[0]));
      if(next instanceof Error)throw next;
      if(typeof next==='number')return new Response(null,{status:next,headers:{'Retry-After':'150'}});
      return Response.json({login:next.login,id:Number(next.id),privateDetail:'never-record-response'});
    }
  }};
}
function proof(dir){return JSON.parse(fs.readFileSync(path.join(dir,fs.readdirSync(dir).find(f=>/^rotation-.*\.json$/.test(f))),'utf8'));}
test('rotation: same bound user both sides, stable reread, no secrets, separate latest and last complete',async t=>{
  const dir=home(t),x=scenario();
  assert.equal(rotationSummary(dir,a),undefined);
  await maintain(dir,a,undefined,later(),x.config);
  assert.deepEqual(x.trace,['read','user','read','maintain','read','user','read']);
  const original=proof(dir).complete;
  assert.equal(original.state,'observed');assert.equal(original.before,'matched');assert.equal(original.after,'matched');
  assert(original.changed&&original.stable);assert.equal(rotationSummary(dir,b),undefined);
  await sleep(5);
  await maintain(dir,a,undefined,later(),scenario({values:['fixed','fixed','fixed']}).config);
  assert.equal(rotationSummary(dir,a).state,'unchanged');assert.deepEqual(proof(dir).complete,original);
  await sleep(5);
  await assert.rejects(maintain(dir,a,undefined,later(),scenario({responses:[a,b]}).config),/wrong-account/);
  assert.equal(rotationSummary(dir,a).state,'incomplete');assert.deepEqual(proof(dir).complete,original);
  for(const file of fs.readdirSync(dir))assert.doesNotMatch(fs.readFileSync(path.join(dir,file),'utf8'),
    /secret|alpha|bravo|fixed|never-record|Authorization|Bearer|https?:/);
});
test('rotation: old 401 may recover but never counts as complete, even for the expected user',async t=>{
  const dir=home(t),x=scenario({responses:[401,a]});
  const session=await maintain(dir,a,undefined,later(),x.config);
  assert.equal(session.rotated,true);assert.equal(proof(dir).complete,null);
  assert.equal(rotationSummary(dir,a).state,'missing-before');
  assert.equal(x.trace.filter(x=>x==='maintain').length,1);
});
test('rotation: identity mismatch, rejection, malformed response, timeout or drift before gh never exchanges',async t=>{
  for(const [opts,reason] of [
    [{responses:[b]},/wrong-account/],[{responses:[{...a,id:'99'}]},/wrong-account/],
    [{responses:[{}]},/invalid-identity/],[{responses:[302]},/redirect-refused/],[{responses:[404]},/api-denied/],
    [{responses:[Object.assign(Error('hidden'),{name:'AbortError',cause:{name:'TimeoutError',code:23}})]},/network/],
    [{values:['old','swapped']},/credential-source-changed/]
  ]){
    const dir=home(t),x=scenario(opts);
    await assert.rejects(maintain(dir,a,undefined,later(),x.config),reason);
    assert(!x.trace.includes('maintain'));assert.equal(rotationSummary(dir,a),undefined);
  }
});
test('rotation: failed exchange, wrong post-user, persistent 401 and external change cannot qualify',async t=>{
  for(const [opts,reason] of [
    [{success:false},/maintenance-unconfirmed/],[{responses:[a,b]},/wrong-account/],
    [{responses:[a,401]},/account-unavailable/],[{responses:[401],values:['old','old','old']},/account-unavailable/],
    [{values:['pre','pre','post','drift']},/credential-source-changed/]
  ]){
    const dir=home(t),x=scenario(opts);
    await assert.rejects(maintain(dir,a,undefined,later(),x.config),reason);
    assert.equal(proof(dir).complete,null);assert.equal(rotationSummary(dir,a).state,'incomplete');
    assert.equal(x.trace.filter(k=>k==='maintain').length,1);
  }
});
test('rotation: server cooldown survives restart and is not shared across identities',async t=>{
  const dir=home(t),x=scenario({responses:[429]});
  await assert.rejects(maintain(dir,a,undefined,later(),x.config),/rate-limited/);
  const name=fs.readdirSync(dir).find(f=>/^auth-.*\.json$/.test(f)),state=JSON.parse(fs.readFileSync(path.join(dir,name)));
  assert(state.retryAt-state.at>=149999);
  await assert.rejects(maintain(dir,a,undefined,later(),x.config),/cooldown/);
  await maintain(dir,b,undefined,later(),scenario({responses:[b,b]}).config);
  assert.equal(rotationSummary(dir,b).state,'observed');assert.equal(rotationSummary(dir,a),undefined);
});
test('rotation: damaged local observation cannot be promoted or replaced by a new exchange',async t=>{
  const dir=home(t);
  await maintain(dir,a,undefined,later(),scenario().config);
  const file=path.join(dir,fs.readdirSync(dir).find(f=>/^rotation-.*\.json$/.test(f)));
  const bad=proof(dir);bad.complete.before='unauthorized';fs.writeFileSync(file,JSON.stringify(bad));
  assert.deepEqual(rotationSummary(dir,a),{state:'unreadable'});
  await sleep(5);const x=scenario();
  await assert.rejects(maintain(dir,a,undefined,later(),x.config),/rotation-invalid/);
  assert(!x.trace.includes('maintain'));assert.deepEqual(proof(dir),bad);
});
