import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {RecordHistory,recordSnapshot,isRecordRevision} from '../src/main/record-history.ts';
import type {Item} from '../src/shared/workspace.ts';
const original={id:'a1',kind:'knowledge',title:'文档',body:'旧原文',status:'已记录',version:'V1',updated:'2026-12-08T00:00:00.000Z',next:''} as Item;
async function fixture(t:import('node:test').TestContext){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-record-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));return dir;}
test('historical body survives edits with unchanged user product version and restart',async t=>{
 const dir=await fixture(t),h=new RecordHistory(dir);await h.capture('p1',original);
 const newer={...original,body:'新原文',updated:'2026-12-08T00:00:00.001Z'};await h.capture('p1',newer);
 const reopened=new RecordHistory(dir);assert.equal((await reopened.read('p1','a1',original.updated)).body,'旧原文');
 assert.equal((await reopened.read('p1','a1',newer.updated)).body,'新原文');assert.equal(newer.version,original.version);
 await assert.rejects(reopened.read('p2','a1',original.updated));await assert.rejects(reopened.read('p1','a1','V1'));
 assert.equal(isRecordRevision('V1'),false);
});
test('same revision is idempotent and conflicting content cannot replace it',async t=>{
 const dir=await fixture(t),h=new RecordHistory(dir);await h.capture('p1',original);await h.capture('p1',original);
 await assert.rejects(h.capture('p1',{...original,body:'伪造'}),/禁止覆盖/);
 assert.deepEqual(await h.read('p1','a1',original.updated),JSON.parse(JSON.stringify(recordSnapshot(original))));
 await assert.rejects(h.read('../outside','a1',original.updated),/身份无效/);
});
