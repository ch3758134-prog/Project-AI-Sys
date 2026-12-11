import test from 'node:test';
import assert from 'node:assert/strict';
import {withinDomain,scopedIds,contextForWork} from '../src/shared/domain-scope.ts';
const domains=[
 {route:'area:root',parent:'',works:[{id:'root'}],records:[]},
 {route:'topic:a',parent:'area:root',works:[{id:'a'},{id:'shared'}],records:[{id:'evidence'}]},
 {route:'area:b',parent:'area:root',works:[{id:'b'},{id:'shared'}],records:[{id:'evidence'}]},
 {route:'area:other',parent:'',works:[{id:'other'}],records:[{id:'other-record'}]}
];
test('parent includes nested work and evidence without duplicating shared identities',()=>{
 assert.deepEqual([...scopedIds(domains,'area:root','works')!],['root','a','shared','b']);
 assert.deepEqual([...scopedIds(domains,'area:root','records')!],['evidence']);
 assert.deepEqual([...scopedIds(domains,'topic:a','works')!],['a','shared']);
 assert.equal(scopedIds(domains,'','works'),undefined);
 assert.equal(scopedIds(domains,'area:missing','works'),undefined);
});
test('work context keeps a related parent, resolves a unique domain, never guesses between domains',()=>{
 assert.equal(contextForWork(domains,'a','area:root'),'area:root');
 assert.equal(contextForWork(domains,'a','area:other'),'topic:a');
 assert.equal(contextForWork(domains,'shared','area:other'),'');
 assert.equal(contextForWork(domains,'unassigned','area:root'),'');
});
test('malformed ancestry cannot hang navigation',()=>{
 const bad=[{route:'a',parent:'b',works:[],records:[]},{route:'b',parent:'a',works:[],records:[]}];
 assert.equal(withinDomain(bad,'a','absent'),false);
});
