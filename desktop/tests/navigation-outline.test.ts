import test from 'node:test';
import assert from 'node:assert/strict';
import {navigationOutline} from '../src/shared/file-outline.ts';

test('navigation tree omits file root, retains nested symbols and uses name span',()=>{
 const tree={text:'<global>',kind:'script',spans:[{start:0}],childItems:[
  {text:'outer',kind:'module',spans:[{start:0}],nameSpan:{start:10},childItems:[
   {text:'method',kind:'method',spans:[{start:30}]},
   {text:'method',kind:'method',spans:[{start:30}]}
  ]},
  {text:'before',kind:'function',spans:[{start:0}]},
  {text:'outside',kind:'function',spans:[{start:100}]}
 ]};
 const result=navigationOutline(tree,n=>Math.floor(n/10)+1,50);
 assert.deepEqual(result,{symbols:[
  {name:'before',kind:'function',line:1},
  {name:'outer',kind:'module',line:2},
  {name:'method',kind:'method',line:4}
 ],limited:false});
 assert.equal(navigationOutline(tree,n=>n+1,50,1).limited,true);
 assert.deepEqual(navigationOutline(undefined,n=>n+1,50),{symbols:[],limited:false});
});
