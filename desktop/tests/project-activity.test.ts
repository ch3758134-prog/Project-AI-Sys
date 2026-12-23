import {test} from 'node:test';
import assert from 'node:assert/strict';
import {remoteActivityTargets,isExactCommit} from '../src/shared/project-activity.ts';
test('remote activity includes multiple explicitly registered refs in one repository without confusing same branch names across repositories',()=>{
 const targets=remoteActivityTargets({repo:'Owner/Manage',managementRef:'management',remoteEngines:[{name:'重复',branch:'management'},{name:'文稿',branch:'paper'}],repositories:[{repo:'Owner/Manage',name:'集成主线',branch:'main'},{repo:'Owner/Research',name:'研究',branch:'main'},{repo:'owner/other',name:'未指定',branch:''}]});
 assert.deepEqual(targets.map(r=>[r.repo,r.branch]),[['owner/manage','management'],['owner/manage','paper'],['owner/manage','main'],['owner/research','main']]);
});
test('ordinary remote-only project has an activity target, and versions must be exact',()=>{
 assert.equal(remoteActivityTargets({repo:'owner/paper',managementRef:'draft',remoteEngines:[]}).length,1);
 assert.equal(remoteActivityTargets({repo:'',managementRef:'',remoteEngines:[]}).length,0);
 assert.equal(isExactCommit('a'.repeat(40)),true);assert.equal(isExactCommit('main'),false);
});
