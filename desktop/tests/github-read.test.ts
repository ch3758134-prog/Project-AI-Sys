import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Projects,remoteSnapshot,document} from '../src/main/projects.ts';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {DocumentCache} from '../src/main/document-cache.ts';
import type {Project} from '../src/shared/types.ts';
import {GitHubRead,verifiedContentsJson} from '../src/main/github-read.ts';
const ok=()=>new Response('{"ok":true}');
const contents=(bytes:Buffer)=>({type:'file',encoding:'base64',sha:createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),size:bytes.length,content:bytes.toString('base64')});
test('public repositories read without invoking local credential provider',async()=>{
    let credentials=0;
    const read=new GitHubRead('owner/repo',async(input,init)=>{
        assert.equal(String(input),'https://api.github.com/repos/owner/repo/commits/main');
        assert.equal(init?.method,'GET');assert.equal(init?.redirect,'error');
        assert.equal(new Headers(init?.headers).get('Authorization'),null);return ok();
    },async()=>{credentials++;return 'test-token';});
    assert.deepEqual(await read.json('/commits/main'),{ok:true});assert.equal(credentials,0);
});
test('private repository authentication is reused within one read session',async()=>{
    let credentials=0;const calls:(string|null)[]=[];
    const read=new GitHubRead('owner/repo',async(input,init)=>{
        assert.ok(String(input).startsWith('https://api.github.com/repos/owner/repo/'));
        const auth=new Headers(init?.headers).get('Authorization');calls.push(auth);
        return auth?ok():new Response('missing',{status:404});
    },async()=>{credentials++;return 'test-token';});
    await read.json('/commits/main');await read.json('/issues?state=all');await read.json('/git/trees/abc?recursive=1');
    assert.deepEqual(calls,[null,'Bearer test-token','Bearer test-token','Bearer test-token']);assert.equal(credentials,1);
});
test('authentication failure does not fabricate successful data',async()=>{
    const unauthorized=new GitHubRead('owner/repo',async()=>new Response('unauthorized',{status:401}));
    await assert.rejects(unauthorized.json('/commits/main'),/GitHub HTTP 401：GitHub 身份验证失败或凭据已过期/);
    const read=new GitHubRead('owner/repo',async()=>new Response('denied',{status:403}),async()=> 'test-token');
    await assert.rejects(read.json('/commits/main'),/GitHub HTTP 403：当前身份无权访问，或 GitHub API 限额已用尽/);
    const missing=new GitHubRead('owner/repo',async()=>new Response('missing',{status:404}));
    await assert.rejects(missing.json('/contents/docs/INDEX.md?ref=main'),/GitHub HTTP 404：仓库、分支或文件不存在，或当前身份无权访问仓库。当前未取得本机 GitHub CLI 凭据，私有仓库可能因此返回 404。请检查 GitHub CLI 是否已安装并登录，再运行 gh auth status/);
    let rateCalls=0;
    const limited=new GitHubRead('owner/repo',async()=>{rateCalls++;return new Response('limited',{status:429});},async()=> 'test-token');
    await assert.rejects(limited.json('/commits/main'),/GitHub HTTP 429：GitHub API 请求触发频率限制/);
    assert.equal(rateCalls,1);
    const unavailable=new GitHubRead('owner/repo',async()=>new Response('unavailable',{status:503}));
    await assert.rejects(unavailable.json('/commits/main'),/GitHub HTTP 503：GitHub 服务暂时不可用/);
});
test('private repository 404 distinguishes unavailable local GitHub CLI credentials from a rejected available credential',async()=>{
    let missingCredentialLookups=0;
    const missingCredential=new GitHubRead('owner/private',async()=>new Response('missing',{status:404}),async()=>{missingCredentialLookups++;return undefined;});
    await assert.rejects(missingCredential.json('/commits/management'),/当前未取得本机 GitHub CLI 凭据，私有仓库可能因此返回 404/);
    assert.equal(missingCredentialLookups,1);
    const authorization:(string|null)[]=[];
    const availableCredential=new GitHubRead('owner/private',async(_input,init)=>{authorization.push(new Headers(init?.headers).get('Authorization'));return new Response('missing',{status:404});},async()=> 'test-token');
    await assert.rejects(availableCredential.json('/commits/management'),error=>error instanceof Error&&error.message==='GitHub HTTP 404：仓库、分支或文件不存在，或当前身份无权访问仓库');
    assert.deepEqual(authorization,[null,'Bearer test-token']);
});
test('exhausted GitHub API quota reports the reset time and a local recovery path',async()=>{
    let credentialLookups=0;
    const read=new GitHubRead('owner/repo',async()=>new Response('rate limit',{status:403,headers:{'x-ratelimit-remaining':'0','x-ratelimit-reset':'1893456000'}}),async()=>{credentialLookups++;return undefined;});
    await assert.rejects(read.json('/commits/main'),/GitHub HTTP 403：GitHub API 请求额度已用尽，预计于 2030-01-01T00:00:00\.000Z UTC 重置。请等待重置，或通过 GitHub CLI 登录后重试/);
    assert.equal(credentialLookups,1);
});
test('repository path escape is rejected before network or credential access',async()=>{
    let calls=0;const read=new GitHubRead('owner/repo',async()=>{calls++;return ok();});
    for(const x of ['/../../other/repo','/%2e%2e/other','/\\evil','https://evil.test','/x#fragment'])await assert.rejects(read.json(x));
    assert.equal(calls,0);assert.throws(()=>new GitHubRead('../repo'));
});
test('rate limiting may use the configured account, not an unrelated host',async()=>{
    let calls=0;
    const read=new GitHubRead('owner/repo',async(input,init)=>{calls++;assert.equal(new URL(String(input)).hostname,'api.github.com');assert.equal(init?.redirect,'error');return calls===1?new Response('',{status:429,headers:{'x-ratelimit-remaining':'0'}}):ok();},async()=> 'test-token');
    assert.deepEqual(await read.json('/issues'),{ok:true});assert.equal(calls,2);
});

