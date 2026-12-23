import {test} from 'node:test';
import assert from 'node:assert/strict';
import {editOutputs,initialOutputView} from '../src/shared/output-edit.ts';
const sha='a'.repeat(40),scope={name:'Research',repo:'owner/project',managementRef:'main',engines:[]};
const view={schema:'project-ai-sys/project-view/1',project:'Research',repo:scope.repo,managementRef:'main',asOf:'2026-12-10T00:00:00Z',goal:'actual goal',summary:'actual summary',basis:[{ref:'main',sha}],sources:[{id:'paper',title:'Paper',url:'https://github.com/owner/project/blob/'+sha+'/paper.md',extra:'preserve'}],topics:[],actions:[],changes:[],extension:{preserve:true}};
const ids=()=>{let i=0;return()=> 'new-'+(++i);};
test('editing outputs retains the recognition timestamp, all prior evidence and raw extensions',()=>{
 const result=editOutputs(view,scope,{kind:'put',title:'Report',description:'real asset',sources:['paper'],newSources:[{title:'Archive',url:'https://github.com/owner/project/blob/'+sha+'/report.zip'}]},ids());
 assert.equal(result.value.asOf,view.asOf);assert.equal(result.value.summary,view.summary);
 assert.deepEqual(result.raw.extension,view.extension);assert.deepEqual((result.raw.sources as unknown[])[0],view.sources[0]);
 assert.equal(result.value.outputs?.[0].sources.length,2);
 const removed=editOutputs(result.raw,scope,{kind:'remove',id:result.value.outputs![0].id},ids());
 assert.deepEqual(removed.value.outputs,[]);assert.equal(removed.value.sources.length,2);
});
test('refuse moving branch links, foreign repositories and missing source IDs',()=>{
 const cmd={kind:'put' as const,title:'Report',description:'',sources:[],newSources:[{title:'Archive',url:'https://github.com/owner/project/blob/main/report.zip'}]};
 assert.throws(()=>editOutputs(view,scope,cmd,ids()));
 assert.throws(()=>editOutputs(view,scope,{...cmd,newSources:[{title:'foreign',url:'https://github.com/other/repo/commit/'+sha}]},ids()));
 assert.throws(()=>editOutputs(view,scope,{...cmd,newSources:[],sources:['missing']},ids()));
});

test('unrelated output extensions and source definitions survive a targeted edit',()=>{
 const raw={...view,outputs:[{id:'one',title:'One',description:'',sources:['paper'],extra:'keep'},{id:'two',title:'Two',description:'',sources:['paper'],custom:3}]};
 const updated=editOutputs(raw,scope,{kind:'put',id:'one',title:'Changed',description:'',sources:['paper'],newSources:[]},ids());
 assert.equal((updated.raw.outputs as Record<string,unknown>[])[0].extra,'keep');
 assert.deepEqual((updated.raw.outputs as unknown[])[1],raw.outputs[1]);
});

test('editing an output retains its fixed comparison only while both pinned source refs remain selected',()=>{
 const baseSha='b'.repeat(40),headSha='c'.repeat(40),baseSource='base',headSource='head';
 const raw={...view,sources:[...view.sources,{id:baseSource,title:'Earlier',url:`https://github.com/owner/project/commit/${baseSha}`},{id:headSource,title:'Current',url:`https://github.com/owner/project/commit/${headSha}`}],outputs:[{id:'one',title:'One',description:'',sources:[baseSource,headSource],comparison:{baseSource,headSource}}]};
 const kept=editOutputs(raw,scope,{kind:'put',id:'one',title:'One revised',description:'same fixed pair',sources:[baseSource,headSource],newSources:[]},ids());
 assert.deepEqual(kept.value.outputs?.[0].comparison,{baseSource,headSource});
 assert.deepEqual((kept.raw.outputs as Record<string,unknown>[])[0].comparison,{baseSource,headSource});
 const cleared=editOutputs(raw,scope,{kind:'put',id:'one',title:'One revised',description:'base removed',sources:[headSource],newSources:[]},ids());
 assert.equal(cleared.value.outputs?.[0].comparison,undefined);
 assert.equal(Object.hasOwn((cleared.raw.outputs as Record<string,unknown>[])[0],'comparison'),false);
});

test('initial output registration does not fabricate project knowledge or acceptance',()=>{
 const v=initialOutputView(scope,'2026-12-10T00:00:00Z',sha);
 assert.deepEqual(v.topics,[]);assert.deepEqual(v.actions,[]);assert.deepEqual(v.changes,[]);assert.deepEqual(v.outputs,[]);
 assert.equal(v.basis[0].sha,sha);assert.match(v.summary,/尚未整理/);
 assert.throws(()=>initialOutputView(scope,'2026-12-10T00:00:00Z','main'));
});
