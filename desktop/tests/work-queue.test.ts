import {test} from 'node:test';
import assert from 'node:assert/strict';
import {workQueue,chooseWorkDetail} from '../src/shared/work-queue.ts';
const rows=[{id:'a',title:'CAN',requirements:'驱动',expected:'代码',responsible:'FW',state:'active',accepted:false},{id:'b',title:'验证',requirements:'',expected:'日志',responsible:'FW',state:'submitted',accepted:false},{id:'c',title:'已接受',requirements:'',expected:'',responsible:'QA',state:'accepted',accepted:true},{id:'d',title:'需复核',requirements:'',expected:'',responsible:'QA',state:'accepted',accepted:false},{id:'e',title:'等待',requirements:'',expected:'',responsible:'FW',state:'blocked',accepted:false}];
test('queue keeps invalidated acceptance actionable and preserves priority order',()=>{
 assert.deepEqual(workQueue(rows,'open','',''),['a','b','d','e']);
 assert.deepEqual(workQueue(rows,'review','',''),['b','d']);
 assert.deepEqual(workQueue(rows,'done','',''),['c']);
 assert.deepEqual(workQueue(rows,'waiting','',''),['e']);
});
test('scope, search and role are intersected; explicit detail remains reachable',()=>{
 assert.deepEqual(workQueue(rows,'all',' can ','FW',new Set(['a','b'])),['a']);
 assert.deepEqual(workQueue(rows,'all','','QA',new Set(['a','b'])),[]);
 assert.equal(chooseWorkDetail(['b','d'],'c'),'c');
 assert.equal(chooseWorkDetail(['b','d']),'b');
 assert.equal(chooseWorkDetail([]),undefined);
});
