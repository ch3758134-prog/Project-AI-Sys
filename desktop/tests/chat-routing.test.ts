import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {chatUrl,emptyChats,changeChats,parseChats,routedChat} from '../src/shared/chat-routing.ts';
import type {Chats,ChatCommand} from '../src/shared/chat-routing.ts';
import {ChatStore} from '../src/main/chat-store.ts';
const at='2026-12-07T00:00:00Z',a='https://chatgpt.com/c/aaaaaaaa-1111',b='https://chatgpt.com/g/g-p-project/c/bbbbbbbb-2222',c='https://chatgpt.com/c/cccccccc-3333';
function apply(old:Chats,cmd:ChatCommand){return changeChats(old,old.revision,cmd,'v'+(old.revision+1),at);}
function first(){return apply(emptyChats(),{kind:'bind',id:'MGR',title:'管理',url:a,note:'',manager:true});}
test('original conversation addresses only, including project-scoped chats',()=>{
 assert.equal(chatUrl(b+'?x=1#anchor'),b);
 for(const invalid of ['https://chatgpt.com/','https://chatgpt.com/share/aaaaaaaa','https://chatgpt.com/g/g-p-project','https://chatgpt.com.evil.example/c/aaaaaaaa','https://fake@chatgpt.com/c/aaaaaaaa','http://chatgpt.com/c/aaaaaaaa'])assert.throws(()=>chatUrl(invalid));
});
test('role-specific routing never falls back to another chat',()=>{
 const j=apply(first(),{kind:'bind',id:'FW',title:'固件',url:b,note:''});
 assert.equal(routedChat(j)?.url,a);assert.equal(routedChat(j,'FW')?.url,b);assert.equal(routedChat(j,'APP'),undefined);
});
test('exploratory branch preserves primary conversation and replacement requires handoff',()=>{
 let j=first();j=apply(j,{kind:'branch',id:'MGR',url:b,note:'探索方案'});assert.equal(routedChat(j)?.url,a);assert.equal(j.roles[0].branches[0].parent,j.roles[0].current?.id);
 assert.throws(()=>apply(j,{kind:'replace',id:'MGR',url:c,note:'换代'}));
 j=apply(j,{kind:'replace',id:'MGR',url:c,note:'换代',handoff:'真实交接记录'});assert.equal(routedChat(j)?.url,c);assert.equal(j.roles[0].history[0].url,a);assert.equal(j.roles[0].branches[0].url,b);assert.equal(j.roles[0].current?.handoff,'真实交接记录');
});
test('duplicate conversation identity and stale revision are rejected',()=>{
 const j=first();assert.throws(()=>apply(j,{kind:'bind',id:'FW',title:'固件',url:'https://chatgpt.com/g/g-p-project/c/aaaaaaaa-1111',note:''}),/重复绑定/);assert.throws(()=>changeChats(j,0,{kind:'manager',id:'MGR'},'x',at),/已变化/);
});
test('role identity survives renaming and unbound roles remain unbound',()=>{
 let j=apply(first(),{kind:'role',id:'MGR',title:'总管理',scope:'协调'});j=apply(j,{kind:'role',id:'FW',title:'固件',scope:'实施'});assert.equal(j.roles[0].id,'MGR');assert.equal(routedChat(j,'FW'),undefined);assert.deepEqual(parseChats(JSON.parse(JSON.stringify(j))),j);
});
test('private store persists across restart, isolates projects and rejects stale writes',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-chat-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));const store=new ChatStore(dir);
 const j=await store.change('p',0,{kind:'bind',id:'MGR',title:'管理',url:a,note:'',manager:true});const reopened=new ChatStore(dir);assert.deepEqual(await reopened.read('p'),j);assert.deepEqual(await reopened.read('q'),emptyChats());await assert.rejects(reopened.change('p',0,{kind:'manager',id:'MGR'}),/已变化/);await assert.rejects(reopened.read('../outside'),/身份/);
});
