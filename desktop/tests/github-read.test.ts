import {test} from 'node:test';
import assert from 'node:assert/strict';
import {remoteSnapshot} from '../src/main/projects.ts';
import type {Project} from '../src/shared/types.ts';
import {GitHubRead} from '../src/main/github-read.ts';
const ok=()=>new Response('{"ok":true}');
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
    const read=new GitHubRead('owner/repo',async()=>new Response('denied',{status:403}),async()=> 'test-token');
    await assert.rejects(read.json('/commits/main'),/403/);
    const missing=new GitHubRead('owner/repo',async()=>new Response('missing',{status:404}));
    await assert.rejects(missing.json('/commits/main'),/404/);
});
test('repository path escape is rejected before network or credential access',async()=>{
    let calls=0;const read=new GitHubRead('owner/repo',async()=>{calls++;return ok();});
    for(const x of ['/../../other/repo','/%2e%2e/other','/\\evil','https://evil.test','/x#fragment'])await assert.rejects(read.json(x));
    assert.equal(calls,0);assert.throws(()=>new GitHubRead('../repo'));
});
test('rate limiting may use the configured account, not an unrelated host',async()=>{
    let calls=0;
    const read=new GitHubRead('owner/repo',async(input,init)=>{calls++;assert.equal(new URL(String(input)).hostname,'api.github.com');assert.equal(init?.redirect,'error');return calls===1?new Response('',{status:429}):ok();},async()=> 'test-token');
    assert.deepEqual(await read.json('/issues'),{ok:true});assert.equal(calls,2);
});

 test('fixed remote observation separately reports absent, failed and readable project sources',async()=>{
 const a='a'.repeat(40),b='b'.repeat(40),p:Project={id:'p',name:'项目',repo:'owner/repo',managementRef:'main',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
 const json=(v:unknown)=>new Response(JSON.stringify(v));const file=(text:string)=>json({type:'file',encoding:'base64',size:Buffer.byteLength(text),content:Buffer.from(text).toString('base64')});
 const read=new GitHubRead(p.repo,async input=>{const u=new URL(String(input)),route=u.pathname.split('/repos/owner/repo')[1];if(route==='/commits/main')return json({sha:a});if(route==='/git/commits/'+a)return json({tree:{sha:b}});if(route==='/git/trees/'+b)return json({tree:[],truncated:false});if(route==='/issues')return json([]);if(route==='/contents/docs/INDEX.md')return file('# 实际索引');if(route.endsWith('PROJECT_VIEW.json'))return file('{invalid');return new Response('missing',{status:404});});
 const s=await remoteSnapshot(p,read);assert.equal(s.viewObservation,'failed');assert.equal(s.structureObservation,'absent');assert.equal(s.index,'# 实际索引');assert.equal(s.issueCoverage,'complete');assert.ok(s.errors.some(e=>e.startsWith('项目认识')));
 });
