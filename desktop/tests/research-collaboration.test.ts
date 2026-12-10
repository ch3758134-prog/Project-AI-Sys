import test from 'node:test';
import assert from 'node:assert/strict';
import {findEntries,researchReferences,collaborationContext} from '../src/shared/knowledge-search.ts';
import {observeText,emptyObserved,searchObserved} from '../src/shared/observed-text.ts';
const evidence={route:'source:file:'+ 'a'.repeat(40)+':spec.md',revision:'a'.repeat(40),title:'原始资料',location:'#gpio'};
test('only selected actual quotation or observed text becomes a structured reference',()=>{
 const record={route:'item:note',title:'个人认识',kind:'研究笔记',revision:'2026-01-01T00:00:00.000Z',fields:[{label:'引用原文',text:'GPIO 外设',evidence}]};
 const hit=findEntries([record],'GPIO').hits[0];
 const observed=searchObserved(observeText(emptyObserved,{...evidence,kind:'markdown',path:'spec.md',text:'GPIO 原文'}),'GPIO').hits[0];
 const live={route:'engine-file:e:main.c',title:'main.c',kind:'工程正文',match:'文本命中',snippet:'GPIO 当前扫描',score:3};
 const refs=researchReferences([hit,hit,observed,live]);
 assert.equal(refs.length,2);assert.equal(refs[0].quote,'GPIO 外设');assert.equal(refs[1].quote,'GPIO 原文');
 assert.ok(refs.every(r=>r.route===evidence.route&&r.revision===evidence.revision));
 assert.deepEqual(researchReferences(findEntries([record],'个人认识').hits),[]);
});
test('collaboration context records selected work and generation without granting authority',()=>{
 const text=collaborationContext('实际检索片段',{id:'w1',title:'工作',state:'active',responsible:'fw'},{id:'fw',title:'固件',generation:2});
 assert.match(text,/w1/);assert.match(text,/对话代次：2/);assert.match(text,/不授予实施、提交或接受权限/);
 assert.doesNotMatch(collaborationContext('独立研究'),/关联正式工作/);
});
