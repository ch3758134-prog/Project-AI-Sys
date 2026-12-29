// Credentials are scoped to a single operation. Never pass the credential to UI or argv.
import fs from 'node:fs';
import path from 'node:path';
import {maintain} from './d4-auth.mjs';
import {httpsRead,routeGuard,routeError} from './d4-route.mjs';
import {fullSha,strictJson} from '../workflow/state.mjs';
import {check,verifyIdentity,validId} from './repository.mjs';

const origin='https://github.com/';
export async function githubConnection(home,p,until){
  check(p.account&&validId(p.account.login)&&p.repo.split('/').length===2&&p.repo.split('/').every(validId)&&
    p.url===origin+p.repo+'.git'&&p.ref==='refs/heads/main','unsupported-target');
  const session=await maintain(home,p.account,p.network,until);
  const request=(url,init)=>{
    routeGuard(p.network,session.proxy);
    return httpsRead(url,init,session.proxy);
  };
  const net=githubApi(p,session.token,request,session);
  return {...net,proxy:session.proxy};
}
export function githubApi(p,token,request=fetch,session={}){
  const get=async route=>{
    let res;
    try{
      res=await request('https://api.github.com'+route,{method:'GET',redirect:'error',
        headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','User-Agent':'PAIS-D4'},
        signal:AbortSignal.timeout(10000)});
    }catch(e){check(false,e.reason??routeError(e));}
    if(!res.ok||!res.body){
      res.body?.destroy?.();
      const header=k=>res.headers?.get(k);
      if(res.status===429||res.status===403&&(header('retry-after')||header('x-ratelimit-remaining')==='0')){
        const seconds=Number(header('retry-after'))||0,reset=Number(header('x-ratelimit-reset'))||0;
        session.failed?.(Math.max(60000,seconds*1000,reset*1000-Date.now()));
        check(false,'rate-limited');
      }
      if(res.status===401)session.failed?.();
      check(false,res.status===404?'private-or-missing':res.status===401?'account-unavailable':
        res.status>=300&&res.status<400?'redirect-refused':'api-denied');
    }
    const chunks=[];let size=0;
    for await(const part of res.body){size+=part.length;check(size<=2097152,'response-limit');chunks.push(part);}
    return strictJson(Buffer.concat(chunks).toString('utf8'));
  };
  const base='/repos/'+p.repo;
  return {
    auth:'Basic '+Buffer.from('x-access-token:'+token).toString('base64'),
    async contains(candidate,head){
      check(fullSha(candidate)&&fullSha(head),'bad-oid');
      const d=await get(base+'/compare/'+candidate+'...'+head+'?per_page=1');
      check(d.base_commit?.sha===candidate&&(await get(base+'/branches/main')).commit?.sha===head,'remote-moved');
      if(d.status==='ahead'&&d.merge_base_commit?.sha===candidate)return 'included';
      return ['diverged','behind'].includes(d.status)?'conflict':'unknown';
    },
    async identify(write){
      const user=await get('/user');
      check(user.login===p.account.login&&String(user.id)===p.account.id,'wrong-account');
      session.verified?.();session.verified=undefined;
      const repo=await get(base);
      verifyIdentity(p,user,repo,write);
      check(repo.private===p.private&&!repo.disabled,'wrong-visibility');
      const branch=await get(base+'/branches/main');
      check(branch.name==='main'&&fullSha(branch.commit?.sha),'missing-ref');
      if(write)check(branch.protected===false&&p.direct===true&&p.effectsApproved===true,'policy-unknown');
      return branch.commit.sha;
    }
  };
}

// A normal push is never a managed write. This guard works with the desktop shut down.
export const guard='#!/bin/sh\n# Project-AI-Sys managed copy v4\necho "Protected copy: use Save committed progress / 保存已提交进度" >&2\nexit 1\n';
export function protectedCopy(c){
  c.checkHooks();
  const s=fs.lstatSync(c.hook,{throwIfNoEntry:false});
  return !!s&&s.isFile()&&s.nlink===1&&(process.platform==='win32'||!!(s.mode&0o111))&&
    s.size===Buffer.byteLength(guard)&&fs.readFileSync(c.hook,'utf8')===guard;
}

function options(p,net){
  routeGuard(p.network,net.proxy);
  return {env:net.auth?{...(net.proxy?{HTTPS_PROXY:net.proxy}:{}),GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'http.'+p.url+'.extraheader',
    GIT_CONFIG_VALUE_0:'Authorization: '+net.auth}:{}};
}
const protocol=p=>p.url.startsWith('http://127.0.0.1:')?['-c','protocol.http.allow=always']:[];
export function remoteHead(c,p,net){
  const result=c.run([...protocol(p),'ls-remote','--refs',p.url,p.ref],options(p,net)).trim().split('\t');
  check(result.length===2&&fullSha(result[0])&&result[1]===p.ref,'missing-ref');
  return result[0];
}
export function fetchIntoNewCopy(c,p,net,expected){
  c.run([...protocol(p),'fetch','--no-tags','--no-write-fetch-head','--no-auto-maintenance',p.url,
    p.ref+':refs/remotes/origin/main'],options(p,net));
  check(c.g('rev-parse','refs/remotes/origin/main')===expected,'remote-moved');
}

export function sendOnce(c,p,net,item){
  check(fullSha(item.old)&&fullSha(item.candidate)&&item.old!==item.candidate&&
    c.ancestor(item.old,item.candidate)&&p.ref==='refs/heads/main','not-fast-forward');
  const dir=fs.mkdtempSync(path.join(c.dot,'pais-send-'));
  try{
    // No external shell input. Git supplies the advertised remote OID on stdin.
    const script=[
      '#!/bin/sh','set -eu','unset GIT_CONFIG_VALUE_0 GIT_CONFIG_KEY_0 GIT_CONFIG_COUNT',
      'read -r src new ref old extra || exit 1','test -z "$extra"',
      'test "$ref" = refs/heads/main','test "$old" = '+item.old,
      'test "$new" = '+item.candidate,'if read -r extra; then exit 1; fi',
      'test "$(git rev-parse HEAD)" = '+item.candidate,
      'test "$(git symbolic-ref HEAD)" = refs/heads/main',
      'test ! -e .git/pais-d4.stop','test "$(date +%s)" -lt '+Math.floor(item.expires/1000),
      'echo checked > "$(dirname "$0")/checked"',''
    ].join('\n');
    const hook=path.join(dir,'pre-push');
    fs.writeFileSync(hook,script,{flag:'wx',mode:0o700});
    fs.chmodSync(hook,0o700);
    const setting='core.hooksPath='+dir.replaceAll('\\','/');
    check(c.g('-c',setting,'config','--get','core.hooksPath')===setting.slice(15)&&
      fs.readFileSync(hook,'utf8')===script,'guard-unavailable');
    // An explicit URL equivalent to origin still advances origin/main on some Git versions.
    // An ephemeral, fetch-less remote confines the update to the server-side branch.
    const result=c.run([...protocol(p),'-c',setting,'-c','remote.pais-once.url='+p.url,'push','--verify','--porcelain','--no-follow-tags',
      '--recurse-submodules=no','pais-once',item.candidate+':'+p.ref],{...options(p,net),optional:true});
    check(result.status===0&&fs.existsSync(path.join(dir,'checked')),'send-unconfirmed');
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