test('explicit rate limits stop subsequent source requests in the same read session',async()=>{
    for(const [status,headers] of [[403,{'retry-after':'120'}],[429,{'retry-after':'120'}],[429,{}]] as [number,Record<string,string>][]) {
        let calls=0,credentials=0;
        const read=new GitHubRead('owner/repo',async()=>{calls++;return new Response('limit',{status,headers});},async()=>{credentials++;return 'test-token';});
        for(const endpoint of ['/commits/main','/issues','/contents/AGENTS.md']) {
            await assert.rejects(read.json(endpoint),/请求触发频率限制.*停止后续请求/);
        }
        assert.equal(calls,1);assert.equal(credentials,0);
    }
});
test('primary quota on an authenticated request stops the session without suggesting a second login',async()=>{
    let calls=0;
    const read=new GitHubRead('owner/repo',async()=>++calls===1?new Response('',{status:404}):new Response('',{status:429,headers:{'x-ratelimit-remaining':'0','x-ratelimit-reset':'1893456000'}}),async()=> 'test-token');
    for(const endpoint of ['/commits/main','/issues'])await assert.rejects(read.json(endpoint),e=>{
        assert.ok(e instanceof Error);assert.match(e.message,/请求额度已用尽.*2030-01-01.*停止后续请求/);assert.doesNotMatch(e.message,/CLI 登录/);return true;
    });
    assert.equal(calls,2);
});
test('snapshot stops later document batches after a confirmed rate limit without inventing an absent source',async()=>{
    const a='a'.repeat(40),b='b'.repeat(40),p:Project={id:'p',name:'研究',repo:'owner/repo',managementRef:'main',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
    const seen:string[]=[];let credentials=0;
    const read=new GitHubRead(p.repo,async input=>{
        const route=new URL(String(input)).pathname.split('/repos/owner/repo')[1];seen.push(route);
        if(route==='/commits/main')return Response.json({sha:a});
        if(route==='/git/commits/'+a)return Response.json({tree:{sha:b}});
        if(route==='/git/trees/'+b)return Response.json({tree:[],truncated:false});
        if(route==='/contents/docs/INDEX.md')return Response.json(contents(Buffer.from('[原件](RESEARCH.md)')));
        if(route==='/issues')return new Response('',{status:403,headers:{'retry-after':'120'}});
        return new Response('',{status:404});
    },async()=>{credentials++;return undefined;});
    const s=await remoteSnapshot(p,read);
    assert.equal(s.managementSha,a);assert.equal(s.issueCoverage,'partial');assert.equal(s.index,'[原件](RESEARCH.md)');
    assert.ok(s.errors.some(x=>x.includes('Retry-After 为 120 秒')));
    assert.ok(s.errors.some(x=>x.startsWith('docs/RESEARCH.md')&&x.includes('停止后续请求')));
    assert.ok(!seen.includes('/contents/docs/RESEARCH.md'));
    // Concurrent initial reads may already have requested credentials for 404.
    assert.ok(credentials<=1);
});

test('project snapshot compares exact registered branch heads with the exact management head',async()=>{
 const management='a'.repeat(40),branch='b'.repeat(40),ancestor='c'.repeat(40),p:Project={id:'p',name:'项目',repo:'owner/repo',managementRef:'management',index:'',engines:[],remoteEngines:[],receipts:[],repositories:[{repo:'owner/repo',name:'集成主线',branch:'integration'}]};
 const comparison={status:'diverged',base_commit:{sha:management},head_commit:{sha:branch},merge_base_commit:{sha:ancestor},ahead_by:3,behind_by:2,total_commits:5,files:[]};
 let branchHead=branch,payload:unknown=comparison;const seen:string[]=[];
 const read=new GitHubRead(p.repo,async input=>{
  const route=new URL(String(input)).pathname.split('/repos/owner/repo')[1];seen.push(route);
  if(route==='/commits/management')return Response.json({sha:management});
  if(route==='/commits/integration')return Response.json({sha:branchHead});
  if(route==='/compare/'+management+'...'+branch)return Response.json(payload);
  if(route==='/git/commits/'+management)return Response.json({tree:{sha:ancestor}});
  if(route==='/git/trees/'+ancestor)return Response.json({tree:[],truncated:false});
  if(route==='/issues')return Response.json([]);
  return new Response('',{status:404});
 });
 const observed=await remoteSnapshot(p,read);
 assert.deepEqual(observed.repositories?.[0],{...p.repositories![0],sha:branch,comparison:{managementSha:management,branchSha:branch,mergeBaseSha:ancestor,status:'diverged',branchAhead:3,managementAhead:2}});
 assert.ok(seen.includes('/compare/'+management+'...'+branch));
 payload={...comparison,base_commit:{sha:ancestor}};
 const rejected=await remoteSnapshot(p,read);
 assert.equal(rejected.repositories?.[0].sha,branch);assert.equal(rejected.repositories?.[0].comparison,undefined);assert.match(rejected.repositories?.[0].comparisonError||'',/完整且固定的分支比较依据/);assert.ok(rejected.errors.some(e=>e.includes('固定提交关系未核对')));
 branchHead=management;const identical=await remoteSnapshot(p,read);
 assert.deepEqual(identical.repositories?.[0].comparison,{managementSha:management,branchSha:management,mergeBaseSha:management,status:'identical',branchAhead:0,managementAhead:0});
 assert.equal(seen.filter(x=>x==='/compare/'+management+'...'+management).length,0);
});

 test('fixed remote observation separately reports absent, failed and readable project sources',async()=>{
 const a='a'.repeat(40),b='b'.repeat(40),p:Project={id:'p',name:'项目',repo:'owner/repo',managementRef:'main',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
 const json=(v:unknown)=>new Response(JSON.stringify(v));const file=(text:string)=>json(contents(Buffer.from(text)));
 const read=new GitHubRead(p.repo,async input=>{const u=new URL(String(input)),route=u.pathname.split('/repos/owner/repo')[1];if(route==='/commits/main')return json({sha:a});if(route==='/git/commits/'+a)return json({tree:{sha:b}});if(route==='/git/trees/'+b)return json({tree:[],truncated:false});if(route==='/issues')return json([]);if(route==='/contents/docs/INDEX.md')return file('# 实际索引');if(route.endsWith('PROJECT_VIEW.json'))return file('{invalid');return new Response('missing',{status:404});});
 const s=await remoteSnapshot(p,read);assert.equal(s.viewObservation,'failed');assert.equal(s.structureObservation,'absent');assert.equal(s.index,'# 实际索引');assert.equal(s.issueCoverage,'complete');assert.ok(s.errors.some(e=>e.startsWith('项目认识')));
 });

test('ordinary repository discovers real entry originals and uses a single pinned commit for independent reads',async()=>{
 const a='a'.repeat(40),b='b'.repeat(40),p:Project={id:'p',name:'开放研究',repo:'owner/repo',managementRef:'main',index:'',engines:[],remoteEngines:[],receipts:[]};
 const json=(v:unknown)=>new Response(JSON.stringify(v));const file=(text:string)=>json(contents(Buffer.from(text)));
 const seen:string[]=[];let pending=0,maxPending=0;
 const read=new GitHubRead(p.repo,async input=>{const u=new URL(String(input)),route=u.pathname.split('/repos/owner/repo')[1];seen.push(route);
  if(route==='/commits/main')return json({sha:a});
  if(route==='/git/commits/'+a)return json({tree:{sha:b}});
  if(route==='/git/trees/'+b)return json({tree:[{type:'blob',path:'AGENTS.md',size:10},{type:'blob',path:'README.md',size:10}],truncated:false});
  if(route==='/issues')return json([]);
  if(route.startsWith('/contents/')){assert.equal(u.searchParams.get('ref'),a);pending++;maxPending=Math.max(maxPending,pending);await new Promise(resolve=>setTimeout(resolve,5));pending--;}
  if(route==='/contents/AGENTS.md')return file('真实项目工作规则');
  if(route==='/contents/README.md')return file('真实项目成果入口');
  return new Response('missing',{status:404});
 });
 const s=await remoteSnapshot(p,read);assert.deepEqual(s.entryFiles,['AGENTS.md','README.md']);assert.deepEqual(s.documents?.map(d=>d.text),['真实项目工作规则','真实项目成果入口']);
 assert.equal(s.managementSha,a);assert.equal(s.viewObservation,'absent');assert.equal(s.structureObservation,'absent');assert.equal(s.documentsLimited,false);assert.ok(maxPending>=2);assert.equal(seen.filter(x=>x==='/commits/main').length,1);
});

test('old project registration discovers actual formal entry in another directory without silently changing authority',async()=>{
 const a='a'.repeat(40),b='b'.repeat(40),p:Project={id:'p',name:'旧项目',repo:'owner/repo',managementRef:'main',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
 const json=(v:unknown)=>new Response(JSON.stringify(v));
 const read=new GitHubRead(p.repo,async input=>{const route=new URL(String(input)).pathname.split('/repos/owner/repo')[1];
  if(route==='/commits/main')return json({sha:a});
  if(route==='/git/commits/'+a)return json({tree:{sha:b}});
  if(route==='/git/trees/'+b)return json({tree:['project/INDEX.md','project/PROJECT_MANAGEMENT.json','project/PROJECT_VIEW.json','project/PROJECT_STRUCTURE.json'].map(path=>({type:'blob',path,size:20})),truncated:false});
  if(route==='/issues')return json([]);
  return new Response('',{status:404});
 });
 const s=await remoteSnapshot(p,read);
 assert.equal(s.indexPath,'docs/INDEX.md');assert.deepEqual(s.entryAlternatives,['project/INDEX.md']);assert.equal(s.viewObservation,'absent');assert.ok(s.errors.some(e=>e.includes('不自动切换权威')));
});

test('ordinary project with missing knowledge index proposes only files in the actual complete tree',async()=>{
 const a='a'.repeat(40),b='b'.repeat(40),p:Project={id:'p',name:'实际研究',repo:'owner/repo',managementRef:'main',index:'old/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
 const json=(v:unknown)=>new Response(JSON.stringify(v));const read=new GitHubRead(p.repo,async input=>{const route=new URL(String(input)).pathname.split('/repos/owner/repo')[1];
 if(route==='/commits/main')return json({sha:a});
 if(route==='/git/commits/'+a)return json({tree:{sha:b}});
 if(route==='/git/trees/'+b)return json({tree:[{type:'blob',path:'docs/RESEARCH.md',size:20}],truncated:false});
 if(route==='/issues')return json([]);return new Response('',{status:404});
 });
 const s=await remoteSnapshot(p,read);assert.equal(s.entryAlternativesKind,'knowledge');assert.deepEqual(s.entryAlternatives,['docs/RESEARCH.md']);assert.equal(s.indexPath,p.index);
});


test('snapshot compares fixed recognition basis and only accepts exact projection-only ancestor differences',async()=>{
 const a='a'.repeat(40),b='b'.repeat(40),c='c'.repeat(40),p:Project={id:'p',name:'研究',repo:'owner/repo',managementRef:'main',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
 const json=(v:unknown)=>new Response(JSON.stringify(v));const file=(text:string)=>json(contents(Buffer.from(text)));
 const view={schema:'project-ai-sys/project-view/1',project:p.name,repo:p.repo,managementRef:p.managementRef,asOf:'2026-12-16T00:00:00Z',goal:'研究',summary:'总结',basis:[{ref:'main',sha:b}],sources:[],topics:[],actions:[],changes:[]};
 const exact={status:'ahead',base_commit:{sha:b},merge_base_commit:{sha:b},files:[{filename:'docs/PROJECT_VIEW.json',status:'modified'}]};
 let diff:unknown=exact;
 const read=new GitHubRead(p.repo,async input=>{const u=new URL(String(input)),route=u.pathname.split('/repos/owner/repo')[1];if(route==='/commits/main')return json({sha:a});if(route==='/git/commits/'+a)return json({tree:{sha:c}});if(route==='/git/trees/'+c)return json({tree:[],truncated:false});if(route==='/issues')return json([]);if(route==='/contents/docs/INDEX.md')return file('# 索引');if(route.endsWith('PROJECT_VIEW.json'))return file(JSON.stringify(view));if(route==='/compare/'+b+'...'+a)return diff===null?new Response('',{status:404}):json(diff);return new Response('',{status:404});});
 assert.deepEqual((await remoteSnapshot(p,read)).viewProjectionOnly,{base:b,head:a,path:'docs/PROJECT_VIEW.json'});
 for(const bad of [{...exact,files:[...exact.files,{filename:'src/main.ts',status:'modified'}]},{...exact,files:[{filename:'other/PROJECT_VIEW.json',status:'modified'}]}]){diff=bad;const result=await remoteSnapshot(p,read);assert.equal(result.viewProjectionOnly,undefined);assert.ok(result.viewBasisChanges);assert.ok(!result.errors.some(e=>e.includes('认识依据差异未核对')));}
 for(const bad of [{...exact,merge_base_commit:{sha:c}},null]){diff=bad;const result=await remoteSnapshot(p,read);assert.equal(result.viewProjectionOnly,undefined);assert.equal(result.viewBasisChanges,undefined);assert.equal(result.viewObservation,'available');assert.deepEqual(result.projectView?.basis,view.basis);const notice=result.errors.find(e=>e.includes('认识依据差异未核对'));assert.ok(typeof notice==='string','缺少认识依据差异未核对提示');assert.ok(notice.includes(b)&&notice.includes(a));if(bad===null)assert.match(notice,/是否已共享及访问权限/);}
});


test('fixed knowledge consumers reject mismatched Git bytes and malformed structured text, not an absent source',async()=>{
 const a='a'.repeat(40),b='b'.repeat(40),p:Project={id:'p',name:'研究',repo:'owner/repo',managementRef:'main',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
 const view={schema:'project-ai-sys/project-view/1',project:p.name,repo:p.repo,managementRef:p.managementRef,asOf:'2026-12-16T00:00:00Z',goal:'研究',summary:'总结',basis:[{ref:'main',sha:a}],sources:[],topics:[],actions:[],changes:[]};
 let mode:'valid'|'wrong-blob'|'invalid-utf8'|'duplicate-member'='valid';
 const read=new GitHubRead(p.repo,async input=>{
  const route=new URL(String(input)).pathname.split('/repos/owner/repo')[1];
  if(route==='/commits/main')return Response.json({sha:a});if(route==='/git/commits/'+a)return Response.json({tree:{sha:b}});
  if(route==='/git/trees/'+b)return Response.json({tree:[],truncated:false});if(route==='/issues')return Response.json([]);
  if(route.endsWith('INDEX.md')){const v=contents(Buffer.from('真实入口'));return Response.json(mode==='wrong-blob'?{...v,sha:'0'.repeat(40)}:v);}
  if(route.endsWith('PROJECT_VIEW.json')){
   const bytes=Buffer.from(mode==='duplicate-member'?'{'+'"repo":"wrong/repo",'+JSON.stringify(view).slice(1):JSON.stringify(view));if(mode==='invalid-utf8')bytes[bytes.indexOf(Buffer.from('总结'))]=0xff;
   const v=contents(bytes);return Response.json(mode==='wrong-blob'?{...v,sha:'0'.repeat(40)}:v);
  }
  return new Response('',{status:404});
 });
 assert.equal((await remoteSnapshot(p,read)).viewObservation,'available');
 mode='wrong-blob';await assert.rejects(document(p.repo,a,p.index,read),/Git blob SHA/);
 const bad=await remoteSnapshot(p,read);assert.equal(bad.viewObservation,'failed');assert.equal(bad.projectView,undefined);assert.equal(bad.index,'');assert.ok(bad.errors.some(x=>x.includes('Git blob SHA')));
 mode='invalid-utf8';const malformed=await remoteSnapshot(p,read);assert.equal(malformed.viewObservation,'failed');assert.equal(malformed.projectView,undefined);assert.equal(malformed.index,'真实入口');
 mode='duplicate-member';const ambiguous=await remoteSnapshot(p,read);assert.equal(ambiguous.viewObservation,'failed');assert.equal(ambiguous.projectView,undefined);assert.equal(ambiguous.index,'真实入口');assert.ok(ambiguous.errors.some(x=>x.includes('名称重复')));
});

test('worker receipt reads reject decoded duplicate member names and safely validate unknown JSON values',async()=>{
 const main='a'.repeat(40),worker='b'.repeat(40),tree='c'.repeat(40),code='d'.repeat(40);
 const p:Project={id:'p',name:'研究',repo:'owner/repo',managementRef:'main',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[{name:'研发',branch:'worker',path:'evidence/receipt.json',engineeringBranch:'firmware'}]};
 let text=JSON.stringify({schema:'project-ai-sys/worker-receipt/1',sequence:4,input_refs:['firmware@'+code],summary:'有效回执',next:'继续验证',artifacts:['project/INDEX.md',{path:'../outside'}]});
 const read=new GitHubRead(p.repo,async input=>{
  const u=new URL(String(input)),route=u.pathname.split('/repos/owner/repo')[1];
  if(route==='/commits/main')return Response.json({sha:main});
  if(route==='/commits/worker')return Response.json({sha:worker});
  if(route==='/git/commits/'+main)return Response.json({tree:{sha:tree}});
  if(route==='/git/trees/'+tree)return Response.json({tree:[{path:p.index,type:'blob',mode:'100644',size:20}],truncated:false});
  if(route==='/issues')return Response.json([]);
  if(route==='/contents/'+p.index)return Response.json(contents(Buffer.from('# 真实索引')));
  if(route==='/contents/evidence/receipt.json')return Response.json(contents(Buffer.from(text)));
  return new Response('',{status:404});
 });
 const valid=await remoteSnapshot(p,read);assert.equal(valid.receipts[0].sequence,4);assert.equal(valid.receipts[0].codeRef,code);assert.equal(valid.receipts[0].summary,'有效回执');assert.deepEqual(valid.receipts[0].artifactPaths,['project/INDEX.md']);
 text='{"schema":"project-ai-sys/worker-receipt/1","sequence":4,"input_refs":[],"\\u0069nput_refs":["firmware@'+code+'"]}';
 assert.equal((JSON.parse(text) as {input_refs:string[]}).input_refs.length,1);
 const duplicate=await remoteSnapshot(p,read);assert.equal(duplicate.receipts[0].sequence,null);assert.match(duplicate.receipts[0].error||'',/名称重复/);
});


test('basis comparison retains bounded actual paths and does not mark a capped list projection-only',async()=>{
 const a='a'.repeat(40),b='b'.repeat(40),c='c'.repeat(40),p:Project={id:'p',name:'研究',repo:'owner/repo',managementRef:'main',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
 const view={schema:'project-ai-sys/project-view/1',project:p.name,repo:p.repo,managementRef:p.managementRef,asOf:'2026-12-16T00:00:00Z',goal:'研究',summary:'总结',basis:[{ref:'main',sha:b}],sources:[],topics:[],actions:[],changes:[]};
 let files=[{filename:'src/new.ts',status:'renamed',previous_filename:'src/old.ts'},{filename:'docs/PROJECT_VIEW.json',status:'modified'}];
 const read=new GitHubRead(p.repo,async input=>{const route=new URL(String(input)).pathname.split('/repos/owner/repo')[1];if(route==='/commits/main')return Response.json({sha:a});if(route==='/git/commits/'+a)return Response.json({tree:{sha:c}});if(route==='/git/trees/'+c)return Response.json({tree:[],truncated:false});if(route==='/issues')return Response.json([]);if(route.endsWith('PROJECT_VIEW.json'))return Response.json(contents(Buffer.from(JSON.stringify(view))));if(route==='/compare/'+b+'...'+a)return Response.json({status:'ahead',base_commit:{sha:b},merge_base_commit:{sha:b},files});return new Response('',{status:404});});
 const s=await remoteSnapshot(p,read);assert.equal(s.viewProjectionOnly,undefined);assert.deepEqual(s.viewBasisChanges,{base:b,head:a,limited:false,files:[{path:'src/new.ts',status:'renamed',previous:'src/old.ts'},{path:'docs/PROJECT_VIEW.json',status:'modified'}]});
 files=Array.from({length:300},(_,i)=>({filename:'src/file'+i+'.ts',status:'modified',previous_filename:undefined}));const limited=await remoteSnapshot(p,read);assert.equal(limited.viewBasisChanges?.limited,true);assert.equal(limited.viewBasisChanges?.files.length,80);assert.equal(limited.viewProjectionOnly,undefined);
});

test('optional project originals require complete pinned-tree corroboration before a 404 means absent',async()=>{
 const a='a'.repeat(40),b='b'.repeat(40),p:Project={id:'p',name:'项目',repo:'owner/repo',managementRef:'main',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
 const optional=['PROJECT_VIEW.json','PROJECT_PLAN.json','PROJECT_STRUCTURE.json','STATUS.md'];
 for(const mode of ['absent','present','symlink','truncated','unknown-completeness','tree-failed'] as const){
  let trees=0;
  const read=new GitHubRead(p.repo,async input=>{
   const u=new URL(String(input)),route=u.pathname.split('/repos/owner/repo')[1];
   if(route==='/commits/main')return Response.json({sha:a});
   if(route==='/git/commits/'+a)return Response.json({tree:{sha:b}});
   if(route==='/git/trees/'+b){
    trees++;
    if(mode==='tree-failed')return new Response('',{status:503});
    const tree=mode==='present'||mode==='symlink'?optional.map(name=>({path:'docs/'+name,type:'blob',mode:mode==='symlink'?'120000':'100644',size:20})):[];
    return Response.json({tree,...(mode==='unknown-completeness'?{}:{truncated:mode==='truncated'})});
   }
   if(route==='/issues')return Response.json([]);
   if(route.startsWith('/contents/'))assert.equal(u.searchParams.get('ref'),a);
   if(route==='/contents/docs/INDEX.md')return Response.json(contents(Buffer.from('# 实际知识入口')));
   return new Response('',{status:404});
  });
  const snapshot=await remoteSnapshot(p,read),expected=mode==='absent'?'absent':'failed';
  assert.equal(snapshot.viewObservation,expected,mode);
  assert.equal(snapshot.structureObservation,expected,mode);
  assert.equal(snapshot.plan?.kind,expected,mode);
  assert.equal(snapshot.errors.some(x=>x.startsWith('docs/STATUS.md')),mode!=='absent',mode);
  assert.equal(snapshot.errors.some(x=>x.includes('固定文件树未能确认')),mode!=='absent',mode);
  assert.equal(snapshot.index,'# 实际知识入口');
  assert.equal(trees,1,'reuse the existing tree request');
 }
});

test('fixed text consumers do not promote valid Git LFS pointer blobs to project knowledge',async()=>{
 const a='a'.repeat(40),b='b'.repeat(40),p:Project={id:'p',name:'研究',repo:'owner/repo',managementRef:'main',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
 const oid='4d7a214614ab2935c943f9e0ff69d22eadbb8f32b1258daaa5e2ca24d17e2393';
 for(const version of ['https://git-lfs.github.com/spec/v1','https://hawser.github.com/spec/v1','http://git-media.io/v/2']){
  const pointer=Buffer.from('version '+version+'\noid sha256:'+oid+'\nsize 12345\n');
  const read=new GitHubRead(p.repo,async input=>{
   const route=new URL(String(input)).pathname.split('/repos/owner/repo')[1];
   if(route==='/commits/main')return Response.json({sha:a});
   if(route==='/git/commits/'+a)return Response.json({tree:{sha:b}});
   if(route==='/git/trees/'+b)return Response.json({tree:[{type:'blob',mode:'100644',path:p.index,size:pointer.length}],truncated:false});
   if(route==='/issues')return Response.json([]);
   if(route==='/contents/'+p.index)return Response.json(contents(pointer));
   return new Response('',{status:404});
  });
  await assert.rejects(document(p.repo,a,p.index,read),/Git LFS 指针/);
  const snapshot=await remoteSnapshot(p,read);
  assert.equal(snapshot.index,'');assert.ok(snapshot.errors.some(x=>x.includes('Git LFS 指针')));
  assert.ok(!snapshot.documents?.some(x=>x.text===pointer.toString('utf8')));
 }
 const ordinary='# LFS说明\nversion https://git-lfs.github.com/spec/v1\n';
 const read=new GitHubRead(p.repo,async()=>Response.json(contents(Buffer.from(ordinary))));
 assert.equal((await document(p.repo,a,p.index,read)).text,ordinary);
});
test('legacy text cache never supplies a pointer as a pinned original or rewrites it silently',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-pointer-cache-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const cache=new DocumentCache(root),repo='owner/repo',sha='a'.repeat(40),relative='docs/INDEX.md';
 const text='version https://hawser.github.com/spec/v1\noid sha256:'+'a'.repeat(64)+'\nsize 12345\n';
 const source={path:relative,text,encoding:'UTF-8',eol:'LF',size:Buffer.byteLength(text),warnings:[]};
 const digest=(value:string)=>createHash('sha256').update(value).digest('hex'),key=JSON.stringify([repo,sha,relative]);
 const filename=path.join(root,digest(key)+'.json'),legacy=JSON.stringify({key,source,hash:digest(JSON.stringify(source))});
 await fs.writeFile(filename,legacy);
 let calls=0;const fetchSource=async()=>{calls++;return source;};
 await assert.rejects(cache.read(repo,sha,relative,fetchSource),/Git LFS 指针/);
 assert.equal(calls,0);assert.equal(await fs.readFile(filename,'utf8'),legacy);
 await assert.rejects(cache.read(repo,'b'.repeat(40),relative,fetchSource),/Git LFS 指针/);
 assert.equal(calls,1);assert.deepEqual(await fs.readdir(root),[path.basename(filename)]);
 const ordinary={...source,text:'# LFS 说明',size:Buffer.byteLength('# LFS 说明')};
 assert.deepEqual(await cache.read(repo,'c'.repeat(40),relative,async()=>ordinary),ordinary);
 assert.deepEqual(await cache.read(repo,'c'.repeat(40),relative,async()=>{throw Error('unexpected refetch');}),ordinary);
});

test('verified Git bytes do not establish unique JSON member names',()=>{
 const parse=(text:string)=>verifiedContentsJson(contents(Buffer.from(text)),1000000,'管理记录').raw;
 for(const s of ['{"projectId":"wrong","projectId":"real"}','{"projectId":"wrong","\\u0070rojectId":"real"}','{"entries":[{"id":"a","id":"b"}]}','{"😀":0,"\\ud83d\\ude00":1}']) {
  assert.doesNotThrow(()=>JSON.parse(s));
  assert.throws(()=>parse(s),/名称重复/);
 }
 for(const s of ['{"entries":[{"id":"a"},{"id":"b"}]}','{"a":"{\\\"a\\\":1}","b":"\\\\","nested":{"a":2}}','{"":"","é":1,"e\\u0301":2}']){
  assert.deepEqual(parse(s),JSON.parse(s));
 }
 assert.throws(()=>parse('{"id":}'),SyntaxError);
});

test('failed management HEAD identifies the registration and preserves its cache while another project refreshes',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-head-failure-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const a='a'.repeat(40),b='b'.repeat(40),tree='c'.repeat(40);
 let blocked=false,version=a;
 const requests:string[]=[];
 const store=new Projects(root,p=>remoteSnapshot(p,new GitHubRead(p.repo,async input=>{
  const route=new URL(String(input)).pathname.split('/repos/'+p.repo)[1];requests.push(p.repo+route);
  if(route==='/commits/'+p.managementRef){
   if(blocked&&p.repo==='owner/blocked')return new Response('',{status:404});
   return Response.json({sha:version});
  }
  if(route==='/git/commits/'+version)return Response.json({tree:{sha:tree}});
  if(route==='/git/trees/'+tree)return Response.json({tree:[],truncated:false});
  if(route==='/issues')return Response.json([]);
  if(route==='/contents/docs/INDEX.md')return Response.json(contents(Buffer.from('# '+p.repo+' '+version)));
  return new Response('',{status:404});
 })));
 await store.load();
 await store.add('不可访问项目','owner/blocked','develop','docs/INDEX.md');
 await store.add('可访问项目','owner/healthy','main','docs/INDEX.md');
 const [first,second]=store.list();
 await Promise.all([store.sync(first.id),store.sync(second.id)]);
 const file=path.join(root,first.id+'.snapshot.json'),original=await fs.readFile(file);
 blocked=true;version=b;requests.length=0;
 const [failure,success]=await Promise.allSettled([store.sync(first.id),store.sync(second.id)]);
 assert.equal(failure.status,'rejected');
 if(failure.status!=='rejected')throw Error('expected failed HEAD');
 const message=String(failure.reason);
 for(const expected of [first.id,'owner/blocked','develop','未取得固定 HEAD','已有缓存不更新','GitHub HTTP 404','无权访问'])assert.ok(message.includes(expected),message);
 assert.ok(!message.includes(second.id)&&!message.includes('owner/healthy'));
 assert.deepEqual(requests.filter(x=>x.startsWith('owner/blocked')),['owner/blocked/commits/develop']);
 assert.deepEqual(await fs.readFile(file),original);
 assert.equal((await store.cached(first.id))?.managementSha,a);
 assert.equal(success.status,'fulfilled');assert.equal((await store.cached(second.id))?.managementSha,b);
 blocked=false;assert.equal((await store.sync(first.id)).managementSha,b);
});

test('concurrent registry writes cannot silently lose a successful project registration',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-registry-race-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const store=new Projects(root);
 await store.load();
 const results=await Promise.allSettled([
  store.add('first','owner/first','main','project/INDEX.md'),
  store.add('second','owner/second','main','project/INDEX.md')
 ]);
 assert.equal(results[0].status,'fulfilled');
 const conflict=results[1];
 if(conflict.status!=='rejected')throw Error('concurrent registry write must not report false success');
 assert.match(String(conflict.reason),/本次修改未保存/);
 assert.deepEqual(store.list().map(x=>x.repo),['owner/first']);
 assert.deepEqual(JSON.parse(await fs.readFile(path.join(root,'projects.json'),'utf8')),store.list());
 await store.add('second','owner/second','main','project/INDEX.md');
 const reloaded=new Projects(root);await reloaded.load();
 assert.deepEqual(reloaded.list(),store.list());
 assert.deepEqual(reloaded.list().map(x=>x.repo),['owner/first','owner/second']);
 assert.deepEqual(await fs.readdir(root),['projects.json']);
});

test('entry correction rechecks directory ownership after waiting for an in-flight sync',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-entry-race-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 let release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve;});
 const store=new Projects(root,async()=>{await gate;throw Error('held sync failure');});
 await store.load();
 await store.add('first','owner/repo','main','old/INDEX.md');
 const first=store.list()[0];
 const syncFailure=assert.rejects(store.sync(first.id),/held sync failure/);
 const change=store.setIndex(first.id,'target/INDEX.md','old/INDEX.md');
 const conflict=assert.rejects(change,/该入口已有其他项目登记/);
 try{await store.add('second','owner/repo','main','target/README.md');}
 finally{release();}
 await Promise.all([syncFailure,conflict]);
 assert.deepEqual(store.list().map(p=>p.index),['old/INDEX.md','target/README.md']);
 const reloaded=new Projects(root);await reloaded.load();
 assert.deepEqual(reloaded.list(),store.list());
 await store.setIndex(first.id,'other/INDEX.md','old/INDEX.md');
 assert.deepEqual(store.list().map(p=>p.index),['other/INDEX.md','target/README.md']);
});

test('engineering association and edits recheck identity after asynchronous Git inspection',{timeout:20000},async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-engine-race-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const {git}=await import('../src/main/git.ts');
 await fs.mkdir(path.join(root,'work'));
 const work=await fs.realpath(path.join(root,'work'));
 await git(work,['init','-b','main']);await git(work,['config','remote.origin.url','https://github.com/owner/engine.git']);
 const store=new Projects(root);await store.load();
 await store.add('first','owner/first','main','project/INDEX.md');
 await store.add('second','owner/second','main','project/INDEX.md');
 const [a,b]=store.list();
 // Real filesystem and Git. Hold just one realpath call to enforce the race,
 // rather than rely on relative filesystem and subprocess timing.
 const hold=(at:number)=>{
  const original=fs.realpath;let count=0,hit!:()=>void,release!:()=>void;
  const reached=new Promise<void>(r=>{hit=r;});const gate=new Promise<void>(r=>{release=r;});
  const held=t.mock.method(fs,'realpath',async(file:string)=>{
   if(file===work&&++count===at){hit();await gate;}
   return original(file);
  });
  return {reached,release,restore:()=>{release();held.mock.restore();}};
 };
 let h=hold(2);
 try{
  const first=assert.rejects(store.associate(a.id,'A',work,'',''),/工作目录已关联/);
  await h.reached;
  await store.associate(b.id,'B',work,'','');
  h.release();await first;
 }finally{h.restore();}
 assert.equal(store.project(a.id).engines.length,0);
 assert.equal(store.project(b.id).engines.length,1);
 const eid=store.project(b.id).engines[0].id;
 h=hold(1);
 try{
  const pending=assert.rejects(store.updateEngineering(b.id,eid,'changed','main',''),/工程登记已经变化/);
  await h.reached;
  await store.remove(b.id,eid);
  h.release();await pending;
 }finally{h.restore();}
 assert.equal(store.project(b.id).engines.length,0);
 const reloaded=new Projects(root);await reloaded.load();
 assert.deepEqual(reloaded.list(),store.list());
 await store.associate(b.id,'B2',work,'main','');
 const next=store.project(b.id).engines[0].id;
 await store.updateEngineering(b.id,next,'B3','main','');
 assert.equal(store.engineering(b.id,next).name,'B3');
 await reloaded.load();assert.deepEqual(reloaded.list(),store.list());
});

test('snapshot publication and source changes cannot both commit against the same old registration',{timeout:20000},async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-source-publish-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 let version='a'.repeat(40);
 const store=new Projects(root,async p=>({
  at:new Date().toISOString(),managementSha:version,status:'',index:p.index,issues:[],
  engines:p.remoteEngines.map(e=>({...e,sha:version,readme:'',message:''})),receipts:[],errors:[]
 }));
 await store.load();
 await store.add('first','owner/first','main','docs/INDEX.md');
 await store.add('second','owner/second','main','docs/INDEX.md');
 const [a,b]=store.list(),file=path.join(root,a.id+'.snapshot.json'),registry=path.join(root,'projects.json');
 const sources=(branch:string)=>[{name:branch,branch,entry:''}];
 await store.sync(a.id);
 const hold=(destination:string)=>{
  const original=fs.rename;let hit!:()=>void,release!:()=>void;
  const reached=new Promise<void>(r=>{hit=r;}),gate=new Promise<void>(r=>{release=r;});
  const held=t.mock.method(fs,'rename',async(from:string,to:string)=>{if(to===destination){hit();await gate;}return original(from,to);});
  return {reached,release,restore:()=>{release();held.mock.restore();}};
 };
 version='b'.repeat(40);
 let h=hold(file);
 const publishing=store.sync(a.id);
 try{
  await h.reached;
  await assert.rejects(store.setRemoteSources(a.id,sources('dev'),[]),/本次来源修改未保存/);
  // An unrelated project's registry write and refresh remain independent.
  await store.setRemoteSources(b.id,sources('other'),[]);
  assert.equal((await store.sync(b.id)).engines[0].branch,'other');
 }finally{h.restore();await publishing;}
 assert.equal(store.project(a.id).remoteEngines.length,0);
 assert.equal((await store.cached(a.id))?.managementSha,version);
 const old=await fs.readFile(file);
 h=hold(registry);
 const editing=store.setRemoteSources(a.id,sources('dev'),[]);
 try{
  await h.reached;
  version='c'.repeat(40);
  await assert.rejects(store.sync(a.id),/保留旧资料/);
  assert.deepEqual(await fs.readFile(file),old);
 }finally{h.restore();await editing;}
 assert.equal(store.project(a.id).remoteEngines[0].branch,'dev');
 const updated=await store.sync(a.id);
 assert.equal(updated.managementSha,version);assert.equal(updated.engines[0].branch,'dev');
 const reloaded=new Projects(root);await reloaded.load();
 assert.deepEqual(reloaded.list(),store.list());
 assert.deepEqual(await reloaded.cached(a.id),updated);
 assert.ok((await fs.readdir(root)).every(x=>!x.endsWith('.tmp')));
});


test('snapshot rejects Contents dereferencing or a conflicting blob using the already observed fixed tree',async()=>{
 const a='a'.repeat(40),b='b'.repeat(40),p:Project={id:'p',name:'研究',repo:'owner/repo',managementRef:'main',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
 const view={schema:'project-ai-sys/project-view/1',project:p.name,repo:p.repo,managementRef:p.managementRef,asOf:'2026-12-16T00:00:00Z',goal:'研究',summary:'真实认识',basis:[{ref:'main',sha:a}],sources:[],topics:[],actions:[],changes:[]};
 const files=new Map([[p.index,contents(Buffer.from('# 原始索引'))],['docs/STATUS.md',contents(Buffer.from('有效状态'))],['docs/PROJECT_VIEW.json',contents(Buffer.from(JSON.stringify(view)))]]);
 for(const mode of ['match','symlink','wrong-blob','directory','partial-symlink'] as const){
  let treeReads=0;
  const read=new GitHubRead(p.repo,async input=>{
   const u=new URL(String(input)),route=u.pathname.split('/repos/owner/repo')[1];
   if(route==='/commits/main')return Response.json({sha:a});
   if(route==='/git/commits/'+a)return Response.json({tree:{sha:b}});
   if(route==='/git/trees/'+b){
    treeReads++;
    const tree=[...files].map(([path,v])=>({path,type:'blob',mode:'100644',sha:v.sha,size:v.size}));
    const original=tree.find(x=>x.path.endsWith('PROJECT_VIEW.json'))!;
    if(mode==='symlink'||mode==='partial-symlink'){original.mode='120000';original.sha='c'.repeat(40);}
    if(mode==='wrong-blob')original.sha='d'.repeat(40);
    if(mode==='directory'){original.mode='040000';original.type='tree';}
    return Response.json({tree,truncated:mode==='partial-symlink'});
   }
   if(route==='/issues')return Response.json([]);
   if(route.startsWith('/contents/')){
    assert.equal(u.searchParams.get('ref'),a);
    const result=files.get(route.slice('/contents/'.length));
    if(result)return Response.json(result); // valid target bytes and self-consistent Contents SHA
   }
   return new Response('',{status:404});
  });
  const s=await remoteSnapshot(p,read);
  assert.equal(treeReads,1,'must reuse the fixed discovery tree');
  assert.equal(s.index,'# 原始索引');assert.equal(s.status,'有效状态');
  if(mode==='match'){assert.equal(s.viewObservation,'available');assert.equal(s.projectView?.summary,view.summary);}
  else{
   assert.equal(s.viewObservation,'failed');assert.equal(s.projectView,undefined);
   assert.ok(s.errors.some(x=>x.startsWith('项目认识：')&&x.includes(mode==='wrong-blob'?'Contents blob SHA 与固定文件树不一致':'不是普通文件')));
  }
 }
});

