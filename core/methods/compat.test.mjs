import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { issue, advance } from './release.mjs';
import { observe, resolve, select, restoreReceipt } from './compat.mjs';

const catalog=JSON.parse(readFileSync(new URL('../../methods/catalog.json',import.meta.url)));
const [base,other]=catalog.bases;
const repo='ch3758134-prog/Project-AI-Sys';
const line='- 框架：'+repo+' @ '+base+'。';
const link=pin=>'https://github.com/'+repo+'/tree/'+pin;
const docs={'AGENTS.md':line};
const scope={account:9,repoId:8,ref:'feature/x',product:'editor',directory:'src/app',isolated:false};
const groups=['general','desktop'];
const decision={schema:1,repoId:8,ref:scope.ref,product:scope.product,directory:scope.directory,base,groups,exclude:[]};
const entry={account:9,repoId:8,ref:scope.ref,file:'AGENTS.md',commit:'a'.repeat(40),
  current:true,authorized:true,decision:JSON.stringify(decision)};
const bind=(delta={},source={},scopeChange={},original=docs)=>resolve({...scope,...scopeChange},original,
  [{...entry,...source,decision:JSON.stringify({...decision,...delta})}]).binding;
const binding=bind();
const work={...scope,topics:['persistence','concurrency'],authorized:true,conflict:false,phase:'new',task:'verify',id:'item-a',
  revision:'r1',groups,exclude:[],covered:[]};
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
function release(prev,sequence,methods,withdrawn=[],commit=String(sequence).repeat(40)){
  const text=JSON.stringify({...catalog,methods});
  return advance(prev,{pointer:issue({sequence,commit,text,withdrawn},privateKey),publicKey,
    read:(repo,commit,path)=>({repo,commit,path,text})});
}
const first=['decisions@1','evidence@1'];
const next=first.concat('reuse@1');
const third=next.concat('parallel@1');
const a=release(null,1,first),b=release(a,2,next),c=release(b,3,third);
const d=release(c,4,first,['reuse@1'],a.commit);
const e=release(d,5,third,['reuse@1']);
const pick=(current,w={},params={})=>select({prior:null,binding,work:{...work,...w},online:true,current,...params});
const ids=r=>r.methods.map(x=>x.id);

