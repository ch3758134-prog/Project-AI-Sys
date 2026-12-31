// Scope is supplied privately on first enrollment. Never search unrelated repositories.
import {filesAt,snapshot,approve,approved} from '../core/entry/source.mjs';
import {observe} from '../core/methods/compat.mjs';
import {check,validId} from '../core/continuity/repository.mjs';
import {sha,fullSha} from '../core/workflow/state.mjs';
import {targetHead} from '../core/evidence/attempt.mjs';

const groups={D:['general','desktop'],E:['general','embedded','maintenance'],M:['general','maintenance']};
export function cached(read){
  const cache=new Map();
  return (p,...args)=>{
    if(args.length)return read(p,...args);
    if(!p.includes('/git/trees/')&&!p.includes('/git/blobs/'))return read(p);
    if(!cache.has(p))cache.set(p,read(p));
    return cache.get(p);
  };
}
// Three hex digits locate one document in this exact tree. Only the full
// externally supplied digest of ALL reconstructed routes can authorize them.
async function paths(read,repo,commit,codes){
  check(fullSha(commit)&&/^(?:[a-f0-9]{3}){1,12}$/.test(codes),'selectors');
  const t=await read('/repos/'+repo+'/git/trees/'+commit+'?recursive=1');
  check(t.truncated===false,'partial-tree');
  const list=t.tree.filter(x=>x.type==='blob'&&/\.(md|json)$/i.test(x.path));
  return codes.match(/.../g).map(c=>{
    const a=list.filter(x=>sha(x.path).startsWith(c));
    check(a.length===1,'document-changed-or-ambiguous');
    return a[0].path;
  });
}
export async function recoverRoutes(read,login,account,recipe,expected){
  check(validId(login)&&Number.isSafeInteger(account)&&account>0&&typeof recipe==='string'
    &&recipe.length<=8192&&/^[0-9a-f]{64}$/.test(expected),'scope-input');
  const me=await read('/user');
  check(me.login===login&&me.id===account,'account');
  const rows=[];
  for(const item of recipe.split(';')){
    const [where,...specs]=item.split(',');
    const [name,source='main',rest]=where.split('@');
    check(!rest&&validId(name)&&validId(source)&&specs.length,'source');
    const repo=login+'/'+name,info=await read('/repos/'+repo),repoId=info.id;
    const head=branch=>targetHead(read,{repo,repoId,branch,userId:account,login});
    const from=await head(source);
    for(const spec of specs){
      const [kind,codes,ref=source,target,extra]=spec.split(':');
      const product=kind.slice(1),g=groups[kind[0]];
      check(g&&validId(product)&&validId(ref)&&!extra&&rows.length<64,'product');
      const names=await paths(read,repo,from,codes);
      const docs=await filesAt(read,repo,from,names);
      const hits=names.flatMap(p=>docs[p].split(/\r?\n/).filter(x=>/^(?:补充方法 v1 |Supplemental methods v1 )/.test(x)).map(x=>[p,x]));
      check(hits.length===1,'declaration');
      const [[entry,marker]]=hits;
      const governance=[...new Set(['AGENTS.md',entry])];
      check(governance.every(x=>names.includes(x)),'governance');
      const o=observe(Object.fromEntries(governance.map(x=>[x,docs[x]])));
      check(['unknown','pinned'].includes(o.kind),'ambiguous-version');
      const isolated=o.kind==='unknown',base=isolated?'independent':o.pin;
      const row={sequence:1,enabled:true,repo,repoId,account,login,ref,source,directory:'',product,
        isolated,base,entry,marker,paths:names,governance,groups:g,exclude:[]};
      if(ref!==source)row.targetPaths=await paths(read,repo,await head(ref),target);
      rows.push(row);
    }
    check(await head(source)===from,'moved');
  }
  check(sha(JSON.stringify(rows))===expected,'unapproved-scope');
  return rows;
}
export async function approveRoutes(read,rows,privateKey,publicKey){
  const result=[];
  for(const r of rows){
    const a=approve(r,privateKey);
    await snapshot(approved(a,publicKey),read);
    result.push(a);
  }
  return result;
}
