import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileTreeVisible,tabLabels} from '../src/shared/reading-presentation.ts';
test('compact file tree is opt-in and preserves the selected original and its ancestors',()=>{
 assert.equal(fileTreeVisible('.github','',false),true);
 assert.equal(fileTreeVisible('.github','',true),false);
 assert.equal(fileTreeVisible('src/build','',true),false);
 assert.equal(fileTreeVisible('src/build','src/build/report.md',true),true);
 assert.equal(fileTreeVisible('src/build/report.md','src/build/report.md',true),true);
 assert.equal(fileTreeVisible('src/source','',true),true);
});
test('reading labels distinguish identical names across paths and revisions without changing route identity',()=>{
 const rows=[{route:'a',name:'README.md',context:'docs'},{route:'b',name:'README.md',context:'hardware'},{route:'c',name:'README.md',context:'docs',revision:'abc'},{route:'d',name:'main.c',context:'src'}];
 assert.deepEqual(tabLabels(rows),{a:'README.md · docs',b:'README.md · hardware',c:'README.md · docs · abc',d:'main.c'});
 const labels=tabLabels([{route:'a',name:'README',context:''},{route:'b',name:'README',context:''}]);assert.notEqual(labels.a,labels.b);
});
