import {test} from 'node:test';
import assert from 'node:assert/strict';
import {patchRows} from '../src/shared/patch-rows.ts';
test('unified diff rows preserve exact text and old/new line numbers across hunks',()=>{
 const p=['diff --git a/a b/a','--- a/a','+++ b/a','@@ -9,3 +20,3 @@',' before','--- code','+++ code',' after','\\ No newline at end of file','@@ -100,0 +101,1 @@','+added',''].join('\n');
 const r=patchRows(p);
 assert.deepEqual(r.map(x=>[x.kind,x.oldLine,x.newLine]),[
 ['metadata',undefined,undefined],['metadata',undefined,undefined],['metadata',undefined,undefined],['hunk',undefined,undefined],
 ['context',9,20],['remove',10,undefined],['add',undefined,21],['context',11,22],['metadata',undefined,undefined],
 ['hunk',undefined,undefined],['add',undefined,101]]);
 assert.equal(r[5].text,'--- code');assert.equal(r[6].text,'+++ code');assert.equal(r[8].text,'\\ No newline at end of file');
});
test('binary, truncated or combined diff metadata do not invent numbers',()=>{
 const p='Binary files differ\n@@@ -1,1 -2,1 +3,1 @@@\n+text\n@@ -4 +5 @@\n-only\n+new\n+outside';
 const r=patchRows(p);
 assert.deepEqual(r.map(x=>[x.kind,x.oldLine,x.newLine]),[['metadata',undefined,undefined],['metadata',undefined,undefined],['metadata',undefined,undefined],['hunk',undefined,undefined],['remove',4,undefined],['add',undefined,5],['metadata',undefined,undefined]]);
});
