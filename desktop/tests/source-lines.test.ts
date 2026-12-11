import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceBlock,locateSourceBlock,markSourceLines} from '../src/shared/source-lines.ts';
test('actual source blocks prefer the most specific matching range and handle gaps',()=>{
 const ranges=[{start:1,end:10},{start:3,end:4},{start:12,end:12}];
 assert.equal(locateSourceBlock(ranges,3),1);
 assert.equal(locateSourceBlock(ranges,12),2);
 assert.equal(locateSourceBlock(ranges,11),2);
 assert.equal(locateSourceBlock(ranges,0),-1);
 assert.equal(locateSourceBlock([],3),-1);
 assert.equal(sourceBlock('2','4')?.end,4);
 assert.equal(sourceBlock(undefined,3),undefined);
});
test('mapping annotates actual positioned parser nodes but not generated nodes',()=>{
 const tree={children:[{type:'element',tagName:'p',position:{start:{line:2},end:{line:3}},properties:{}},{type:'element',tagName:'p',properties:{}}]};
 markSourceLines()(tree);
 assert.deepEqual(tree.children[0].properties,{'data-source-start':2,'data-source-end':3});
 assert.deepEqual(tree.children[1].properties,{});
});
