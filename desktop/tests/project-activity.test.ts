import {test} from 'node:test';
import assert from 'node:assert/strict';
import {remoteActivityTargets,isExactCommit} from '../src/shared/project-activity.ts';
test('remote activity includes explicitly registered branches without confusing same branch names in different repositories',()=>{
 const targets=remoteActivityTargets({repo:'Owner/Manage',managementRef:'main',remoteEngines:[{name:'重复',branch:'main'},{name:'文稿',branch:'paper'}],repositories:[{repo:'Owner/Research',name:'研究',branch:'main'},{repo:'owner/other',name:'未指定',branch:''}]});
 assert.deepEqual(targets.map(r=>[r.repo,r.branch]),[['owner/manage','main'],['owner/manage','paper'],['owner/research','main']]);
});
test('ordinary remote-only project has an activity target, and versions must be exact',()=>{
 assert.equal(remoteActivityTargets({repo:'owner/paper',managementRef:'draft',remoteEngines:[]}).length,1);
 assert.equal(remoteActivityTargets({repo:'',managementRef:'',remoteEngines:[]}).length,0);
 assert.equal(isExactCommit('a'.repeat(40)),true);assert.equal(isExactCommit('main'),false);
});
