import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GitHubRead} from '../src/main/github-read.ts';
import {remoteSnapshot} from '../src/main/projects.ts';
import type {Project} from '../src/shared/types.ts';
const p:Project={id:'p',name:'Research',repo:'owner/research',managementRef:'study',index:'',engines:[],remoteEngines:[],receipts:[]};
const sha='a'.repeat(40),tree='b'.repeat(40);
function session(filesAvailable=true){
 const requests:string[]=[];
 const integrationSha='c'.repeat(40);
 const read=new GitHubRead(p.repo,async(input)=>{
  const url=new URL(String(input)),endpoint=url.pathname.replace('/repos/'+p.repo,'');requests.push(endpoint);
  if(endpoint==='/commits/study')return Response.json({sha});
  if(endpoint==='/commits/main')return Response.json({sha:integrationSha});
   if(endpoint==='/compare/'+sha+'...'+integrationSha)return Response.json({status:'ahead',base_commit:{sha},head_commit:{sha:integrationSha},merge_base_commit:{sha},ahead_by:2,behind_by:0});
  if(endpoint==='/git/commits/'+sha)return Response.json({tree:{sha:tree}});
  if(endpoint==='/git/trees/'+tree&&filesAvailable)return Response.json({tree:[{type:'blob',mode:'100644',path:'paper.md',size:20}],truncated:false});
  if(endpoint==='/issues')return new Response('',{status:403});
  return new Response('',{status:404});
 });
 return {read,requests};
}
test('an ordinary Git repository is a usable project even without management documents, index, or issue access',async()=>{
 const {read,requests}=session();const s=await remoteSnapshot(p,read);
 assert.equal(s.managementSha,sha);assert.equal(s.index,'');assert.equal(s.status,'');assert.equal(s.plan?.kind,'absent');assert.equal(s.projectView,undefined);
 assert.deepEqual(s.files,[{path:'paper.md',size:20}]);assert.equal(s.issueCoverage,'partial');
 assert.equal(requests.includes('/contents/'),false);assert.equal(s.errors.some(x=>x.startsWith('STATUS.md')),false);
});
test('a second branch of the management repository is sampled as its own exact ref',async()=>{
 const {read,requests}=session(),project={...p,repositories:[{repo:p.repo,name:'Integration baseline',branch:'main'}]};
 const snapshot=await remoteSnapshot(project,read);
 assert.deepEqual(snapshot.repositories,[{repo:p.repo,name:'Integration baseline',branch:'main',sha:'c'.repeat(40),comparison:{managementSha:sha,branchSha:'c'.repeat(40),mergeBaseSha:sha,status:'ahead',branchAhead:2,managementAhead:0}}]);
 assert.equal(requests.filter(x=>x==='/commits/main').length,1);
});
test('retain prior snapshot when neither project materials, issues nor directory could be read',async()=>{
 await assert.rejects(remoteSnapshot(p,session(false).read),/保留旧缓存/);
});
