import {test} from 'node:test';
import assert from 'node:assert/strict';
import {requireConfirmedView,settlePendingLinks} from '../src/shared/pending-context.ts';
import type {Workspace} from '../src/shared/workspace.ts';
import type {State} from '../src/shared/management.ts';
const link={workId:'old',route:'item:doc',revision:'v1',location:'L3',quote:'原文'};
const fixture=()=>({schema:1,projectId:'p',description:'',archived:false,items:[{id:'doc',kind:'knowledge'}],pendingWorkLinks:[link,{...link,workId:'other'}]} as Workspace);
const state={works:[{id:'new',state:'active'}]} as State;
test('unknown or outstanding remote writes must not be resolved',()=>{
    for(const v of [{state:'failed',journal:{}},{state:'available',journal:{},pending:{}},{state:'available'},{state:'missing'}])assert.throws(()=>requireConfirmedView(v));
    assert.doesNotThrow(()=>requireConfirmedView({state:'available',journal:{}}));
});
test('explicit reassociation preserves exact excerpt and leaves unrelated pending records',()=>{
    const d=fixture(),before=JSON.stringify(d),r=settlePendingLinks(d,state,'',{kind:'attach',workId:'old',target:'new'});
    assert.deepEqual(r.workLinks,[{...link,workId:'new'}]);assert.deepEqual(r.pendingWorkLinks,[{...link,workId:'other'}]);assert.equal(JSON.stringify(d),before);
});
test('existing original work cannot be redirected to another work',()=>{
    const s={works:[...state.works,{id:'old',state:'active'}]} as State;
    assert.throws(()=>settlePendingLinks(fixture(),s,'',{kind:'attach',workId:'old',target:'new'}),/已经存在/);
    const r=settlePendingLinks(fixture(),s,'',{kind:'attach',workId:'old',target:'old'});assert.deepEqual(r.workLinks,[link]);
});
test('missing object can be preserved as an exact local note, without phantom work',()=>{
    const d=fixture();d.items=[];
    assert.throws(()=>settlePendingLinks(d,state,'',{kind:'attach',workId:'old',target:'new'}));
    const r=settlePendingLinks(d,state,'',{kind:'note',workId:'old'});
    assert.equal(r.originalWork,undefined);assert.ok(r.note?.includes('原文'));assert.deepEqual(JSON.parse(r.note!.split('```json\n')[1].split('\n```')[0]),[link]);assert.equal(r.pendingWorkLinks.length,1);
});
test('different prior evidence, missing work and cancellation cannot be overwritten',()=>{
    const d=fixture();d.workLinks=[{...link,workId:'new',revision:'v2'}];const before=JSON.stringify(d);
    assert.throws(()=>settlePendingLinks(d,state,'',{kind:'attach',workId:'old',target:'new'}),/不同版本/);
    assert.equal(JSON.stringify(d),before);assert.throws(()=>settlePendingLinks(d,state,'',{kind:'attach',workId:'old',target:'none'}));
    assert.throws(()=>settlePendingLinks(d,{works:[{id:'new',state:'cancelled'}]} as State,'',{kind:'attach',workId:'old',target:'new'}));
});
