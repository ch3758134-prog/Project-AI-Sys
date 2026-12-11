import {test} from 'node:test';
import assert from 'node:assert/strict';
import {commitReviewText} from '../src/shared/commit-review.ts';
const sha='a'.repeat(40),parent='b'.repeat(40);
const commit={sha,parents:[parent],author:'author',date:'2026-12-10',subject:'actual commit'};
test('review handoff carries the exact repository commit and selected file, not moving HEAD',()=>{
 const s=commitReviewText({repo:'owner/repo',source:'local',commit,base:parent,file:'src/main.c'});
 assert.ok(s.includes('https://github.com/owner/repo/commit/'+sha));
 assert.ok(s.includes(parent));assert.ok(s.includes('src/main.c'));
 assert.ok(s.includes('不代表远端已同步'));assert.ok(s.includes('不得以其他版本代替'));
});
test('local-only review does not invent a remote URL and rejects mismatched parents',()=>{
 const s=commitReviewText({repo:'',name:'local',source:'local',commit,base:parent});
 assert.ok(s.includes('未登记可访问的远端仓库'));assert.ok(!s.includes('https://github.com/'));
 assert.throws(()=>commitReviewText({repo:'owner/repo',source:'remote',commit,base:'c'.repeat(40)}));
});
