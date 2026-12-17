import test from 'node:test';
import assert from 'node:assert/strict';
import {headingAnchors,relativeResource,allowedRasterData,activeOriginal,readerInitialMode} from '../src/shared/document-reading.ts';
test('heading anchors are stable, distinguish repeated Chinese and English titles',()=>{
 assert.deepEqual(headingAnchors(['GPIO 配置','GPIO 配置','A-1','A','A','!!!']),['gpio-配置','gpio-配置-1','a-1','a','a-2','section']);
});
test('relative source paths preserve real filenames and refuse escaping the root',()=>{
 assert.deepEqual(relativeResource('docs/spec.md','../images/电机%20图.png#图'),{path:'images/电机 图.png',hash:'图'});
 assert.deepEqual(relativeResource('docs/spec.md','./next.md#part'),{path:'docs/next.md',hash:'part'});
 for(const href of ['../../private.png','/secret','C:/file','file:///abc','https://a/b','../.git/config','a%2fb.png','a%5cb.png','a%3ab.png','%00.png','x.png?remote=1','%ZZ'])assert.equal(relativeResource('docs/spec.md',href),null,href);
});
test('embedded raster data does not admit SVG or arbitrary data URLs',()=>{
 assert.equal(allowedRasterData('data:image/png;base64,AAAA'),true);
 assert.equal(allowedRasterData('data:image/svg+xml;base64,AAAA'),false);
 assert.equal(allowedRasterData('data:text/html;base64,AAAA'),false);
});

test('original and before-comparison contents cannot be rendered under another document or commit identity',()=>{
 const a={identity:'repo/sha-a/docs/first.md',value:{text:'old document',revision:'sha-a'}};
 assert.equal(activeOriginal(a.identity,a),a.value);
 assert.equal(activeOriginal('repo/sha-b/docs/first.md',a),undefined);
 assert.equal(activeOriginal('repo/sha-a/docs/second.md',a),undefined);
 assert.equal(activeOriginal('repo/sha-b/docs/first.md',{identity:'repo/sha-b/docs/first.md',value:a.value}),a.value);
 assert.equal(activeOriginal('repo/sha-b/docs/first.md',undefined),undefined);
});

test('identity-scoped asynchronous errors cannot be shown as another document or comparison failure',()=>{
 const problem={identity:'repo/sha1/old.md',value:'旧文件的认证失败'};
 assert.equal(activeOriginal(problem.identity,problem),'旧文件的认证失败');
 assert.equal(activeOriginal('repo/sha2/new.md',problem),undefined);
 assert.equal(activeOriginal('repo/sha2/new.md',undefined),undefined);
});


test('unanchored published HTML citation returns to the exact source line, not an invented rendered anchor',()=>{
 const html='<!doctype html>\n<section><h2>事件</h2>\n<p>无法通过 ID 定位，但原文第3行明确可查。</p>\n</section>';
 const at=html.indexOf('原文第3行'),line=html.slice(0,at).split('\n').length;
 assert.equal(line,3);
 assert.equal(readerInitialMode(true,false,line),'raw');
 assert.equal(readerInitialMode(true,false,undefined),'read');
 assert.equal(readerInitialMode(true,false,0),'read');
 assert.equal(readerInitialMode(true,false,Number.NaN),'read');
 assert.equal(readerInitialMode(false,false,line),'read');
 assert.equal(readerInitialMode(true,true,line),'read');
});
