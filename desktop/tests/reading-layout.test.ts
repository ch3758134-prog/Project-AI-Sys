import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sidebarFor,rememberTab,visibleTabs,nextAfterClose,paneRatio,spaceTabs,resumeSpace,spaceHome} from '../src/shared/reading-layout.ts';
test('reading picks an appropriate sidebar and keeps project management separate',()=>{
 assert.equal(sidebarFor('engine-file:e1:main.c',true),'files');
 assert.equal(sidebarFor('item:doc',true),'resources');
 assert.equal(sidebarFor('source:file:abc',true),'resources');
 assert.equal(sidebarFor('works',false),'project');
});
test('opened files remain available across navigation; fixed files are distinct and missing files hidden',()=>{
 const tabs=rememberTab(rememberTab([],'a'),'b');
 assert.deepEqual(rememberTab(tabs,'a'),['a','b']);
 assert.deepEqual(visibleTabs(['a','missing'],tabs,'c',true,r=>r!=='missing'),['a','b','c']);
 assert.deepEqual(visibleTabs([],tabs,'home',false,()=>true),['a','b']);
 assert.deepEqual(rememberTab(['a','b'],'c',2),['b','c']);
});
test('closing returns to adjacent open file and split size stays within limits',()=>{
 assert.equal(nextAfterClose(['a','b','c'],'b'),'a');
 assert.equal(nextAfterClose(['a','b'],'a'),'b');
 assert.equal(nextAfterClose(['a'],'a'),undefined);
 assert.equal(nextAfterClose(['a'],'unknown'),undefined);
 assert.equal(paneRatio(90),75);assert.equal(paneRatio(10),25);assert.equal(paneRatio(NaN),50);
});

test('space root and document share a navigation mode, without mixing unrelated tabs',()=>{
 assert.equal(sidebarFor('engineering',false),'files');
 assert.equal(sidebarFor('resources',false),'resources');
 const doc=(r:string)=>r.startsWith('item:')||r.startsWith('engine-file:');
 const routes=['plan','engine-file:a:x.c','item:a','engine-file:a:y.c'];
 assert.deepEqual(spaceTabs(routes,'files',doc),['engine-file:a:x.c','engine-file:a:y.c']);
 assert.deepEqual(spaceTabs(routes,'project',doc),['plan']);
 assert.deepEqual(spaceTabs(routes,'resources',doc),['item:a']);
 const saved={route:'engine-file:a:x.c',scope:'',position:{location:'x.c : 12'}};
 assert.equal(resumeSpace('files',saved,()=>true,doc),saved);
 assert.equal(resumeSpace('project',saved,()=>true,doc),undefined);
 assert.equal(resumeSpace('files',saved,()=>false,doc),undefined);
 assert.equal(spaceHome.resources,'resources');
});

test('native Git workspace is independent of document and management routing',()=>{
 assert.equal(sidebarFor('git',false),'git');assert.equal(spaceHome.git,'git');assert.equal(sidebarFor('engine-file:e:README.md',true),'files');
 const saved={route:'git',scope:''};assert.equal(resumeSpace('git',saved,()=>true,()=>false),saved);assert.equal(resumeSpace('project',saved,()=>true,()=>false),undefined);
});
