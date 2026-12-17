import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyObserved,observeText,searchObserved} from '../src/shared/observed-text.ts';
import type {ObservedText} from '../src/shared/observed-text.ts';
const a:ObservedText={route:'engine-file:e:main.c',revision:'a'.repeat(64),title:'main.c',path:'main.c',text:'abc\r\nGPIO_Init();',kind:'code'};
test('exact observed versions and physical locations remain separate',()=>{
 let v=observeText(emptyObserved,a);
 v=observeText(v,{...a,revision:'b'.repeat(64),text:'GPIO_Init();'});
 const found=searchObserved(v,'gpio');
 assert.equal(found.total,2);assert.equal(found.hits[0].location,'main.c : 2');assert.equal(found.hits[1].revision,'b'.repeat(64));assert.equal(found.hits[1].location,'main.c : 1');
 assert.equal(observeText(v,{...a,revision:'b'.repeat(64),text:'GPIO_Init();'}),v);
});
test('bounded session text evicts oldest rows and reports incomplete coverage',()=>{
 const x=observeText(emptyObserved,{...a,text:'0123456789'},8,2,6);
 assert.equal(x.rows[0].text,'012345');assert.equal(x.limited,true);
 const y=observeText(x,{...a,route:'item:new',text:'123456'},8,2,6);
 assert.equal(y.rows.length,1);assert.equal(y.rows[0].route,'item:new');
});
test('PDF page identity, HTML original text and result limits',()=>{
 const pdf={...a,kind:'pdf' as const,route:'item:pdf',page:3,text:'GPIO register'};
 const v=observeText(observeText(emptyObserved,pdf),{...pdf,page:4});
 assert.equal(searchObserved(v,'GPIO',1).total,2);assert.equal(searchObserved(v,'GPIO',1).hits[0].location,'PDF 第 3 页');
 const h=observeText(emptyObserved,{...a,kind:'html',text:'<p>GPIO</p>'});
 assert.equal(searchObserved(h,'GPIO').hits[0].location,undefined);
});

test('long original exposes separated matches without merging versions or claiming exhaustive coverage',()=>{
 const text=Array.from({length:5},(_,i)=>'第'+i+'节 GPIO 依据\n'+'x'.repeat(300)).join('\n');
 const index=observeText(emptyObserved,{...a,text});
 const r=searchObserved(index,'GPIO');assert.equal(r.total,1);assert.equal(r.hits.length,3);assert.equal(r.limited,true);
 assert.deepEqual(r.hits.map(h=>h.location),['main.c : 1','main.c : 3','main.c : 5']);
 assert.ok(r.hits.every(h=>h.reference?.revision===a.revision));
 assert.equal(searchObserved(index,'GPIO',1).limited,true);
});


test('original text search uses original Unicode offsets and literal metacharacters',()=>{
 const text='İ'.repeat(250)+'\nGPIO[1]\n后文';const hit=searchObserved(observeText(emptyObserved,{...a,text}),'gpio[1]').hits[0];
 assert.equal(hit.location,'main.c : 2');assert.match(hit.reference!.quote,/GPIO\[1\]/);assert.ok(text.includes(hit.reference!.quote));
});
