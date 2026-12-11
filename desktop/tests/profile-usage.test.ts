import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {profileUsage} from '../src/main/profile-usage.ts';
import {journalCapacity,journalLimits} from '../src/shared/management-capacity.ts';
import type {Journal} from '../src/shared/management.ts';
async function fixture(t:import('node:test').TestContext){const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-usage-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));return root;}
test('profile usage counts actual project bytes, historical originals and records, not browser or external engineering data',async t=>{
    const root=await fixture(t);
    for(const [file,bytes] of [['workspace/projects.json',5],['workspace/record-revisions/a.json',9],['asset-revisions/local/a.asset',11],['document-revisions/a.json',13],['private-chats/a.json',17],['projects.json',19],['Cookies',200],['other-engine/file',300]] as const){const p=path.join(root,file);await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,Buffer.alloc(bytes));}
    const u=await profileUsage(root);assert.equal(u.files,6);assert.equal(u.bytes,74);
    assert.deepEqual(u.groups.map(g=>[g.kind,g.bytes]),[['management',5],['records',9],['assets',11],['documents',13],['chats',17],['legacy',19]]);
});
test('invalid link is reported, rather than traversed and counted',async t=>{
    const root=await fixture(t);await fs.mkdir(path.join(root,'workspace'));await fs.symlink(os.tmpdir(),path.join(root,'workspace','external'),process.platform==='win32'?'junction':'dir');await assert.rejects(profileUsage(root),/包含链接/);
});
test('capacity counts UTF-8 bytes and warns before the real journal limit',()=>{
    const j={schema:'project-ai-sys/management/1',projectId:'p',name:'项目',entries:[]} as Journal;
    const a=journalCapacity(j);assert.equal(a.bytes,Buffer.byteLength(JSON.stringify(j,null,2)+'\n'));assert.equal(a.nearLimit,false);
    const large={...j,name:'字'.repeat(250000)};const b=journalCapacity(large);assert.equal(b.nearLimit,true);assert.ok(b.bytes>journalLimits.bytes*0.8);assert.ok(b.bytes<journalLimits.bytes);
});
