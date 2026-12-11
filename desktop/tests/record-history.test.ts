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

test('live note history protects exact local originals and engineering associations',async t=>{
 const dir=await fixture(t),h=new RecordHistory(dir);
 const ref={route:'item:origin',revision:original.updated,location:'document.md : 1',quote:'旧原文',title:'原件'};
 const engine={...ref,route:'engine-file:fw:src%2Fmain.c',revision:'a'.repeat(64)};
 await h.capture('p1',{...original,references:[ref,engine]});
 await h.capture('p1',{...original,updated:'2026-12-08T00:00:00.001Z',references:[]});
 const reopened=new RecordHistory(dir);
 assert.equal(await reopened.referencesTo('p1',['a1'],'item:origin'),true);
 assert.equal(await reopened.referencesTo('p1',['a1'],'engine-file:fw:',true),true);
 assert.equal(await reopened.referencesTo('p1',['a1'],'engine-file:other:',true),false);
 assert.equal(await reopened.referencesTo('p2',['a1'],'item:origin'),false);
 assert.equal(await reopened.referencesTo('p1',[],'item:origin'),false);
});
test('corrupt historical reference files cannot silently permit removal',async t=>{
 const dir=await fixture(t),h=new RecordHistory(dir);await h.capture('p1',original);
 const folder=path.join(dir,'p1','a1'),[file]=await fs.readdir(folder);
 await fs.writeFile(path.join(folder,file),JSON.stringify({projectId:'p1',record:{...original,body:'改写'}}));
 await assert.rejects(h.referencesTo('p1',['a1'],'item:origin'),/校验失败/);
});
