import test from 'node:test';
import assert from 'node:assert/strict';
import {findEntries,researchContext} from '../src/shared/knowledge-search.ts';
const entries=[{route:'item:a',title:'初始化设计',kind:'笔记',fields:[{label:'正文',text:'x'.repeat(300)+'GPIO 初始化'}],revision:'2026-01-01T00:00:00.000Z'},{route:'item:b',title:'GPIO',kind:'资料',fields:[]}];
test('rank exact titles and preserve actual matching field context and total',()=>{
 const r=findEntries(entries,' gpio ',1);assert.equal(r.total,2);assert.equal(r.hits[0].route,'item:b');
 const all=findEntries(entries,'GPIO');assert.equal(all.hits[1].match,'正文');assert.match(all.hits[1].snippet,/GPIO/);assert.ok(all.hits[1].snippet.length<240);assert.equal(findEntries(entries,' ').total,0);
});
test('explicit context preserves selected sources only and disclaims unfixed versions',()=>{
 const hits=findEntries(entries,'gpio').hits;
 const t=researchContext('测试','初始化',[hits[0]]);assert.match(t,/item:b/);assert.doesNotMatch(t,/item:a/);assert.match(t,/版本：未固定/);assert.match(t,/不是完整原件/);
 assert.throws(()=>researchContext('测试','问题',Array(21).fill(hits[0])));
});
