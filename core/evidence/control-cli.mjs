// Trusted host entry. Never invoked by a project or renderer. A numeric
// repository slot selects an existing owner installation, not a file path.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {request} from 'node:https';
import {registry,controlHome} from '../../desktop/src/shared/managed-targets.ts';
import {qualified} from '../continuity/d4-entry.mjs';
import {githubConnection,protectedCopy} from '../continuity/d4-transport.mjs';
import {context,check,safePath,validId} from '../continuity/repository.mjs';
import {reader} from './attempt.mjs';
import {control} from './release.mjs';
import {collect,derive,verify,workflow,digest} from './collect.mjs';
import {read,exists,canonical,fullSha,sha,strictJson} from '../workflow/state.mjs';

export function githubFacts(recipe,get){
  check(recipe.repo.split('/').length===2&&recipe.repo.split('/').every(validId),'target');
  const root='/repos/'+recipe.repo,cache=new Map();
  const fetchFixed=async path=>{
    if(!cache.has(path))cache.set(path,await get(root+path));
    return cache.get(path);
  };
  async function entry(oid,n){
    check(fullSha(oid)&&safePath(n),'target');
    const t=await fetchFixed('/git/trees/'+oid+'?recursive=1');
    check(t.truncated===false&&Array.isArray(t.tree),'tree');
    return t.tree.find(x=>x.path===n);
  }
  return {
    read:get,
    absent:async(oid,n)=>!(await entry(oid,n)),
    async file(oid,n){
      const item=await entry(oid,n);
      check(item?.mode==='100644'&&item.type==='blob'&&fullSha(item.sha)&&item.size<=1048576,'blob');
      const raw=await fetchFixed('/git/blobs/'+item.sha);
      const b=Buffer.from(raw.content,'base64');
      check(raw.encoding==='base64'&&raw.sha===item.sha&&b.length===item.size&&
        createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')===item.sha,'original');
      return b;
    },
    async snapshot(oid){
      check(fullSha(oid),'oid');
      const s=await fetchFixed('/commits/'+oid);
      check(s.sha===oid&&s.parents.length===1&&s.files.length<300&&!s.files.some(f=>f.previous_filename),'commit');
      return {oid,parent:s.parents[0].sha,tree:s.commit.tree.sha,paths:s.files.map(f=>f.filename)};
    },
    async identity(){
      const user=await get('/user'),info=await get(root),branch=await get(root+'/branches/main');
      check(info.full_name===recipe.repo&&info.private===recipe.private&&info.disabled===false&&
        info.archived===false&&branch.name==='main','target');
      return {userId:user.id,login:user.login,ownerId:info.owner.id,repoId:info.id,repo:info.full_name,branch:branch.name,head:branch.commit.sha};
    }
  };
}

function send(auth,repo,{parent,message,files}){
  const input={branch:{repositoryNameWithOwner:repo,branchName:'main'},expectedHeadOid:parent,
    message:{headline:message},fileChanges:{additions:Object.entries(files).map(([path,b])=>({path,contents:Buffer.from(b).toString('base64')}))}};
  check(auth.startsWith('Basic '),'credential');
  const credential=Buffer.from(auth.slice(6),'base64').toString();
  const [scheme,token,...extra]=credential.split(':');
  check(scheme==='x-access-token'&&token&&!extra.length&&!/\s/.test(token),'credential');
  const body=JSON.stringify({query:'mutation($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){commit{oid}}}',variables:{input}});
  check(Buffer.byteLength(body)<=2097152,'limit');
  return new Promise((resolve,reject)=>{
    const req=request('https://api.github.com/graphql',{method:'POST',agent:false,rejectUnauthorized:true,
      signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json','User-Agent':'PAIS-internal',Authorization:'Bearer '+token}},res=>{
      res.resume();res.on('error',reject);
      res.on('end',()=>resolve()); // The independent readback alone determines success.
    });
    req.on('error',reject);req.end(body);
  });
}

async function launch(){
  const [action,slot,...extra]=process.argv.slice(2);
  check(!extra.length&&/^[1-9][0-9]{0,14}$/.test(slot)&&
    ['prepare','verify','inspect','reconcile','submit','accept','return','deliver'].includes(action),'usage');
  const home=canonical(controlHome()),dir=canonical(path.join(home,'internal',slot));
  const load=name=>{
    const file=canonical(path.join(dir,name)),st=fs.lstatSync(file);
    check(st.isFile()&&st.nlink===1&&st.size<=1048576,'record');return read(file);
  };
  const recipe=load('recipe.json');
  check(recipe.repoId===Number(slot)&&validId(recipe.login)&&recipe.enabled===true,'slot');
  const first=githubFacts(recipe,reader(recipe.login));
  const identity=await first.identity();
  check(['repo','branch','repoId','login','userId','ownerId'].every(k=>recipe[k]===identity[k]),'identity');
  const host={...first,original:id=>{
    check(validId(id),'check');
    const f=canonical(path.join(dir,id+'.proof')),s=fs.lstatSync(f);
    check(s.isFile()&&s.nlink===1&&s.size<=1048576,'proof');
    return fs.readFileSync(f);
  }};
  if(action==='inspect')return control(dir,host).inspect();
  if(action==='reconcile')return control(dir,host).reconcile();
  const candidate=recipe.candidate??identity.head;
  const p=await derive(recipe,candidate,host);
  check(digest(load('recipe.json'))===digest(recipe),'changed');
  if(action==='prepare'){
    const packet=await collect(p,host);
    check(digest(load('recipe.json'))===digest(recipe)&&await first.identity().then(x=>x.head===identity.head),'changed');
    return packet;
  }
  if(action==='verify'){
    const parts=[];let total=0;
    for await(const chunk of process.stdin){total+=chunk.length;check(total<=1048576,'material');parts.push(chunk);}
    const packet=await verify(p,host,strictJson(Buffer.concat(parts).toString('utf8')));
    check(digest(load('recipe.json'))===digest(recipe)&&await first.identity().then(x=>x.head===identity.head),'changed');
    return packet;
  }
  // Dedicated internal authorizations can only narrow a valid D4 registration.
  const r=registry(),matches=r.targets.filter(t=>t.repo===p.repo&&t.ref==='refs/heads/main');
  check(qualified(r.qualification)&&matches.length===1,'not-qualified');
  const target=matches[0],c=context(target.root);
  const lockFile=path.join(home,digest([String(p.repoId),target.ref])+'.json');
  const grant=load('operation.json');
  function validate(){
    check(digest(load('recipe.json'))===digest(recipe)&&digest(load('operation.json'))===digest(grant)&&
      digest(registry())===digest(r)&&grant.recipe===digest(recipe)&&grant.action===action&&grant.candidate===candidate&&
      grant.mode==='internal'&&grant.target==='repository'&&validId(grant.operation)&&Number.isSafeInteger(grant.epoch)&&grant.epoch>0&&grant.enabled===true&&grant.head===identity.head&&target.work===p.work&&
      target.actor==='interactive'&&target.direct===true&&target.effectsApproved===true&&
      target.account.login===p.login&&target.account.id===String(p.userId)&&target.account.repoId===slot&&
      target.account.ownerId===String(p.ownerId)&&target.private===p.private&&
      Date.parse(target.until)>=Date.parse(grant.expires)&&Date.parse(grant.expires)>Date.now()&&
      !exists(path.join(dir,'STOP'))&&!exists(path.join(c.dot,'pais-d4.stop'))&&protectedCopy(c)&&
      read(path.join(c.dot,'pais-d4.json')).session===digest(target)&&(!exists(lockFile)||!read(lockFile).pending),'not-authorized');
    check(c.g('remote')==='origin'&&c.g('remote','get-url','--push','--all','origin')===target.url&&
      c.g('symbolic-ref','HEAD')===target.ref&&c.head()===grant.head&&
      c.g('status','--porcelain','--untracked-files=all')==='','workspace');
  }
  validate();
  check(p.candidate===recipe.candidate&&recipe.management?.jobs?.length&&recipe.management.jobs.every(j=>j.steps?.length),'missing-registration');
  const session=await githubConnection(home,target,Date.parse(grant.expires));
  check(!session.proxy,'unsupported-write-route');
  const lock=lockFile+'.lock';
  const fd=fs.openSync(lock,'wx',0o600);
  try{
    fs.writeFileSync(fd,JSON.stringify({id:grant.operation,pid:process.pid}));
    validate();
    const run=control(dir,{...host,
      permit:()=>{validate();return {...p,action,operation:grant.operation,head:grant.head,mode:'internal',target:'repository',
        epoch:grant.epoch,expires:grant.expires,decision:grant.decision};},
      managementVerified:async oid=>{
        const spec=recipe.management;
        check(spec?.path&&sha(await host.file(oid,spec.path))===spec.definition,'workflow');
        return (await workflow({...p,candidate:oid},spec,host.read)).result==='passed';
      },
      commit:async body=>{
        check(await session.identify(true)===body.parent,'moved');validate();
        return send(session.auth,p.repo,body);
      }});
    return await run.perform(action);
  }finally{fs.closeSync(fd);fs.unlinkSync(lock);}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  launch().then(result=>console.log(JSON.stringify(result))).catch(e=>{
    console.error(JSON.stringify({status:'stopped',reason:e.reason||'verify-installation-or-pending',writeAuthorized:false}));
    process.exitCode=2;
  });
}