test('pin, historical version, reader, technology reference and method remain distinct',()=>{
 const result=observe({...docs,'docs/INDEX.md':[
   '框架固定版本：'+link(base),'试用读取器固定为 '+link(other),'方法来源 '+link(other),
   '只读技术参考 参考项目固定框架 '+other,'## 历史记录','固定框架 '+link(other)
 ].join('\n')});
 assert.equal(result.pin,base);
 assert.deepEqual(result.refs.map(x=>x.role),['primary','primary','reader','method','reference','history']);
 assert.equal(result.writeAuthorized,false);
});
test('unknown documents, conflicting refs, copied examples, stale snapshots grant nothing',()=>{
 assert.equal(observe({}).kind,'unknown');
 assert.equal(observe({'AGENTS.md':'~~~\n'+line+'\n~~~\n> '+line}).kind,'unknown');
 assert.equal(observe({'AGENTS.md':line+'\n固定框架 '+link(other)}).kind,'conflict');
 assert.equal(observe({'AGENTS.md':line+'\n'+link(other)}).kind,'conflict');
 assert.equal(resolve(scope,docs,[]).binding,undefined);
 assert.equal(resolve(scope,docs,[entry,entry]).binding,undefined);
 assert.equal(resolve(scope,docs,[{...entry,decision:'{}'}]).binding,undefined);
});
test('exact project and verified authority, no name inference or path inheritance',()=>{
 for (const s of [{account:10},{repoId:1},{ref:'feature'},{directory:'src'},{directory:'src/../app'},{product:'other'}])
   assert.equal(bind({},{},s),undefined);
 for(const s of [{account:1},{repoId:1},{authorized:false},{current:false},{file:'../x'},{commit:'main'},{ref:'main'}])
   assert.equal(bind({},s),undefined);
 for(const s of [{base:other},{command:'run'},{groups:['deploy']},{exclude:['bad']}]) assert.equal(bind(s),undefined);
 assert(bind({},{ref:'management',mappingVerified:true}));
 assert(!bind({},{ref:'management',mappingVerified:true},{isolated:true}));
});
test('independent line requires its own explicit contract without borrowed pins',()=>{
 const independent=bind({base:'independent'},{independentContract:true},{isolated:true},{});
 assert(independent);
 assert.equal(pick(a,{isolated:true},{binding:independent}).reason,'selected');
 assert(!bind({base:'independent'},{independentContract:true},{isolated:true}));
 assert(!bind({base:'independent'},{},{isolated:true},{}));
});
test('five rounds: two upgrades, rollback with withdrawal, recovery, independent reviews',()=>{
 const fixed=pick(a);
 assert.deepEqual([a,b,c,d,e].map((s,i)=>ids(pick(s,{id:'new-'+i}))),
   [first,next,third,first,first.concat('parallel@1')]);
 for (const current of [b,c,d,e]) {
   const resumed=pick(current,{phase:'review'},{fixed:a,prior:fixed.receipt});
   assert.deepEqual(ids(resumed),first);
   assert.deepEqual(resumed.receipt,fixed.receipt);
 }
 const active=pick(c);
 const result=pick(d,{phase:'rework'},{fixed:c,prior:active.receipt});
 assert.deepEqual(result.removed,['reuse@1']);
 assert.deepEqual(ids(result),first.concat('parallel@1'));
 assert.deepEqual(active.receipt.ids,third);
});
test('only explicitly new work, no silent adoption after a restart or offline',()=>{
 for(const phase of ['resume','review','rework','unknown']) assert.deepEqual(ids(pick(b,{phase})),[]);
 assert.deepEqual(ids(pick(c,{},{online:false})),[]);
 assert.deepEqual(ids(pick({...c})),[]);
 const offline=pick(e,{phase:'resume'},{fixed:b,prior:pick(b).receipt,online:false});
 assert.equal(offline.freshness,'unknown');
 assert.deepEqual(ids(offline),first);
});
test('project decisions, coverage and prerequisites override supplements',()=>{
 assert.deepEqual(ids(pick(c,{covered:['evidence@1']})),['decisions@1','reuse@1','parallel@1']);
 assert.deepEqual(ids(pick(c,{exclude:['evidence@1']})),['decisions@1','reuse@1']);
 const limited=bind({groups:['general']});
 assert.deepEqual(ids(pick(c,{phase:'resume'},{fixed:c,prior:pick(c).receipt,binding:limited})),first);
 const drop=release(c,4,third,['evidence@1']);
 assert.deepEqual(ids(pick(drop)),['decisions@1','reuse@1']);
 assert.deepEqual(ids(pick(drop,{phase:'resume'},{fixed:c,prior:pick(c).receipt})),['decisions@1','reuse@1']);
});
test('work isolation, missing evidence and concurrent disagreement fail closed',()=>{
 const prior=pick(a).receipt;
 for(const delta of [{conflict:true},{authorized:false},{id:'other'},{revision:'r2'},{product:'other'},
    {directory:'src'},{task:'change'},{account:1},{ref:'main'}]){
   const r=pick(b,{phase:'resume',...delta},{fixed:a,prior});
   assert.deepEqual(ids(r),[]);
   assert.equal(r.writeAuthorized,false);
 }
 assert.deepEqual(ids(pick(b,{phase:'review'},{fixed:b,prior})),[]);
 assert.deepEqual(ids(pick(b,{phase:'new'},{fixed:a,prior})),[]);
});
test('a desktop task alone does not imply all desktop questions',()=>{
 const all=release(null,1,catalog.methods);
 assert.deepEqual(ids(pick(all,{topics:undefined})),first);
 for (const [topic,id] of [['persistence','reuse@1'],['concurrency','parallel@1'],['operator','handoff@1']]) {
   assert.deepEqual(ids(pick(all,{topics:[topic]})),first.concat(id));
 }
 assert.deepEqual(ids(pick(all,{topics:['operator'],task:'change'})),first);
 assert.deepEqual(ids(pick(all,{topics:['hardware-evidence']})),first);
});
test('a JSON copy cannot add a previously unselected method on resume',()=>{
 const initial=pick(c,{topics:['persistence']});
 const changed=structuredClone(initial.receipt);
 changed.ids.push('parallel@1');
 assert.deepEqual(ids(pick(c,{phase:'review'},{fixed:c,prior:changed})),[]);
});
test('cross-session restoration needs a separately trusted digest, no retry as new on failure',()=>{
 const previous=pick(c,{topics:['persistence']});
 const saved=JSON.stringify(previous.receipt);
 const prior=restoreReceipt(saved,previous.receiptDigest);
 assert.deepEqual(ids(pick(c,{phase:'review'},{fixed:c,prior})),next);
 const invalid=restoreReceipt(saved.replace('reuse','parallel'),previous.receiptDigest);
 assert.equal(invalid,undefined);
 assert.deepEqual(ids(pick(c,{phase:'review'},{fixed:c,prior:invalid})),[]);
 assert.deepEqual(ids(pick(c,{phase:'new'},{prior:invalid})),[]);
});
