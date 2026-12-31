// No repository content is evaluated. The caller supplies account-scoped API reads.
import path from 'node:path';
import {sign,verify,createHash} from 'node:crypto';
import {keys,strictJson,sha,canonical,exists,fullSha} from '../workflow/state.mjs';
import {check,context,safePath,validId} from '../continuity/repository.mjs';
import {targetHead} from '../evidence/attempt.mjs';
import {resolve,observe} from '../methods/compat.mjs';

const positive=n=>Number.isSafeInteger(n)&&n>0;
const branch=x=>typeof x==='string' && x.split('/').every(validId) && !x.includes('..')
  && !x.endsWith('.') && !x.endsWith('.lock');
const doc=p=>safePath(p) && /\.(md|json)$/i.test(p) &&
  !p.split('/').some(part=>/^\.|^(credentials?|secrets?|private|tokens?)$/i.test(part));
const bytes=text=>Buffer.from('pais/entry-approval/1\n'+text);
export const identity=key=>sha(key.export({format:'der',type:'spki'}));

function validate(r){
  keys(r,['sequence','enabled','repo','repoId','login','account','ref','source','directory',
    'product','isolated','entry','marker','paths','governance','base','groups','exclude',
    ...(Object.hasOwn(r,'targetPaths')?['targetPaths']:[])],'approval');
  check(positive(r.sequence)&&positive(r.repoId)&&positive(r.account)&&validId(r.login)
    && typeof r.repo==='string'&&r.repo.split('/').length===2&&r.repo.split('/').every(validId)
    && !r.repo.includes('..')&&branch(r.ref)&&branch(r.source)&&validId(r.product)
    && (r.directory===''||safePath(r.directory))&&typeof r.enabled==='boolean'&&typeof r.isolated==='boolean'
    && (!r.isolated||r.ref===r.source)&& (r.base==='independent'?r.isolated:fullSha(r.base))
    && Array.isArray(r.paths)&&r.paths.length<=12&&r.paths.includes(r.entry)&&r.paths.every(doc)
    && Array.isArray(r.governance)&&r.governance.length>0&&r.governance.every(p=>r.paths.includes(p)&&p.endsWith('.md'))
    && (!r.paths.includes('AGENTS.md')||r.governance.includes('AGENTS.md'))
    && new Set(r.paths).size===r.paths.length && typeof r.marker==='string'&&r.marker.trim().length>5
    && r.marker.length<=500&&!/[\r\n]/.test(r.marker)&&Array.isArray(r.groups)&&Array.isArray(r.exclude),'bad-approval');
  if(Object.hasOwn(r,'targetPaths'))check(r.ref!==r.source && Array.isArray(r.targetPaths)
    && r.targetPaths.length>0 && r.targetPaths.every(doc) && new Set(r.targetPaths).size===r.targetPaths.length
    && r.targetPaths.length+r.paths.length<=12,'bad-target');
  return r;
}
export function approve(route,key){
  check(key.type==='private'&&key.asymmetricKeyType==='ed25519','bad-key');
  const body=JSON.stringify(validate(route));
  return JSON.stringify({body,signature:sign(null,bytes(body),key).toString('base64')});
}
export function approved(text,key){
  const {body,signature}=keys(strictJson(text),['body','signature'],'envelope');
  check(key.type==='public'&&key.asymmetricKeyType==='ed25519'&&typeof body==='string'
    &&body.length<16384&&typeof signature==='string'&&verify(null,bytes(body),key,Buffer.from(signature,'base64')),
    'untrusted-approval');
  return validate(strictJson(body));
}

export function discover(cwd){
  let root=canonical(path.resolve(cwd));
  while(!exists(path.join(root,'.git'))){
    const up=path.dirname(root);
    check(up!==root,'no-workspace'); root=up;
  }
  const c=context(root);
  const url=c.g('config','--local','--get-all','remote.origin.url');
  const match=url.match(/^(?:https:\/\/github\.com\/|git@github\.com:)([\w.-]+\/[\w.-]+?)(?:\.git)?$/);
  check(match && !match[1].includes('..'),'unknown-origin');
  const ref=c.g('symbolic-ref','--quiet','--short','HEAD');
  const oid=c.head();
  check(branch(ref)&&fullSha(oid),'detached');
  const directory=path.relative(root,cwd).split(path.sep).join('/');
  // Do not refresh the index. No hooks or implicit network.
  // Worktree comparison can invoke clean filters. Never launch a configured filter.
  const filters=c.run(['config','--get-regexp','^filter\\..*\\.(clean|process)$'],{optional:true});
  check(filters.status===1,'local-filter');
  const dirty=Boolean(c.g('status','--porcelain=v1','--untracked-files=normal','--ignore-submodules=all'));
  return {root,repo:match[1],ref,oid,directory,dirty};
}

