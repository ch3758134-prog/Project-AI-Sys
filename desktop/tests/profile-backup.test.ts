import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { backupProfile,restoreProfile } from '../src/main/profile-backup.ts';
async function fixture(t:TestContext) {
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-copy-'));
    t.after(()=>fs.rm(dir,{recursive:true,force:true}));
    const root=path.join(dir,'profile'),target=path.join(dir,'copies');
    await fs.mkdir(target);await fs.mkdir(path.join(root,'workspace','record-revisions'),{recursive:true});
    await fs.writeFile(path.join(root,'workspace','projects.json'),'[]');
    await fs.writeFile(path.join(root,'workspace','record-revisions','a.json'),'old');
    await fs.writeFile(path.join(root,'Cookies'),'not copied');
    return {root,target};
}
test('backup and isolated recovery retain records but exclude browser credentials',async t=>{
    const {root,target}=await fixture(t),b=await backupProfile(root,target);
    assert.equal(b.files,2);await assert.rejects(fs.stat(path.join(b.path,'Cookies')));
    await fs.writeFile(path.join(root,'workspace','record-revisions','a.json'),'new');
    const r=await restoreProfile(b.path,target);
    assert.equal(await fs.readFile(path.join(r.path,'workspace','record-revisions','a.json'),'utf8'),'old');
    assert.equal(await fs.readFile(path.join(root,'workspace','record-revisions','a.json'),'utf8'),'new');
    assert.notEqual(r.path,b.path);
});
test('refuse nested destinations and symbolic links',async t=>{
    const {root,target}=await fixture(t);
    await assert.rejects(backupProfile(root,root),/目标目录/);
    // Windows file symlinks require a privilege that ordinary users may not have.
    // A real directory junction exercises the same lstat guard without elevation.
    const link=path.join(root,'workspace','link');
    await fs.symlink(target,link,process.platform==='win32'?'junction':'dir');
    assert.equal((await fs.lstat(link)).isSymbolicLink(),true);
    assert.equal(await fs.realpath(link),await fs.realpath(target));
    await assert.rejects(backupProfile(root,target),/符号链接/);
});
test('corrupt backup cannot produce valid recovery manifest',async t=>{
    const {root,target}=await fixture(t),b=await backupProfile(root,target);
    await fs.writeFile(path.join(b.path,'workspace','projects.json'),'tampered');
    await assert.rejects(restoreProfile(b.path,target),/校验失败/);
    const dirs=(await fs.readdir(target)).filter(x=>x.startsWith('PAIS-restored-'));
    assert.equal(dirs.length,1);await assert.rejects(fs.stat(path.join(target,dirs[0],'backup-manifest.json')));
});
test('manifest traversal and duplicates are rejected before creating recovery folder',async t=>{
    const {root,target}=await fixture(t),b=await backupProfile(root,target),p=path.join(b.path,'backup-manifest.json');
    const m=JSON.parse(await fs.readFile(p,'utf8'));
    await fs.writeFile(p,JSON.stringify({...m,files:[...m.files,{...m.files[0],path:'workspace/../outside'}]}));
    await assert.rejects(restoreProfile(b.path,target),/无效或重复/);
    await fs.writeFile(p,JSON.stringify({...m,files:[...m.files,m.files[0]]}));
    await assert.rejects(restoreProfile(b.path,target),/无效或重复/);
    assert.equal((await fs.readdir(target)).length,1);
});
