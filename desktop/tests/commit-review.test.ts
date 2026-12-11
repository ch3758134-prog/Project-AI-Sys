import {test} from 'node:test';
import assert from 'node:assert/strict';
import {commitReviewText,verificationDraft,verificationObservationText,verificationFeedbackText} from '../src/shared/commit-review.ts';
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

test('explicit observation and feedback do not replace the tested version or formal state',()=>{
 const observed=verificationObservationText({name:'bench',repo:'owner/repo',head:sha,dirty:false,at:'2026-12-11T01:00:00Z'});
 assert.match(observed,/观测时间：2026-12-11T01:00:00Z/);assert.match(observed,/仍需确认实际受测版本/);
 const body='实际日志：第一行\n第二行';
 const f=verificationFeedbackText('project',{title:'test',updated:'rev',version:'',status:'未执行',body},['w1']);
 assert.match(f,/关联工作：w1/);assert.match(f,/实际受测版本 \/ 指纹：未记录/);assert.match(f,/非自动验收/);assert.ok(f.endsWith(body));
 const withEntry=verificationFeedbackText('project',{title:'test',updated:'rev',version:sha,status:'通过',body},['w1'],'https://github.com/owner/repo/blob/main/INDEX.md');
 assert.match(withEntry,/项目知识入口：https:\/\/github.com\/owner\/repo\/blob\/main\/INDEX.md/);assert.ok(withEntry.endsWith(body));
});
