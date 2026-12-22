import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {git,versionSource} from '../src/main/git.ts';
import {deflateSync} from 'node:zlib';
import {localCommittedAsset,localCommittedTree,localCommitLocation,checkSharedKnowledgeAt} from '../src/main/local-git-asset.ts';
import type {ProjectView} from '../src/shared/project-view.ts';
import {fixedAssetRoute,parseFixedAssetRoute,projectPinnedAsset,fixedAssetUrl} from '../src/shared/asset-format.ts';
import {parseResearchReferences} from '../src/shared/research-references.ts';
import {parseObservedText} from '../src/shared/observed-text.ts';
import {objectRoute} from '../src/shared/work-context.ts';
import type {Project} from '../src/shared/types.ts';
const project:Project={id:'p',name:'Research',repo:'owner/management',managementRef:'main',index:'README.md',engines:[],remoteEngines:[],receipts:[]};
test('cross-repository fixed references cannot collide and survive reference/index parsing',()=>{
 const p={...project,engines:[{id:'e',name:'Research',repo:'Owner/Research',root:'unused',entry:'',candidateBranch:''}]};
 const sha='a'.repeat(40),file='中文/README.md',ref={repo:'owner/research',sha,path:file};
 const pin=projectPinnedAsset(fixedAssetUrl(ref),p)!;assert.equal(pin.repo,ref.repo);
 const r=fixedAssetRoute(pin,p.repo);assert.deepEqual(parseFixedAssetRoute(r,p.repo),ref);assert.equal(objectRoute(r),r);
 assert.notEqual(r,fixedAssetRoute({...pin,repo:p.repo},p.repo));
 assert.equal(projectPinnedAsset(fixedAssetUrl({...ref,repo:'other/repo'}),p),null);
 assert.equal(parseFixedAssetRoute('source:repo:owner%2Fresearch:'+sha+':..%2Fx'),null);
 assert.equal(parseResearchReferences([{route:r,revision:sha,location:'',title:'source',quote:'exact'}])[0].route,r);
 assert.equal(parseObservedText({route:r,revision:sha,title:'source',path:file,text:'exact',kind:'markdown'}).route,r);
});
test('local fixed Git original ignores dirty working files and refuses another origin',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-original-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const run=(...args:string[])=>git(root,args);
 await run('init','-b','main');await run('config','user.name','Tester');await run('config','user.email','tester@example.invalid');await run('config','commit.gpgsign','false');await run('remote','add','origin','https://github.com/owner/research.git');
 const f=path.join(root,'README.md');await fs.writeFile(f,'committed');await run('add','--','README.md');await run('commit','-m','report');const sha=(await run('rev-parse','HEAD')).toString().trim();
 await fs.writeFile(f,'dirty');const p={...project,engines:[{id:'e',name:'Research',repo:'owner/research',root,entry:'',candidateBranch:''}]};
 assert.equal((await localCommittedAsset(p,'owner/research',sha,'README.md',100))?.toString(),'committed');
 assert.equal(await localCommittedAsset(p,'owner/research',sha,'README.md',2),undefined);
 assert.equal(await localCommittedAsset(p,'owner/research',sha,'missing.md',100),undefined);
 assert.equal(await localCommittedAsset(p,'owner/management',sha,'README.md',100),undefined);
 assert.equal(await localCommitLocation(p,'owner/research',sha),'e');
 assert.equal(await localCommitLocation(p,'owner/management',sha),undefined);
 assert.equal(await localCommitLocation(p,'owner/research','0'.repeat(40)),undefined);
 await assert.rejects(localCommitLocation(p,'owner/research','main'));
 assert.deepEqual(await localCommittedTree(p,'owner/research',sha),{files:[{path:'README.md',size:9}],truncated:false});
 await run('remote','set-url','origin','https://github.com/other/repo.git');
 assert.equal(await localCommitLocation(p,'owner/research',sha),undefined);
 assert.equal(await localCommittedAsset(p,'owner/research',sha,'README.md',100),undefined);
 assert.equal(await fs.readFile(f,'utf8'),'dirty');
});

