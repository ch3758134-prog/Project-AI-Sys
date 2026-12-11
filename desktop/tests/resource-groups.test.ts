import {test} from 'node:test';
import assert from 'node:assert/strict';
import {groupResources,UNGROUPED_RESOURCE} from '../src/shared/resource-groups.ts';
const rows=[{route:'source:a',title:'design'},{route:'source:b',title:'paper'},{route:'source:a',title:'duplicate'},{route:'item:c',title:'notes'}];
const groups=[{id:'topic:one',title:'One',routes:['source:a','source:a']},{id:'topic:two',title:'Two',routes:['source:a','source:b']}];
test('group resources by explicit relations, show each resource once in the overview',()=>{
 const result=groupResources(rows,groups);
 assert.deepEqual(result.sections.map(s=>[s.id,s.rows.map(r=>r.route)]),[['topic:one',['source:a']],['topic:two',['source:b']],[UNGROUPED_RESOURCE,['item:c']]]);
 assert.deepEqual(result.options.map(o=>o.count),[1,2,1]);
});
test('a resource linked to multiple domains remains discoverable in each without copying it',()=>{
 const result=groupResources(rows,groups,'topic:two');
 assert.deepEqual(result.sections[0].rows.map(r=>r.route),['source:a','source:b']);
 assert.deepEqual(groupResources(rows,groups,UNGROUPED_RESOURCE).sections[0].rows.map(r=>r.route),['item:c']);
 assert.equal(groupResources(rows,groups,'topic:missing').sections.length,0);
 assert.equal(groupResources([],groups).sections.length,0);
});
