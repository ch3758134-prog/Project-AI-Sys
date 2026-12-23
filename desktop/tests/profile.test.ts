import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {selectProfile,prepareProfile,parseRegistry} from '../src/main/profile.ts';
const record={id:'brakesync',name:'BrakeSync',repo:'a/b',managementRef:'management',index:'docs/INDEX.md',engines:[],remoteEngines:[],receipts:[]};
function fixture(t:import('node:test').TestContext){
    const base=fs.mkdtempSync(path.join(os.tmpdir(),'pais-profile-'));
    t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
    return base;
}
function write(root:string,file:string,value:unknown){
    const dest=path.join(root,file);fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.writeFileSync(dest,JSON.stringify(value));
}
test('fixed default path is independent of source directory; new install is allowed',t=>{
    const base=fixture(t),p=selectProfile(base,[]);
    assert.equal(p.root,path.join(fs.realpathSync(base),'Project-AI-Sys'));
    assert.equal(prepareProfile(p.root).migrated,false);
    assert.equal(fs.existsSync(path.join(p.root,'workspace','projects.json')),false);
});
test('profile validates an integration branch in the project management repository',()=>{
 const projects=parseRegistry([{...record,repositories:[{repo:'A/B',name:'集成主线',branch:'main'}]}]);
 assert.deepEqual(projects[0].repositories,[{repo:'a/b',name:'集成主线',branch:'main'}]);
 assert.throws(()=>parseRegistry([{...record,repositories:[{repo:'a/b',name:'重复管理分支',branch:'management'}]}]));
});
test('explicit path selects only the chosen complete profile, including spaces',t=>{
    const base=fixture(t),root=path.join(base,'stable data');
    write(root,'workspace/projects.json',[record]);
    write(root,'private-chats/brakesync.json',{kept:true});
    const p=selectProfile(base,['--pais-data-dir='+root]);
    assert.equal(p.root,fs.realpathSync(root));assert.equal(p.explicit,true);
    assert.equal(prepareProfile(p.root).migrated,false);
    assert.equal(fs.existsSync(path.join(base,'Project-AI-Sys')),false);
    assert.equal(fs.readFileSync(path.join(root,'private-chats/brakesync.json'),'utf8'),'{"kept":true}');
});
test('wrong paths and unsupported browser switches fail instead of initializing another profile',t=>{
    const base=fixture(t);
    for(const args of [['--pais-data-dir=relative'],['--pais-data-dir='+base],['--pais-data-dir'],['--user-data-dir='+base],['--appData='+base],['--pais-data-dir='+base,'--pais-data-dir='+base]])
        assert.throws(()=>selectProfile(base,args));
    assert.deepEqual(fs.readdirSync(base),[]);
});
test('legacy data recover into empty workspace; originals and private chat data stay intact',t=>{
    const root=fixture(t);write(root,'projects.json',[record]);write(root,'brakesync.snapshot.json',{old:true});
    write(root,'workspace/projects.json',[]);write(root,'workspace/brakesync.management.json',{newer:true});
    write(root,'private-chats/brakesync.json',{kept:true});
    const before=fs.readFileSync(path.join(root,'projects.json'));
    assert.equal(prepareProfile(root).migrated,true);
    assert.deepEqual(fs.readFileSync(path.join(root,'workspace/projects.json')),before);
    assert.deepEqual(fs.readFileSync(path.join(root,'projects.json')),before);
    assert.equal(fs.readFileSync(path.join(root,'workspace/brakesync.snapshot.json'),'utf8'),'{"old":true}');
    assert.equal(fs.readFileSync(path.join(root,'workspace/brakesync.management.json'),'utf8'),'{"newer":true}');
    assert.equal(fs.readFileSync(path.join(root,'private-chats/brakesync.json'),'utf8'),'{"kept":true}');
    assert.equal(prepareProfile(root).migrated,false);
});
test('a populated modern registry is authoritative and never merged with old data',t=>{
    const root=fixture(t);write(root,'projects.json',[{...record,id:'old'}]);
    write(root,'workspace/projects.json',[record]);
    assert.equal(prepareProfile(root).migrated,false);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,'workspace/projects.json'),'utf8')),[record]);
});
test('conflicting existing asset stops recovery without overwriting or publishing registry',t=>{
    const root=fixture(t);write(root,'projects.json',[record]);write(root,'brakesync.snapshot.json',{old:true});
    write(root,'workspace/projects.json',[]);write(root,'workspace/brakesync.snapshot.json',{other:true});
    assert.throws(()=>prepareProfile(root),/冲突/);
    assert.equal(fs.readFileSync(path.join(root,'workspace/projects.json'),'utf8'),'[]');
    assert.equal(fs.readFileSync(path.join(root,'workspace/brakesync.snapshot.json'),'utf8'),'{"other":true}');
});
test('orphaned data, corrupt registry and unsafe or duplicate identifiers fail closed',t=>{
    const root=fixture(t);write(root,'workspace/brakesync.management.json',{kept:true});
    assert.throws(()=>prepareProfile(root),/已有项目数据/);
    fs.writeFileSync(path.join(root,'workspace/projects.json'),'bad');
    assert.throws(()=>prepareProfile(root));
    assert.equal(fs.readFileSync(path.join(root,'workspace/projects.json'),'utf8'),'bad');
    assert.throws(()=>parseRegistry([{...record,id:'../outside'}]));
    assert.throws(()=>parseRegistry([record,record]));
});
test('a partially copied identical snapshot can be recovered without repeating or changing it',t=>{
    const root=fixture(t);write(root,'projects.json',[record]);write(root,'brakesync.snapshot.json',{old:true});
    write(root,'workspace/brakesync.snapshot.json',{old:true});
    assert.equal(prepareProfile(root).migrated,true);
    assert.equal(prepareProfile(root).migrated,false);
});

test('additional repository associations are optional, validated and preserve existing profiles',()=>{
 const rows=[{repo:'owner/research',name:'研究成果',branch:'research'}];
 assert.doesNotThrow(()=>parseRegistry([record]));
 assert.doesNotThrow(()=>parseRegistry([{...record,repositories:rows}]));
 assert.throws(()=>parseRegistry([{...record,repositories:[...rows,{...rows[0],repo:'Owner/Research'}]}]));
 assert.throws(()=>parseRegistry([{...record,repositories:[{repo:'../repo',name:'unsafe',branch:'main'}]}]));
 assert.throws(()=>parseRegistry([{...record,repositories:[{repo:'a/b',name:'duplicate management',branch:''}]}]));
});

test('registry rejects case-only identity collisions before accessing Windows project files',()=>{
    assert.throws(()=>parseRegistry([record,{...record,id:record.id.toUpperCase()}]),/登记文件无效/);
    assert.doesNotThrow(()=>parseRegistry([{...record,id:'Mixed-Case'}]));
});