test('shared knowledge preflight rejects local-only objects even when cat-file can read them',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-shared-knowledge-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const run=async (...args:string[])=>(await git(root,args)).toString('utf8').trim();
 await run('init','-b','main');await run('config','user.name','Tester');await run('config','user.email','tester@example.invalid');await run('config','commit.gpgsign','false');
 await fs.writeFile(path.join(root,'README.md'),'shared');await run('add','README.md');await run('commit','-m','shared');const shared=await run('rev-parse','HEAD');
 await fs.writeFile(path.join(root,'README.md'),'local only');await run('commit','-am','local only');const local=await run('rev-parse','HEAD');
 await run('cat-file','-e',local+'^{commit}');
 const repo='owner/research',url='https://github.com/'+repo;
 const view:ProjectView={schema:'project-ai-sys/project-view/1',project:'test',repo,managementRef:'main',asOf:'2026-12-21T00:00:00Z',goal:'goal',summary:'summary',
  basis:[{repo,ref:'main',sha:shared}],sources:[
   {id:'shared',title:'shared',url:url+'/blob/'+shared+'/README.md'},
   {id:'local',title:'local',url:url+'/commit/'+local},
   {id:'ci',title:'ci',url:url+'/actions/runs/1'},
   {id:'missing',title:'missing',url:url+'/blob/'+shared+'/missing.md'},
   {id:'floating',title:'floating',url:url+'/blob/main/README.md'}],
  topics:[{id:'research',title:'research',goal:'goal',related:[],understanding:'test',state:'test',gap:'',evidence:['shared','ci']}],
  actions:[],changes:[],outputs:[]};
 assert.deepEqual(await checkSharedKnowledgeAt(root,view,shared),{sharedHead:shared,active:2,checked:1,notChecked:1,failures:[]});
 view.outputs=[{id:'output',title:'output',description:'result',sources:['local','missing','floating']}];
 view.actions=[{id:'followup',title:'followup',topic:'research',reason:'test',actor:'研发',kind:'验证',evidence:['local']}];
 view.changes=[{title:'change',detail:'test',evidence:['local']}];
 const invalid=await checkSharedKnowledgeAt(root,view,shared);
 assert.equal(invalid.failures.length,3);
 assert.ok(invalid.failures.some(s=>s.startsWith('local:')&&s.includes('output:output, action:followup, change:1')));
 view.actions=[];view.changes=[];
 assert.ok(invalid.failures.some(s=>s.startsWith('missing:')));
 assert.ok(invalid.failures.some(s=>s.startsWith('floating:')));
 view.outputs=[];view.basis[0].sha=local;
 assert.match((await checkSharedKnowledgeAt(root,view,shared)).failures[0],/^basis:/);
 view.basis[0].sha=shared;view.outputs=[{id:'output',title:'output',description:'result',sources:['local']}];
 assert.deepEqual((await checkSharedKnowledgeAt(root,view,local)).failures,[]);
 await assert.rejects(checkSharedKnowledgeAt(root,view,'0'.repeat(40)));
 assert.equal(await run('rev-parse','HEAD'),local);assert.equal(await fs.readFile(path.join(root,'README.md'),'utf8'),'local only');
});

