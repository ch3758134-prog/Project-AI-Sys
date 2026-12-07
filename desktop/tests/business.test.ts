import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyWorkspace,newItem,validateItem,publicationMarker,publicationMatches} from '../src/shared/workspace.ts';
import type {Item} from '../src/shared/workspace.ts';
const record=(kind:Item['kind'],id:string,fields:Partial<Item>={}):Item=>({...newItem(kind),id,title:id,updated:'2026-12-07T00:00:00Z',...fields});
test('ordinary task needs only a title and can finish directly',()=>{
 const w=emptyWorkspace('local');validateItem({...newItem('work'),title:'阅读'},w);validateItem({...newItem('work'),title:'阅读',status:'已完成'},w);
});
test('explicit wait and acceptance require a reason and review respectively',()=>{
 const w=emptyWorkspace('local'),i={...newItem('work'),title:'研究',criteria:'核对原件'};
 assert.throws(()=>validateItem({...i,status:'等待'},w));validateItem({...i,status:'等待',next:'等待原件'},w);
 assert.throws(()=>validateItem({...i,status:'已完成'},w));validateItem({...i,status:'已完成',review:'已核对'},w);
});
test('hierarchy rejects cycles and cross-project references',()=>{
 const w=emptyWorkspace('local');w.items=[record('area','a'),record('area','b',{areaId:'a'})];
 assert.throws(()=>validateItem({...w.items[0],areaId:'b'},w));assert.throws(()=>validateItem({...newItem('work'),title:'task',areaId:'missing'},w));validateItem({...newItem('work'),title:'task',areaId:'b'},w);
});
test('issue linking requires explicit preparation and exposes ambiguity',()=>{
 const i=record('work','abc'), marker=publicationMarker(i.id),issues=[{number:1,body:'x'},{number:2,body:marker}];
 assert.deepEqual(publicationMatches(i,issues),[]);assert.deepEqual(publicationMatches({...i,publicationRequested:true},issues),[2]);assert.deepEqual(publicationMatches({...i,publicationRequested:true},[...issues,{number:3,body:marker}]),[2,3]);assert.deepEqual(publicationMatches({...i,publicationRequested:true,sourceKey:'remote'},issues),[]);
});
test('validation and delivery preserve exact-version evidence requirements',()=>{
 const w=emptyWorkspace('local');w.items=[record('validation','v',{status:'通过',version:'old',body:'log'})];assert.throws(()=>validateItem({...newItem('delivery'),title:'release',status:'已确认',version:'new',links:['v']},w));validateItem({...newItem('delivery'),title:'release',status:'已确认',version:'old',links:['v']},w);
});
