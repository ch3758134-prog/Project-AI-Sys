import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import Markdown from 'react-markdown';
import {remarkPlugins,rehypePlugins} from '../src/shared/markdown-plugins.ts';
test('technical Markdown pipeline renders real GFM, math and code with raw HTML disabled',()=>{
 const source=['# 设计','| 参数 | 数值 |','| --- | --- |','| K | 2 |','','$$','F=ma','$$','','```c','int x = 1;','```','','<script>alert(1)</script>'].join('\n');
 const html=renderToStaticMarkup(createElement(Markdown,{remarkPlugins,rehypePlugins,skipHtml:true,children:source}));
 assert.match(html,/<table[^>]*>/);assert.match(html,/data-source-start="1"/);assert.match(html,/class="katex/);assert.match(html,/hljs-keyword|hljs-type/);assert.doesNotMatch(html,/<script/i);
});
