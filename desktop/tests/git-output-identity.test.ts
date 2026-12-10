import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectGitObject,projectPinnedAsset} from '../src/shared/asset-format.ts';
const scope={repo:'owner/management',engines:[],repositories:[{repo:'owner/outputs'}]};
const sha='a'.repeat(40),url='https://github.com/owner/outputs/';
test('binary deliverables retain Git identity without becoming previewable',()=>{
 const link=url+'blob/'+sha+'/release/app.zip';
 assert.deepEqual(projectGitObject(link,scope),{repo:'owner/outputs',sha,kind:'file',path:'release/app.zip'});
 assert.equal(projectPinnedAsset(link,scope),null);
});
test('exact project directories and whole versions can be browsed without assuming a file format',()=>{
 assert.deepEqual(projectGitObject(url+'tree/'+sha+'/papers/%E7%A0%94%E7%A9%B6',scope),{repo:'owner/outputs',sha,kind:'directory',path:'papers/研究'});
 assert.deepEqual(projectGitObject(url+'tree/'+sha,scope),{repo:'owner/outputs',sha,kind:'directory',path:''});
 assert.deepEqual(projectGitObject(url+'commit/'+sha,scope),{repo:'owner/outputs',sha,kind:'commit',path:''});
 assert.equal(projectGitObject(url+'tree/main',scope),null);
 assert.equal(projectGitObject(url+'blob/'+sha+'/%2Fetc',scope),null);
 assert.equal(projectGitObject('https://github.com/owner/unrelated/commit/'+sha,scope),null);
 assert.equal(projectGitObject('https://example.com/owner/outputs/commit/'+sha,scope),null);
 assert.equal(projectGitObject(url+'commit/'+sha+'/extra',scope),null);
});
