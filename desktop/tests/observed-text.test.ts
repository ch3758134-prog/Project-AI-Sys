import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyObserved,observeText,searchObserved,htmlOriginalLocation} from '../src/shared/observed-text.ts';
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
 assert.equal(searchObserved(h,'GPIO').hits[0].location,'main.c : 1');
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


test('non-code HTML original retains exact quote and existing chapter/event anchors across independent sections',()=>{
 const sha='c'.repeat(40),path='chapters/history.html',route='source:file:'+sha+':chapters%2Fhistory.html';
 const text='<section class="chapter" id="ch1"><h3 id="e-first">事件</h3><p>真正史料原句 1965。</p></section>\n<section id="ch2"><h3 id="e-second">后续</h3><p>第二段原句 1970。</p></section>';
 const index=observeText(emptyObserved,{route,revision:sha,title:'已出版HTML历史正文',path,text,kind:'html'});
 const first=searchObserved(index,'真正史料原句').hits[0],second=searchObserved(index,'第二段原句').hits[0];
 assert.equal(first.location,'#e-first');assert.equal(first.reference?.location,'#e-first');
 assert.equal(second.location,'#e-second');assert.ok(first.reference&&text.includes(first.reference.quote));
 assert.ok(second.reference&&text.includes(second.reference.quote));assert.equal(first.reference?.revision,sha);
});
test('unanchored HTML preserves a real original text line instead of fabricating a section id',()=>{
 const html='<!doctype html>\n<html>\n<p>无法定位章节但原文能定位。</p>\n</html>';
 const row=observeText(emptyObserved,{...a,kind:'html',path:'history.html',text:html});
 const hit=searchObserved(row,'原文能定位').hits[0];
 assert.equal(hit.location,'history.html : 3');assert.ok(html.includes(hit.reference!.quote));
});

test('HTML evidence cannot inherit an anchor from a closed section, comment, attribute or embedded script',()=>{
 const html=[
  '<!-- <section id="fake-comment"> -->',
  '<section id="outer"><h2 id="outer-h">Outer</h2>',
  '<section id="inner"><h3 id="inner-h">Inner</h3><p>INNER EVIDENCE</p></section>',
  '<p>OUTER EVIDENCE</p></section>',
  '<p>OUTSIDE EVIDENCE</p>',
  '<section data-id="fake-data"><p>DATA EVIDENCE</p></section>',
  '<section id="section"><h3 id="2digit">NUMBER EVIDENCE</h3><h4>No id</h4><p>NOID EVIDENCE</p></section>',
  '<script>const fake="<section id=\'script-fake\'>";</script>',
  '<p>AFTER SCRIPT</p>'
 ].join('\n');
 const index=observeText(emptyObserved,{...a,kind:'html',path:'history.html',text:html});
 const result=(query:string)=>searchObserved(index,query).hits[0].location;
 assert.equal(result('INNER EVIDENCE'),'#inner-h');
 assert.equal(result('OUTER EVIDENCE'),'#outer-h');
 assert.equal(result('OUTSIDE EVIDENCE'),'history.html : 5');
 assert.equal(result('DATA EVIDENCE'),'history.html : 6');
 assert.equal(result('NUMBER EVIDENCE'),'#2digit');
 assert.equal(result('NOID EVIDENCE'),'#section');
 assert.equal(result('AFTER SCRIPT'),'history.html : 9');
 assert.equal(htmlOriginalLocation('<section data-id="wrong"><p>body</p></section>',27,'file.html',1),'file.html : 1');
});
test('known partial observed originals never produce an apparently exhaustive search',()=>{
 const short=observeText(emptyObserved,{...a,kind:'html',text:'<section id="real"><p>VISIBLE EVIDENCE</p></section>'+'z'.repeat(260000)});
 assert.equal(short.limited,true);
 const r=searchObserved(short,'VISIBLE EVIDENCE');
 assert.equal(r.hits.length,1);assert.equal(r.limited,true);
 assert.equal(r.hits[0].location,'#real');
 const missing=searchObserved(short,'A TERM BEYOND THE CUT');
 assert.equal(missing.hits.length,0);assert.equal(missing.limited,true);
});

test('nearby contrary evidence on separate lines or HTML anchors keeps its own locator',()=>{
 const text='GPIO allowed\nGPIO prohibited\nGPIO conditional';
 const found=searchObserved(observeText(emptyObserved,{...a,text}),'GPIO');
 assert.deepEqual(found.hits.map(h=>h.location),['main.c : 1','main.c : 2','main.c : 3']);
 assert.ok(found.hits.every(h=>text.includes(h.reference!.quote)));
 assert.equal(found.limited,undefined);
 const html='<section id="allow"><p>GPIO allowed</p></section><section id="deny"><p>GPIO prohibited</p></section>';
 const index=observeText(emptyObserved,{...a,kind:'html',path:'history.html',text:html});
 const matches=searchObserved(index,'GPIO');
 assert.deepEqual(matches.hits.map(h=>h.reference?.location),['#allow','#deny']);
 assert.equal(matches.limited,undefined);
 assert.equal(searchObserved(index,'GPIO',1).limited,true);
});
test('nearby repetitions at the same locator coalesce but a dense scan is explicitly limited',()=>{
 const text='GPIO GPIO GPIO\nGPIO prohibited';
 const found=searchObserved(observeText(emptyObserved,{...a,text}),'GPIO');
 assert.deepEqual(found.hits.map(h=>h.location),['main.c : 1','main.c : 2']);
 assert.equal(found.limited,undefined);
 const dense=observeText(emptyObserved,{...a,text:'x'.repeat(80)+'\nX later'});
 const result=searchObserved(dense,'x');
 assert.equal(result.limited,true);
 assert.ok(result.hits.length<=3);
});
