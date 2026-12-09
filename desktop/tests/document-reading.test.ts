import test from 'node:test';
import assert from 'node:assert/strict';
import {headingAnchors,relativeResource,allowedRasterData} from '../src/shared/document-reading.ts';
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
