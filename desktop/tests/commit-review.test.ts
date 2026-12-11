import {test} from 'node:test';
import assert from 'node:assert/strict';
import {commitReviewText,verificationDraft} from '../src/shared/commit-review.ts';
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

test('verification draft keeps candidate and observed checkout separate without claiming execution',()=>{
 const x=verificationDraft({reference:'https://github.com/owner/repo/commit/'+sha,version:sha},{name:'worktree',repo:'owner/repo',head:parent,dirty:false});
 assert.equal(x.status,'未执行');assert.equal(x.version,'');assert.match(x.body,new RegExp('申报候选版本：'+sha));assert.match(x.body,new RegExp('本地观测 HEAD：'+parent));
 assert.match(x.body,/仍需确认实际受测版本/);
 const dirty=verificationDraft(undefined,{name:'worktree',repo:'owner/repo',head:sha,dirty:true});assert.equal(dirty.version,'');assert.match(dirty.body,/HEAD 不能标识/);
 const failed=verificationDraft(undefined,{name:'local',repo:'',error:'read error'});assert.match(failed.body,/本地版本读取失败：read error/);assert.equal(failed.version,'');
});