test('shared knowledge preflight requires exact commit identity and regular Git original modes',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-shared-modes-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const run=async (...args:string[])=>(await git(root,args)).toString('utf8').trim();
 await run('init','-b','main');await run('config','user.name','Tester');await run('config','user.email','tester@example.invalid');await run('config','commit.gpgsign','false');await run('config','tag.gpgSign','false');
 await run('remote','add','origin','https://github.com/owner/research.git');
 await fs.mkdir(path.join(root,'docs'));await fs.writeFile(path.join(root,'docs','README.md'),'original');
 await run('add','docs/README.md');
 const blob=await run('hash-object','-w','docs/README.md');
 // Create the actual Git symlink mode without requiring OS symlink permissions on Windows.
 await run('update-index','--add','--cacheinfo','120000,'+blob+',alias.md');
 await run('update-index','--add','--cacheinfo','100755,'+blob+',script.sh');
 await run('commit','-m','originals');const head=await run('rev-parse','HEAD');
 await run('tag','-a','annotated','-m','label');const tag=await run('rev-parse','annotated');
 assert.notEqual(tag,head);assert.equal(await run('cat-file','-t',head+':alias.md'),'blob');
 const repo='owner/research',url='https://github.com/'+repo;
 const view:ProjectView={schema:'project-ai-sys/project-view/1',project:'test',repo,managementRef:'main',asOf:'2026-12-21T00:00:00Z',goal:'goal',summary:'summary',
  basis:[{repo,ref:'main',sha:head}],sources:[
   {id:'regular',title:'regular',url:url+'/blob/'+head+'/docs/README.md'},
   {id:'executable',title:'executable',url:url+'/blob/'+head+'/script.sh'},
   {id:'directory',title:'directory',url:url+'/tree/'+head+'/docs'},
   {id:'root',title:'root',url:url+'/tree/'+head},
   {id:'commit',title:'commit',url:url+'/commit/'+head},
   {id:'alias',title:'alias',url:url+'/blob/'+head+'/alias.md'},
   {id:'tag',title:'tag',url:url+'/commit/'+tag},
   {id:'tag-file',title:'tag file',url:url+'/blob/'+tag+'/docs/README.md'},
   {id:'wrong-kind',title:'wrong kind',url:url+'/tree/'+head+'/script.sh'}],
  topics:[{id:'research',title:'research',goal:'goal',related:[],understanding:'test',state:'test',gap:'',evidence:['regular','executable','directory','root','commit']}],actions:[],changes:[],outputs:[]};
 assert.deepEqual(await checkSharedKnowledgeAt(root,view,head),{sharedHead:head,active:5,checked:5,notChecked:0,failures:[]});
 view.outputs=[{id:'out',title:'out',description:'result',sources:['alias','tag','tag-file','wrong-kind']}];
 const report=await checkSharedKnowledgeAt(root,view,head);
 assert.equal(report.checked,5);assert.equal(report.failures.length,4);
 for(const id of ['alias','tag','tag-file','wrong-kind'])assert.ok(report.failures.some(s=>s.startsWith(id+':')),id);
 view.basis[0].sha=tag;assert.ok((await checkSharedKnowledgeAt(root,view,head)).failures.some(s=>s.startsWith('basis:')));
 const p={...project,engines:[{id:'e',name:'Research',repo,root,entry:'',candidateBranch:''}]};
 assert.equal(await localCommittedAsset(p,repo,head,'alias.md',100),undefined);
 assert.equal((await localCommittedAsset(p,repo,head,'docs/README.md',100))?.toString(),'original');
});

test('engineering and asset consumers read exact blobs, not replacement refs, link payloads or damaged objects',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-fixed-blob-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const run=async (...args:string[])=>(await git(root,args)).toString('utf8').trim();
 await run('init','-b','main');await run('config','user.name','Tester');await run('config','user.email','tester@example.invalid');await run('config','commit.gpgsign','false');await run('config','core.autocrlf','false');await run('config','gc.auto','0');
 await run('remote','add','origin','https://github.com/owner/research.git');
 const file=path.join(root,'source.c');await fs.writeFile(file,'original\n');await run('add','source.c');
 await fs.writeFile(path.join(root,'link-target'),'source.c');const link=await run('hash-object','-w','link-target');
 await run('update-index','--add','--cacheinfo','120000,'+link+',alias.c');
 await run('commit','-m','original');const sha=await run('rev-parse','HEAD'),blob=await run('rev-parse',sha+':source.c');
 await run('update-ref','refs/pais/candidates/main',sha);
 await fs.writeFile(file,'modified\n');const replacement=await run('hash-object','-w','source.c');
 await run('update-ref','refs/replace/'+blob,replacement);
 const engine={id:'e',name:'Research',repo:'owner/research',root,entry:'',candidateBranch:'main'};
 const p={...project,engines:[engine]};
 for(const version of ['head','candidate'] as const){
  assert.equal((await versionSource(engine,'source.c',version)).text,'original\n');
  await assert.rejects(versionSource(engine,'alias.c',version),/不是普通文件/);
 }
 assert.equal((await versionSource(engine,'source.c','working')).text,'modified\n');
 assert.equal((await localCommittedAsset(p,engine.repo,sha,'source.c',100))?.toString(),'original\n');
 assert.equal(await localCommittedAsset(p,engine.repo,sha,'alias.c',100),undefined);
 assert.equal(await run('rev-parse','refs/replace/'+blob),replacement);
 await run('update-ref','-d','refs/replace/'+blob);
 // Simulate a same-size damaged loose object in this disposable repository only.
 const object=path.join(root,'.git','objects',blob.slice(0,2),blob.slice(2));
 await fs.chmod(object,0o600);await fs.writeFile(object,deflateSync(Buffer.from('blob 9\0modified\n')));
 assert.equal(await run('cat-file','blob',blob),'modified');
 await assert.rejects(versionSource(engine,'source.c','head'),/字节与固定版本不一致/);
 assert.equal(await localCommittedAsset(p,engine.repo,sha,'source.c',100),undefined);
 assert.equal(await fs.readFile(file,'utf8'),'modified\n');
 assert.equal(await run('rev-parse','HEAD'),sha);
});
