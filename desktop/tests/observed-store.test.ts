import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {ObservedStore} from '../src/main/observed-store.ts';
import {searchObserved,parseObservedText,mergeObserved,observeText,emptyObserved} from '../src/shared/observed-text.ts';
const row={route:'engine-file:fw:src%2Fmain.c',revision:'a'.repeat(64),title:'main.c',path:'src/main.c',text:'GPIO_Init();',kind:'code' as const};
test('persist exact versions across restart without cross-project leakage',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-observed-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const store=new ObservedStore(dir);await store.add('p1',row);await store.add('p1',{...row,revision:'b'.repeat(64),text:'GPIO_Write();'});
 const reopened=new ObservedStore(dir);assert.equal(searchObserved(await reopened.read('p1'),'GPIO').total,2);assert.equal((await reopened.read('p2')).rows.length,0);
 await assert.rejects(reopened.add('../escape',row));await assert.rejects(reopened.add('p1',{...row,route:'engine-file:fw:..%2Fmain.c'}));
});
test('corrupt derived index is retained rather than overwritten',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-observed-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const file=path.join(dir,'p1.json');await fs.writeFile(file,'bad');
 const store=new ObservedStore(dir);await assert.rejects(store.read('p1'));await assert.rejects(store.add('p1',row));assert.equal(await fs.readFile(file,'utf8'),'bad');
});
test('merge keeps observations made during initial load, and reports bounded text',()=>{
 const saved=observeText(emptyObserved,row),now=observeText(emptyObserved,{...row,revision:'b'.repeat(64),text:'x'.repeat(250001)});
 const result=mergeObserved(saved,now);assert.equal(result.rows.length,2);assert.equal(result.limited,true);assert.equal(result.rows[1].text.length,250000);
 assert.throws(()=>parseObservedText({...row,kind:'pdf',page:0}));assert.throws(()=>parseObservedText({...row,revision:'current'}));
});
