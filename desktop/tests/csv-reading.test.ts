import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCsv,filteredRows} from '../src/shared/csv-reading.ts';
test('CSV preserves quotes, physical lines, empty cells and multiline original text',()=>{
 const r=parseCsv('name,value,remark\r\nA,2,"x,y"\r\nB,,"a""b\r\nc"\r\n');
 assert.deepEqual(r.rows.map(x=>x.cells),[['name','value','remark'],['A','2','x,y'],['B','','a"b\r\nc']]);
 assert.equal(r.rows[2].line,3);assert.equal(r.rows[2].endLine,4);assert.equal(r.rows[2].raw,'B,,"a""b\r\nc"');
 assert.equal(r.error,undefined);
 assert.deepEqual(parseCsv('a;=SUM(1);', ';').rows[0].cells,['a','=SUM(1)','']);
});
test('malformed and oversized records never silently produce a complete table',()=>{
 assert.ok(parseCsv('a,"unfinished').error);
 assert.ok(parseCsv('"a"x,b').error);
 assert.ok(parseCsv('a,b,c',',',{rows:10,columns:2,cells:20}).truncated);
 assert.ok(parseCsv('a\nb',',',{rows:1,columns:2,cells:20}).truncated);
 assert.equal(parseCsv('a\n',',',{rows:1,columns:2,cells:20}).truncated,false);
});
test('filter and sort retain source row identity without modifying original order',()=>{
 const r=parseCsv('x,10\nx,2\ny,3').rows;
 assert.deepEqual(filteredRows(r,'x',{column:1,descending:false}).map(x=>x.line),[2,1]);
 assert.deepEqual(r.map(x=>x.line),[1,2,3]);
});
