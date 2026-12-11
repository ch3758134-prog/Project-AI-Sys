import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GitHubRead} from '../src/main/github-read.ts';
import {remoteRepositoryCommit,remoteRepositoryHistory} from '../src/main/remote-repository.ts';
const first='a'.repeat(40),parent='b'.repeat(40);
const commit={sha:first,parents:[{sha:parent}],commit:{author:{name:'AI',date:'2026-12-10T00:00:00Z'},message:'Research revised\n\nEvidence details'}};
test('remote history pages use a pinned commit, not a moving branch',async()=>{
 const seen:string[]=[];const read=new GitHubRead('owner/research',async(input)=>{seen.push(String(input));return Response.json([commit]);});
 const result=await remoteRepositoryHistory(read,first,1);assert.deepEqual(result.commits,[{sha:first,parents:[parent],author:'AI',date:'2026-12-10T00:00:00Z',subject:'Research revised'}]);assert.equal(result.more,false);
 assert.match(seen[0],new RegExp('sha='+first));assert.match(seen[0],/page=1/);
 await assert.rejects(remoteRepositoryHistory(read,'main'));await assert.rejects(remoteRepositoryHistory(read,first,0));
 await assert.rejects(remoteRepositoryHistory(new GitHubRead('owner/research',async()=>Response.json([{...commit,sha:parent}])),first));
});
test('remote change review preserves exact commit and both renamed paths, bounds and flags omitted patches',async()=>{
 const files=[{filename:'研究.md',previous_filename:'old.md',status:'renamed',additions:2,deletions:1,patch:'-old\n+new'},{filename:'picture.png',status:'added',additions:0,deletions:0},{filename:'../escape.md',status:'modified',patch:'x'.repeat(100001)}];
 const seen:string[]=[];const read=new GitHubRead('owner/research',async(input)=>{seen.push(String(input));return Response.json({...commit,files});});
 const result=await remoteRepositoryCommit(read,first,1);assert.equal(result.commit.sha,first);assert.equal(result.files[0].previousPath,'old.md');assert.equal(result.files[0].patch,'-old\n+new');assert.equal(result.files[1].patch,undefined);assert.equal(result.files[2].openable,false);assert.equal(result.files[2].patch?.length,100000);assert.equal(result.files[2].patchLimited,true);assert.match(seen[0],new RegExp('/commits/'+first));
 await assert.rejects(remoteRepositoryCommit(new GitHubRead('owner/research',async()=>Response.json({...commit,sha:parent,files})),first));
});
