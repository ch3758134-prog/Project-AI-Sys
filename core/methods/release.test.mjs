import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { advance, candidate, issue, verified, vocabulary } from './release.mjs';

const key = generateKeyPairSync('ed25519');
const text = readFileSync(new URL('../../methods/catalog.json',import.meta.url),'utf8');
const commit = 'a'.repeat(40);
function pack(sequence, options={}, signer=key) {
  const input = {sequence,commit,text,...options};
  return {pointer:issue(input,signer.privateKey),publicKey:signer.publicKey,
    read:(repo,commit,path)=>({repo,commit,path,text:input.text})};
}
test('authenticated fixed source, immutable state, repeated receipt does not refetch',()=>{
  const p = pack(1), a = advance(null,p);
  assert.equal(a.methods.length,7);
  assert(verified(a) && !verified({...a}));
  assert.throws(()=>a.methods.pop());
  assert.throws(()=>vocabulary['parallel@1'].needs.pop());
  assert.equal(advance(a,{...p,read:assert.fail}),a);
  assert.throws(()=>advance({...a},p));
});
test('no trust from unsigned candidates, embedded keys or noncanonical JSON fields',()=>{
  const p=pack(1), parsed=JSON.parse(p.pointer);
  for(const pointer of [
    JSON.stringify(candidate({sequence:1,commit,text})),
    JSON.stringify({...parsed,publicKey:'from-channel'}),
    p.pointer.replace('"data":','"data":null,"data":'),
    p.pointer.replace('"repo":','"extra":true,"repo":'),
    p.pointer.replace('"sequence":1','"sequence":2'),
    p.pointer.replace('"minimum":1','"minimum":2'),
    p.pointer.replace('methods/catalog.json','../methods/catalog.json'),
    p.pointer.replace('Project-AI-Sys','other')
  ]) assert.throws(()=>advance(null,{...p,pointer,read:()=>null}));
  assert.throws(()=>advance(null,{...p,publicKey:generateKeyPairSync('ed25519').publicKey}));
  assert.throws(()=>advance(null,{...p,publicKey:null}));
});
test('source mismatch and network error leave the last good release intact',()=>{
  const a=advance(null,pack(1)),p=pack(2);
  for(const dirty of [{repo:'fork'},{commit:'b'.repeat(40)},{path:'elsewhere'},{text:text+' '}])
    assert.throws(()=>advance(a,{...p,read:(...args)=>({...p.read(...args),...dirty})}),/provenance/);
  assert.throws(()=>advance(a,{...p,read(){throw Error('offline')}}),/offline/);
  assert.equal(a.sequence,1);
});
test('unknown operations, fields, duplicates, paths and partial dependencies cannot ship',()=>{
  for(const delta of [{command:'run'},{methods:['deploy@1']},{methods:['evidence@1','evidence@1']},
    {methods:['parallel@1']},{methods:['__proto__']},{bases:['main']},{bases:[]}]){
    assert.throws(()=>pack(1,{text:JSON.stringify({...JSON.parse(text),...delta})}));
  }
  assert.throws(()=>pack(1,{commit:'main'}));
  assert.throws(()=>pack(1,{withdrawn:['unknown']}));
  assert.throws(()=>pack(1,{text:' '.repeat(33000)}));
});
test('forward-only rollback and cumulative withdrawal, restart from authenticated receipt',()=>{
  const one=pack(1),a=advance(null,one),two=pack(2,{commit:'b'.repeat(40),withdrawn:['parallel@1']});
  const b=advance(a,two);
  assert.throws(()=>advance(b,one));
  assert.throws(()=>advance(b,pack(3)));
  assert.throws(()=>advance(b,pack(2,{withdrawn:b.withdrawn})),/conflicting/);
  assert.throws(()=>advance(b,pack(3,{withdrawn:b.withdrawn},generateKeyPairSync('ed25519'))));
  const c=advance(advance(null,two),pack(3,{withdrawn:b.withdrawn}));
  assert.equal(c.commit,a.commit);
  assert.deepEqual(c.withdrawn,['parallel@1']);
});
test('the repository candidate is bound to the catalog and cannot activate on its own',()=>{
 const raw=readFileSync(new URL('../../channels/stable.json',import.meta.url),'utf8');
 const {data}=JSON.parse(raw);
 assert.deepEqual(candidate({sequence:1,commit:data.commit,text}),JSON.parse(raw));
 assert.throws(()=>advance(null,{pointer:raw,publicKey:key.publicKey,read:assert.fail}),/untrusted/);
 assert.equal(advance(null,pack(1,{commit:data.commit})).digest,data.digest);
});