export function matches(r,l){
  return r.repo===l.repo&&r.ref===l.ref&&
    (!r.directory||l.directory===r.directory||l.directory.startsWith(r.directory+'/'));
}
const target=(r,ref)=>({repo:r.repo,repoId:r.repoId,login:r.login,userId:r.account,branch:ref});
export async function filesAt(read,repo,commit,paths){
  check(fullSha(commit)&&typeof repo==='string'&&repo.split('/').length===2&&repo.split('/').every(validId)
    && paths.length<=12 && paths.every(doc),'invalid-source');
  const base='/repos/'+repo+'/git/';
  const tree=await read(base+'trees/'+commit+'?recursive=1');
  check(tree.truncated===false&&Array.isArray(tree.tree),'partial-tree');
  const result={};
  for(const p of paths){
    const found=tree.tree.filter(e=>e.path===p), f=found[0];
    check(found.length===1&&f.type==='blob'&&/^100(644|755)$/.test(f.mode)&&fullSha(f.sha)
      &&Number.isSafeInteger(f.size)&&f.size>=0&&f.size<=524288,'not-regular-document');
    const blob=await read(base+'blobs/'+f.sha);
    check(blob.sha===f.sha&&blob.encoding==='base64','wrong-blob');
    const raw=Buffer.from(blob.content,'base64');
    check(raw.length===f.size&&!raw.includes(0)&&createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')===f.sha,
      'wrong-content');
    result[p]=new TextDecoder('utf8',{fatal:true,ignoreBOM:true}).decode(raw);
  }
  return result;
}

export async function snapshot(r,read,cwd){
  const local=cwd?discover(cwd):null;
  if(local)check(matches(r,local),'wrong-workspace');
  const tip=ref=>targetHead(read,target(r,ref));
  const oid=await tip(r.ref), from=r.source===r.ref?oid:await tip(r.source);
  const docs=await filesAt(read,r.repo,from,r.paths);
  const targetDocs=r.targetPaths?await filesAt(read,r.repo,oid,r.targetPaths):{};
  check(docs[r.entry].split(/\r?\n/).filter(line=>line===r.marker).length===1,'decision-missing');
  check(await tip(r.ref)===oid&&(r.ref===r.source||await tip(r.source)===from),'changed-source');
  if(local){
    const now=discover(cwd);
    check(matches(r,now)&&local.root===now.root&&local.oid===now.oid,'changed-workspace');
    local.dirty ||= now.dirty;
  }
  const {account,repoId,ref,directory,product,isolated,base,groups,exclude}=r;
  const scope={account,repoId,ref,directory,product,isolated};
  const decision=JSON.stringify({schema:1,repoId,ref,directory,product,base,groups,exclude});
  const originals=Object.fromEntries(r.governance.map(p=>[p,docs[p]]));
  const {binding}=resolve(scope,originals,[{...scope,ref:r.source,commit:from,file:r.entry,decision,
    current:true,authorized:r.enabled,mappingVerified:r.source!==ref,independentContract:isolated}]);
  check(binding,'not-compatible');
  const refs=(files,ref,commit)=>Object.entries(files).map(([path,text])=>({ref,commit,path,sha256:sha(text)}));
  const evidence=[...refs(docs,r.source,from),...refs(targetDocs,r.ref,oid)];
  const summary={repo:r.repo,ref,product,oid,source:r.source,from,evidence,
    local:local?{oid:local.oid,dirty:local.dirty,aligned:local.oid===oid}:'unknown'};
  // Preserve only the observed pin line, never a manufactured project document.
  const observation={};
  if(base!=='independent'){
    // A literal ref may rely on a separate repository label. Cache only
    // original lines that can reproduce the same observation in isolation.
    const refs=observe(originals).refs.filter(x=>x.role==='primary'&&x.pin===base);
    check(refs.length,'unobserved-base');
    for(const {name,line} of refs){
      const lines=originals[name].split(/\r?\n/);
      const label=lines.find(x=>x.includes('ch3758134-prog/Project-AI-Sys')&&x.length<=256);
      const pin=lines[line-1];
      const candidates=[pin];
      if(label&&label!==pin)candidates.push(label+'\n'+pin);
      const value=candidates.find(x=>x.length<=1024&&observe({[name]:x}).pin===base);
      if(value){observation[name]=value;break;}
    }
  }
  return {scope,binding,summary,docs,observation,decision};
}
