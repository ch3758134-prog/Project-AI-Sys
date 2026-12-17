import {test} from 'node:test';
import assert from 'node:assert/strict';
import {objectRoute,hasObject,parseWorkLinks,changeWorkLinks,linksAt,linksFor,stageWorkLinks,recoverWorkLinks} from '../src/shared/work-context.ts';
import type {Workspace} from '../src/shared/workspace.ts';
import type {State} from '../src/shared/management.ts';
const state={works:[{id:'w1'},{id:'w2'}]} as State;
const fixture=()=>({schema:1,projectId:'p',description:'',archived:false,items:[{id:'area1',kind:'area'},{id:'doc1',kind:'knowledge'}]} as Workspace);
const route='source:file:'+'a'.repeat(40)+':'+encodeURIComponent('docs/资料.md');
test('old workspace has no invented links; local relation does not mutate formal state',()=>{
 const d=fixture(),before=JSON.stringify(state);assert.deepEqual(parseWorkLinks(d.workLinks),[]);
 d.workLinks=changeWorkLinks(d,state,'',{kind:'attach',link:{workId:'w1',route:'area:area1'}});
 assert.equal(linksAt(d,'area:area1')[0].workId,'w1');assert.equal(linksFor(d,'w1').length,1);assert.equal(JSON.stringify(state),before);
});
test('one work can reference multiple objects and detach one independently',()=>{
 const d=fixture();for(const r of ['area:area1','item:doc1',route])d.workLinks=changeWorkLinks(d,state,'a/b',{kind:'attach',link:{workId:'w1',route:r}});
 assert.ok(d.workLinks);assert.equal(d.workLinks.length,3);d.workLinks=changeWorkLinks(d,state,'a/b',{kind:'detach',workId:'w1',route:'item:doc1'});assert.equal(d.workLinks.length,2);
});
test('preserves previous exact quote when linking same object again',()=>{
 const d=fixture(),link={workId:'w1',route,revision:'a'.repeat(40),location:'第 1 页',quote:'原文'};
 d.workLinks=changeWorkLinks(d,state,'a/b',{kind:'attach',link});d.workLinks=changeWorkLinks(d,state,'a/b',{kind:'attach',link:{workId:'w1',route}});
 assert.deepEqual(d.workLinks,[link]);assert.throws(()=>changeWorkLinks(d,state,'a/b',{kind:'attach',link:{...link,quote:'另一段'}}));assert.deepEqual(d.workLinks,[link]);
});
test('rejects nonexistent work, object and remote source in pure local project',()=>{
 const d=fixture();for(const l of [{workId:'missing',route:'item:doc1'},{workId:'w1',route:'area:missing'},{workId:'w1',route}])assert.throws(()=>changeWorkLinks(d,state,'',{kind:'attach',link:l}));
});
test('fixed-version paths reject traversal, repository internals and duplicate records',()=>{
 assert.equal(objectRoute(route),route);for(const name of ['../x','docs/../x','.git/config','C:/x','a\\b','/x','x//y'])assert.throws(()=>objectRoute('source:file:'+'a'.repeat(40)+':'+encodeURIComponent(name)));
 assert.throws(()=>parseWorkLinks([{workId:'w1',route},{workId:'w1',route}]));assert.throws(()=>parseWorkLinks([{workId:'w1',route,quote:'x'.repeat(4001)}]));
});
test('engineering links require a registered engineering identity and contained relative path',()=>{
 const d=fixture(),r='engine-file:e1:'+encodeURIComponent('src/main.c');assert.equal(objectRoute(r),r);
 assert.throws(()=>changeWorkLinks(d,state,'',{kind:'attach',link:{workId:'w1',route:r}},['e2']));
 assert.equal(changeWorkLinks(d,state,'',{kind:'attach',link:{workId:'w1',route:r}},['e1']).length,1);
 assert.throws(()=>objectRoute('engine-file:e1:'+encodeURIComponent('../secret')));
});

test('unconfirmed creation retains private selection and only exact work ID promotes it',()=>{
 const d=fixture(),link={route:'item:doc1',revision:'r1',location:'L3',quote:'原文'};
 d.pendingWorkLinks=stageWorkLinks(d,'event-new',[link],'');
 const waiting=recoverWorkLinks(d,state,'');assert.equal(waiting.changed,false);assert.deepEqual(waiting.pendingWorkLinks,[{...link,workId:'event-new'}]);
 const confirmed={works:[{id:'event-new'}]} as State;
 const recovered=recoverWorkLinks(d,confirmed,'');assert.equal(recovered.changed,true);assert.deepEqual(recovered.workLinks,[{...link,workId:'event-new'}]);assert.deepEqual(recovered.pendingWorkLinks,[]);
 assert.equal(recoverWorkLinks({...d,...recovered},confirmed,'').changed,false);
});
test('failed object lookup retains entire event group including exact quote',()=>{
 const d=fixture();d.pendingWorkLinks=stageWorkLinks(d,'w1',[{route:'item:doc1',quote:'private'},{route:'area:area1'}],'');
 d.items=d.items.filter(x=>x.id!=='area1');
 const recovered=recoverWorkLinks(d,state,'');assert.deepEqual(recovered.workLinks,[]);assert.equal(recovered.pendingWorkLinks.length,2);assert.equal(recovered.changed,false);
 assert.throws(()=>stageWorkLinks(d,'w2',[{route:'area:missing'}],''));
});

test('cross-repository work links require actual project registration',()=>{
 const route='source:repo:owner%2Fresearch:'+'a'.repeat(40)+':README.md';
 const data={} as Parameters<typeof hasObject>[0];
 assert.equal(hasObject(data,route,'owner/management',[],['owner/research']),true);
 assert.equal(hasObject(data,route,'owner/management',[],['owner/else']),false);
});


test('automatic promotion never replaces existing evidence or resolves cancelled work',()=>{
 const d=fixture(),old={workId:'w1',route:'item:doc1',revision:'r1'},pending={...old,revision:'r2'};
 d.workLinks=[old];d.pendingWorkLinks=[pending,{workId:'w1',route:'area:area1'}];
 const before=JSON.stringify(d),r=recoverWorkLinks(d,state,'');
 assert.deepEqual(r.workLinks,[old]);assert.deepEqual(r.pendingWorkLinks,d.pendingWorkLinks);assert.equal(r.changed,false);assert.equal(JSON.stringify(d),before);
 const cancelled={works:[{id:'w1',state:'cancelled'}]} as State;
 assert.equal(recoverWorkLinks({...d,workLinks:[]},cancelled,'').changed,false);
 const same={...d,pendingWorkLinks:[old]};const settled=recoverWorkLinks(same,state,'');assert.deepEqual(settled.workLinks,[old]);assert.deepEqual(settled.pendingWorkLinks,[]);
});
