import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {searchEngineering} from '../src/main/engineering-search.ts';
test('real files: matching line, CR-only text, skipped unsupported and excluded folders',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-search-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 await fs.mkdir(path.join(dir,'build'));await fs.writeFile(path.join(dir,'build','generated.c'),'GPIO_Init');
 await fs.writeFile(path.join(dir,'main.c'),'first\rGPIO_Init();\rthird');
 await fs.writeFile(path.join(dir,'a.csv'),'name,value\nGPIO_Init,2');
 await fs.writeFile(path.join(dir,'image.png'),'GPIO_Init');
 await fs.writeFile(path.join(dir,'binary.c'),Buffer.from([0,1,2]));
 const s=await searchEngineering(dir,' GPIO_Init ');
 assert.deepEqual(s.results.map(x=>[x.path,x.line]),[['a.csv',2],['main.c',2]]);
 assert.equal(s.scanned,3);assert.equal(s.unreadable,1);assert.equal(s.excluded,1);assert.equal(s.unsupported,1);assert.deepEqual(s.limits,[]);
});
test('search reports actual truncation and keeps long-line matching context',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-search-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 await fs.writeFile(path.join(dir,'a.c'),'x'.repeat(900)+'needle\nneedle');
 const s=await searchEngineering(dir,'needle',{files:1,dirs:1,results:1});
 assert.equal(s.results.length,1);assert.match(s.results[0].text,/needle/);assert.deepEqual(s.limits,['命中数量上限']);
 const exact=await searchEngineering(dir,'needle',{files:1,dirs:1,results:2});assert.deepEqual(exact.limits,[]);
});
