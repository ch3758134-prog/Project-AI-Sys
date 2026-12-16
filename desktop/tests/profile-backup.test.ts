import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { backupProfile,restoreProfile } from '../src/main/profile-backup.ts';
import { Workspaces } from '../src/main/workspace.ts';
import { Projects } from '../src/main/projects.ts';
import { newItem } from '../src/shared/workspace.ts';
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

test('an incomplete but valid-looking manifest cannot silently omit existing application data',async t=>{
    const {root,target}=await fixture(t),b=await backupProfile(root,target),manifest=path.join(b.path,'backup-manifest.json');
    const m=JSON.parse(await fs.readFile(manifest,'utf8'));
    m.files=m.files.filter((e:{path:string})=>e.path!=='workspace/record-revisions/a.json');
    await fs.writeFile(manifest,JSON.stringify(m));
    await assert.rejects(restoreProfile(b.path,target),/资料范围不一致/);
    assert.equal((await fs.readdir(target)).length,1);
});
test('real project stores and exact historical citations recover independently without changing originals',async t=>{
    const {root,target}=await fixture(t),workspace=path.join(root,'workspace');
    const projects=new Projects(workspace);await projects.load();
    const first=(await projects.add('研发项目','','','')).at(-1)!;
    const second=(await projects.add('研究项目','','','')).at(-1)!;
    const store=new Workspaces(workspace);
    const text=await fs.readFile(new URL('../../project/design/GIT_FIRST_PRODUCT_DECISIONS.md',import.meta.url),'utf8');
    const original=(await store.put(first.id,{...newItem('knowledge'),title:'实际设计原件',body:text})).items[0];
    const ref={route:'item:'+original.id,revision:original.updated,location:'正文 : 1',title:original.title,quote:text.split('\n')[0]};
    const note=(await store.put(first.id,{...newItem('knowledge'),title:'已选原件研究',body:'隔离验证记录',references:[ref]})).items.find(i=>i.id!==original.id)!;
    await store.put(first.id,{...original,body:text+'\n新修订'});
    await store.put(second.id,{...newItem('knowledge'),title:'独立项目资料',body:'仅第二项目'});
    const backup=await backupProfile(root,target);
    const restored=await restoreProfile(backup.path,target);
    const recoveredWorkspace=path.join(restored.path,'workspace');
    const recoveredProjects=new Projects(recoveredWorkspace);await recoveredProjects.load();
    assert.deepEqual(recoveredProjects.list(),projects.list());
    const recovered=new Workspaces(recoveredWorkspace),a=await recovered.load(first.id),b=await recovered.load(second.id);
    assert.deepEqual(a.items.find(i=>i.id===note.id)?.references,[ref]);
    assert.equal((await recovered.readRecordRevision(first.id,original.id,original.updated)).body,text);
    assert.equal(b.items.length,1);assert.equal(b.items[0].title,'独立项目资料');
    await assert.rejects(recovered.readRecordRevision(second.id,original.id,original.updated));
    await recovered.put(first.id,{...note,body:'只修改恢复副本'});
    assert.equal((await store.load(first.id)).items.find(i=>i.id===note.id)?.body,'隔离验证记录');
    assert.equal((await store.load(second.id)).items[0].body,'仅第二项目');
    assert.notEqual(restored.path,root);assert.notEqual(restored.path,backup.path);
});
