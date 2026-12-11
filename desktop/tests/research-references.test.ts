import test from 'node:test';
import assert from 'node:assert/strict';
import {parseResearchReferences,appendReferences,notesReferencing} from '../src/shared/research-references.ts';
const a={route:'engine-file:fw:'+encodeURIComponent('src/中文.c'),revision:'a'.repeat(64),location:'src/中文.c : 12',quote:'Gpio_Init();',title:'中文.c'};
test('references accept exact local and fixed remote origins, reject traversal and false version identity',()=>{
 assert.deepEqual(parseResearchReferences([a]),[a]);
 const remote={...a,route:'source:file:'+'b'.repeat(40)+':docs%2Fspec.md',revision:'b'.repeat(40)};
 assert.deepEqual(parseResearchReferences([remote]),[remote]);
 for(const v of [{...a,revision:'current'},{...a,route:'engine-file:fw:..%2Fsecret.c'},{...a,route:'engine-file:fw:.git%2Fconfig'},{...remote,revision:'c'.repeat(40)},{...a,route:'item:x',revision:'2026-02-30T00:00:00.000Z'}])assert.throws(()=>parseResearchReferences([v]));
 assert.deepEqual(parseResearchReferences(undefined),[]);
});
test('separate excerpts from the same original stay distinct and backlink once per note',()=>{
 const b={...a,location:'src/中文.c : 30',quote:'Gpio_Write();'};
 assert.deepEqual(appendReferences([a],[a,b]),[a,b]);
 assert.throws(()=>parseResearchReferences([a,a]));
 const notes=[{id:'one',references:[a,b]},{id:'two',references:[b]},{id:'unrelated'}];
 assert.deepEqual(notesReferencing(notes,a.route).map(n=>n.id),['one','two']);
});
