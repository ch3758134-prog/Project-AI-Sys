import {test} from 'node:test';
import assert from 'node:assert/strict';
import {commitGraph} from '../src/shared/commit-graph.ts';
test('linear history has one lane and preserves the off-page parent boundary',()=>{
 const graph=commitGraph([{sha:'c',parents:['b']},{sha:'b',parents:['a']}]);
 assert.equal(graph.width,1);assert.equal(graph.limited,false);
 assert.deepEqual(graph.rows.map(r=>[r.sha,r.lane,r.boundary]),[['c',0,false],['b',0,true]]);
 assert.deepEqual(graph.rows[0].edges,[{from:0,to:0,part:'lower'}]);
 assert.deepEqual(graph.rows[1].edges,[{from:0,to:0,part:'upper'},{from:0,to:0,part:'lower'}]);
});
test('a merge fans out to both actual parents and converges on their shared ancestor',()=>{
 const graph=commitGraph([{sha:'m',parents:['a','b']},{sha:'a',parents:['root']},{sha:'b',parents:['root']},{sha:'root',parents:[]}]);
 assert.equal(graph.width,2);
 assert.deepEqual(graph.rows[0].edges,[{from:0,to:0,part:'lower'},{from:0,to:1,part:'lower'}]);
 assert.equal(graph.rows[2].lane,1);
 assert.deepEqual(graph.rows[2].edges,[{from:1,to:1,part:'upper'},{from:0,to:0,part:'through'},{from:1,to:0,part:'lower'}]);
 assert.equal(graph.rows[3].edges.length,1);
 assert.equal(graph.rows.some(r=>r.boundary),false);
});
test('wide histories are explicitly limited instead of displaying false topology',()=>{
 assert.deepEqual(commitGraph([{sha:'m',parents:['a','b','c']}],2),{rows:[],width:0,limited:true});
});
