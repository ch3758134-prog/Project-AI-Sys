import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {DocumentCache} from '../src/main/document-cache.ts';
import {directoryEntries} from '../src/shared/resource-directory.ts';
import {pinnedText} from '../src/shared/desk.ts';
const sha='a'.repeat(40), other='b'.repeat(40);
const source=(text:string)=>({path:'docs/report.html',text,encoding:'UTF-8',eol:'LF',size:Buffer.byteLength(text),warnings:[]});
test('fixed documents retain each revision across reopening and need no network on cache hit',async()=>{
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-doc-'));
    try{
        const cache=new DocumentCache(dir);
        assert.equal((await cache.read('a/b',sha,'docs/report.html',async()=>source('old'))).text,'old');
        assert.equal((await cache.read('a/b',other,'docs/report.html',async()=>source('new'))).text,'new');
        const reopen=new DocumentCache(dir);
        const offline=async()=>{throw Error('offline');};
        assert.equal((await reopen.read('a/b',sha,'docs/report.html',offline)).text,'old');
        assert.equal((await reopen.read('a/b',other,'docs/report.html',offline)).text,'new');
        await assert.rejects(()=>reopen.read('a/c',sha,'docs/report.html',offline),/offline/);
        await assert.rejects(()=>reopen.read('a/b',sha,'../report.html',offline),/路径/);
    }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('failed downloads do not create an apparently available cache entry',async()=>{
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-doc-'));
    try{
        const cache=new DocumentCache(dir);
        await assert.rejects(()=>cache.read('a/b',sha,'docs/report.html',async()=>{throw Error('offline');}),/offline/);
        assert.deepEqual(await fs.readdir(dir),[]);
        assert.equal((await cache.read('a/b',sha,'docs/report.html',async()=>source('recovered'))).text,'recovered');
    }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('directory view derives real folders and searches actual paths',()=>{
    const files=[{path:'docs/a.md',size:10},{path:'docs/sub/b.html',size:20},{path:'README.md',size:5},{path:'docs2/c.txt',size:8}];
    assert.deepEqual(directoryEntries(files,'').map(x=>[x.name,x.kind]),[['docs','dir'],['docs2','dir'],['README.md','file']]);
    assert.deepEqual(directoryEntries(files,'docs').map(x=>[x.path,x.kind]),[['docs/sub','dir'],['docs/a.md','file']]);
    assert.deepEqual(directoryEntries(files,'docs','b.html').map(x=>x.path),['docs/sub/b.html']);
});
test('HTML original links are readable only from exact same-repository revision',()=>{
    assert.deepEqual(pinnedText('https://github.com/a/b/blob/'+sha+'/docs/report.html#chapter','a/b'),{sha,path:'docs/report.html'});
    assert.equal(pinnedText('https://github.com/a/b/blob/main/docs/report.html','a/b'),null);
    assert.equal(pinnedText('https://github.com/a/c/blob/'+sha+'/docs/report.html','a/b'),null);
});
