import test from 'node:test';
import assert from 'node:assert/strict';
import {pageScale,pageWindow,nearestPage} from '../src/shared/pdf-layout.ts';
test('nearby page window is bounded, including document endpoints',()=>{
 assert.deepEqual(pageWindow(1,1000),[1,2,3]);
 assert.deepEqual(pageWindow(500,1000),[498,499,500,501,502]);
 assert.deepEqual(pageWindow(1000,1000),[998,999,1000]);
 assert.deepEqual(pageWindow(1,0),[]);
});
test('fit and zoom use real aspect ratio and enforce per-canvas pixel budget',()=>{
 assert.equal(pageScale({width:600,height:800},true,632,2),1);
 const s=pageScale({width:6000,height:8000},false,0,3);
 assert.ok(s*s*6000*8000<=4000000.000001);
 assert.equal(pageScale({width:600,height:800},false,0,1.5),1.5);
});
test('current page tracks the reading edge rather than arbitrary scroll percentage',()=>{
 const rows=[{page:5,top:-100,bottom:350},{page:6,top:366,bottom:800}];
 assert.equal(nearestPage(80,rows),5);assert.equal(nearestPage(360,rows),6);assert.equal(nearestPage(500,rows),6);
});
