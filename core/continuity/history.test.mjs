import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolveSource} from './intake.mjs';
import {workEvidence,itemPath,receiptFile} from './read-history.mjs';
const read=n=>fs.readFileSync(new URL('../../'+n,import.meta.url));
const name='project/PROJECT_MANAGEMENT.json',raw=JSON.parse(read(name)),receipt=read(receiptFile);
function at(n,work){
  const j={...raw,entries:raw.entries.slice(0,n)};
  return resolveSource({[name]:Buffer.from(JSON.stringify(j))},{repo:j.source.repo,ref:'refs/heads/main',work});
}
test('history retains both real tested software objects and refuses changed prefixes',()=>{
  const old=at(246,'desktop-d52-20261229');
  assert.equal(workEvidence(old,old.w).run,52665211149);
  const s=at(259,'desktop-d53-20261229'),e=workEvidence(s,s.w);
  assert.equal(e.tested,'0d733a879870cc0a96bc3d8224ed10937a9280a0');assert.equal(e.report,'5e847c3ea7451f7f914d6d5d37aba98883011471');
  assert.equal(e.run,52673298174);assert.equal(e.delivered,false);
  s.j.entries[258].actor.name+='!';
  assert.equal(workEvidence(s,s.w),undefined);
});
test('technical acceptance survives missing delivery, delivery cannot be inferred',()=>{
  const s=at(257,'desktop-d53-guide-20261229'),r=JSON.parse(receipt);
  assert.equal(workEvidence(s,s.w,receipt).delivered,true);
  r.delivery.operation='different';
  assert.equal(workEvidence(s,s.w,Buffer.from(JSON.stringify(r))).delivered,false);
  delete r.delivery;
  assert.equal(workEvidence(s,s.w,Buffer.from(JSON.stringify(r))).status,'accepted');
  r.packet.candidate='0'.repeat(40);
  assert.equal(workEvidence(s,s.w,Buffer.from(JSON.stringify(r))),undefined);
  assert.equal(workEvidence(s,s.w),undefined);
});
test('each work and submission has a distinct bounded location',()=>{
  assert.notEqual(itemPath('one','send'),itemPath('two','send'));
  assert.notEqual(itemPath('one','send'),itemPath('one','send2'));
  for(const p of ['../a','..','foo/bar','A','a'.repeat(98)])assert.equal(itemPath(p,'send'),undefined);
});
