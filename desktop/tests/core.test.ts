import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { decodeSource, readSource, scoped, tree } from '../src/main/files.ts';
import { applyCandidate, comparison, originRepo, validBranch, state, versionSource, verifyRoot } from '../src/main/git.ts';
import { Projects } from '../src/main/projects.ts';
import type { Engineering } from '../src/shared/types.ts';
function cmd(root: string, ...args: string[]) { return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }
async function temp(t: {
    after: (f: () => Promise<void>) => void;
}) { const root = await fs.mkdtemp(path.join(os.tmpdir(), 'pais-test-')); t.after(() => fs.rm(root, { recursive: true, force: true })); return root; }
async function repo(t: {
    after: (f: () => Promise<void>) => void;
}) {
    const root = await temp(t);
    cmd(root, 'init', '-b', 'formal');
    cmd(root, 'config', 'user.name', 'Test');
    cmd(root, 'config', 'user.email', 'test@example.invalid');
    cmd(root, 'config', 'core.autocrlf', 'false');
    cmd(root, 'config', 'commit.gpgsign', 'false');
    cmd(root, 'config', 'core.symlinks', 'false');
    await fs.writeFile(path.join(root, '.gitignore'), 'vendor/\nObjects/\n');
    await fs.mkdir(path.join(root, 'src'));
    await fs.writeFile(path.join(root, 'src/main.c'), '/* 中文 */\nint value = 1;\n');
    cmd(root, 'add', '.');
    cmd(root, 'commit', '-m', '正式基础版本');
    const base = cmd(root, 'rev-parse', 'HEAD');
    cmd(root, 'switch', '-c', 'candidate');
    await fs.writeFile(path.join(root, 'src/main.c'), '/* 中文 */\nint value = 2;\n');
    await fs.writeFile(path.join(root, 'src/gpio.h'), '/* GPIO */\n');
    cmd(root, 'add', '.');
    cmd(root, 'commit', '-m', '候选驱动');
    const target = cmd(root, 'rev-parse', 'HEAD');
    cmd(root, 'update-ref', 'refs/pais/candidates/candidate', target);
    cmd(root, 'switch', 'formal');
    await fs.mkdir(path.join(root, 'vendor'));
    await fs.writeFile(path.join(root, 'vendor/sdk.bin'), Buffer.from([0, 1, 2, 255]));
    await fs.mkdir(path.join(root, 'Objects'));
    await fs.writeFile(path.join(root, 'Objects/test.axf'), Buffer.from([20, 40, 0, 200]));
    const m: Engineering = { id: 'e', name: 'Test', root, repo: 'example/test', candidateBranch: 'candidate', entry: '' };
    return { root, base, target, m };
}
test('UTF-8 Chinese and LF are preserved', () => { const s = decodeSource('main.c', Buffer.from('/* 中文 */\n')); assert.equal(s.encoding, 'UTF-8'); assert.equal(s.eol, 'LF'); assert.equal(s.text, '/* 中文 */\n'); });
test('BOM and mixed newline are disclosed', () => { const s = decodeSource('a.c', Buffer.from('\ufeff中文\r\nabc\n')); assert.equal(s.encoding, 'UTF-8 BOM'); assert.equal(s.eol, 'CRLF + LF'); assert.equal(s.warnings.length, 2); });
test('GB18030 is a guess, never a rewrite', () => { const b = Buffer.from([0xd6, 0xd0, 0xce, 0xc4]); const s = decodeSource('a.c', b); assert.equal(s.text, '中文'); assert.match(s.encoding, /推测/); });
test('binary is rejected', () => assert.throws(() => decodeSource('x.bin', Buffer.from([0, 1, 2, 255]))));
test('paths cannot escape project or expose git internals', async (t) => { const root = await temp(t); for (const p of ['../secret', '.git/config', 'C:/secret', 'a\\b', 'a/../b', '/etc/passwd'])
    await assert.rejects(scoped(root, p)); await fs.symlink(os.tmpdir(), path.join(root, 'link'), process.platform === 'win32' ? 'junction' : 'dir'); await assert.rejects(scoped(root, 'link')); await fs.writeFile(path.join(root, 'hello.c'), '中文'); assert.equal((await readSource(root, 'hello.c')).text, '中文'); assert.equal((await tree(root, '')).find(x => x.name === 'link')?.kind, 'link'); });
test('origin and refs are restricted', () => { assert.equal(originRepo('https://github.com/a/b.git'), 'a/b'); assert.equal(originRepo('git@github.com:a/b.git'), 'a/b'); assert.equal(originRepo('https://github.com.evil/a/b.git'), ''); for (const ref of ['-x', 'a/../b', 'a//b', 'a.lock', 'refs/*'])
    assert.equal(validBranch(ref), false); });
test('candidate preview and apply do not commit, stage, or overwrite ignored SDK', async (t) => { const { root, base, target, m } = await repo(t); const c = await comparison(m, 'candidate'); assert.equal(c.canApply, true); assert.deepEqual(c.changes.map(x => x.path).sort(), ['src/gpio.h', 'src/main.c']); assert.match((await versionSource(m, 'src/main.c', 'candidate')).text, /value = 2/); assert.match((await versionSource(m, 'src/main.c', 'head')).text, /value = 1/); const index = await fs.readFile(path.join(root, '.git/index')); const s = await applyCandidate(m, base, target); assert.equal(s.head, base); assert.equal(s.branch, 'formal'); assert.equal(s.dirty, true); assert.equal(cmd(root, 'diff', '--cached', '--name-only'), ''); assert.deepEqual(await fs.readFile(path.join(root, '.git/index')), index); assert.deepEqual(await fs.readFile(path.join(root, 'vendor/sdk.bin')), Buffer.from([0, 1, 2, 255])); assert.deepEqual(await fs.readFile(path.join(root, 'Objects/test.axf')), Buffer.from([20, 40, 0, 200])); assert.match((await readSource(root, 'src/main.c')).text, /value = 2/); assert.ok((await comparison(m, 'working')).changes.some(x => x.status === '?' && x.path === 'src/gpio.h')); });
test('dirty or staged work is protected', async (t) => { const { root, base, target, m } = await repo(t); await fs.writeFile(path.join(root, 'src/main.c'), 'local change\n'); cmd(root, 'add', 'src/main.c'); await assert.rejects(applyCandidate(m, base, target)); assert.equal((await fs.readFile(path.join(root, 'src/main.c'), 'utf8')), 'local change\n'); assert.equal(cmd(root, 'diff', '--cached', '--name-only'), 'src/main.c'); });
test('preview and apply protect ignored files introduced after the initial review', async (t) => {
    const { root, base, target, m } = await repo(t);
    const review = await comparison(m, 'candidate'); assert.equal(review.canApply, true);
    const index = await fs.readFile(path.join(root, '.git/index'));
    await fs.writeFile(path.join(root, '.git/info/exclude'), 'src/gpio.h\n');
    await fs.writeFile(path.join(root, 'src/gpio.h'), 'local preserved\n');
    assert.equal((await state(m)).dirty, false);
    const blocked = await comparison(m, 'candidate');
    assert.equal(blocked.canApply, false); assert.match(blocked.reason, /同名/);
    assert.deepEqual(blocked.changes, review.changes);
    await assert.rejects(applyCandidate(m, base, target), /同名/);
    assert.equal(await fs.readFile(path.join(root, 'src/gpio.h'), 'utf8'), 'local preserved\n');
    assert.match(await fs.readFile(path.join(root, 'src/main.c'), 'utf8'), /value = 1/);
    assert.equal(cmd(root, 'rev-parse', 'HEAD'), base);
    assert.deepEqual(await fs.readFile(path.join(root, '.git/index')), index);
});
test('Windows candidate apply protects a case-only alias of an ignored local file', { skip: process.platform !== 'win32' }, async (t) => {
    const { root, base, target, m } = await repo(t);
    const alias = path.join(root, 'src', 'GPIO.H');
    await fs.writeFile(alias, 'local preserved\n');
    await fs.writeFile(path.join(root, '.git', 'info', 'exclude'), 'src/GPIO.H\n');
    assert.equal((await state(m)).dirty, false);
    const blocked = await comparison(m, 'candidate');
    assert.equal(blocked.canApply, false);
    assert.match(blocked.reason, /同名/);
    await assert.rejects(applyCandidate(m, base, target), /同名/);
    assert.equal(await fs.readFile(alias, 'utf8'), 'local preserved\n');
    assert.equal(cmd(root, 'rev-parse', 'HEAD'), base);
});
test('diverged history cannot be applied', async (t) => { const { root, target, m } = await repo(t); await fs.writeFile(path.join(root, 'local.txt'), 'owner'); cmd(root, 'add', 'local.txt'); cmd(root, 'commit', '-m', 'owner version'); const newBase = cmd(root, 'rev-parse', 'HEAD'); assert.equal((await comparison(m, 'candidate')).canApply, false); await assert.rejects(applyCandidate(m, newBase, target)); assert.equal(cmd(root, 'rev-parse', 'HEAD'), newBase); });
test('reviewed target must still match actual candidate', async (t) => { const { root, base, target, m } = await repo(t); cmd(root, 'update-ref', 'refs/pais/candidates/candidate', base); await assert.rejects(applyCandidate(m, base, target)); assert.match(await fs.readFile(path.join(root, 'src/main.c'), 'utf8'), /value = 1/); });
test('candidate symlink is blocked', async (t) => { const { root, base, m } = await repo(t); cmd(root, 'switch', 'candidate'); const blob = execFileSync('git', ['-C', root, 'hash-object', '-w', '--stdin'], { input: 'outside-target', encoding: 'utf8' }).trim(); cmd(root, 'update-index', '--add', '--cacheinfo', '120000,' + blob + ',bad'); cmd(root, 'commit', '-m', 'bad link'); const target = cmd(root, 'rev-parse', 'HEAD'); cmd(root, 'update-ref', 'refs/pais/candidates/candidate', target); cmd(root, 'switch', 'formal'); await assert.rejects(applyCandidate(m, base, target), /特殊文件/); await assert.rejects(fs.lstat(path.join(root, 'bad'))); });
test('project association persists and removal does not delete engineering files', async (t) => { const dir = await temp(t), { root } = await repo(t); const store = new Projects(dir); await store.load(); assert.deepEqual(store.list(), []); await store.add('Independent project', '', '', ''); const p = store.list()[0]; assert.equal(p.name, 'Independent project'); await store.associate(p.id, 'Test', root, 'candidate', ''); const e = store.list()[0].engines[0]; assert.equal(e.root, await fs.realpath(root)); const again = new Projects(dir); await again.load(); assert.equal(again.list()[0].engines.length, 1); await assert.rejects(again.associate(p.id, 'Duplicate', root, 'candidate', '')); await again.remove(p.id, e.id); assert.equal(again.list()[0].engines.length, 0); assert.match(await fs.readFile(path.join(root, 'src/main.c'), 'utf8'), /value = 1/); await assert.rejects(verifyRoot(path.join(root, 'src'))); });
test('assume-unchanged cannot conceal local changes during apply', async (t) => { const { root, base, target, m } = await repo(t); cmd(root, 'update-index', '--assume-unchanged', 'src/main.c'); await fs.writeFile(path.join(root, 'src/main.c'), 'local hidden\n'); await assert.rejects(applyCandidate(m, base, target), /assume-unchanged/); assert.equal(await fs.readFile(path.join(root, 'src/main.c'), 'utf8'), 'local hidden\n'); });
test('in-progress merge marker blocks apply', async (t) => { const { root, base, target, m } = await repo(t); await fs.writeFile(path.join(root, '.git/MERGE_HEAD'), target + '\n'); await assert.rejects(applyCandidate(m, base, target), /MERGE_HEAD/); assert.equal(cmd(root, 'rev-parse', 'HEAD'), base); });

test('candidate patch paths remain identical to the review under custom diff prefixes', async (t) => {
    for (const [key, value] of [
        ['diff.noprefix', 'true'],
        ['diff.srcPrefix', 'custom/extra/'],
        ['diff.dstPrefix', 'custom/extra/'],
        ['diff.mnemonicPrefix', 'true'],
    ]) {
        await t.test(key, async sub => {
            const { root, base, target, m } = await repo(sub);
            cmd(root, 'config', key, value);
            await fs.writeFile(path.join(root, '.git/info/exclude'), '/main.c\n');
            const original = await fs.readFile(path.join(root, 'src/main.c'));
            await fs.writeFile(path.join(root, 'main.c'), original);
            assert.equal((await state(m)).dirty, false);
            const review = await comparison(m, 'candidate');
            assert.equal(review.canApply, true);
            assert.deepEqual(review.changes.map(x => x.path).sort(), ['src/gpio.h', 'src/main.c']);
            const index = await fs.readFile(path.join(root, '.git/index'));
            const applied = await applyCandidate(m, base, target);
            assert.equal(applied.head, base);
            assert.equal(applied.branch, 'formal');
            assert.equal(applied.dirty, true);
            assert.deepEqual(await fs.readFile(path.join(root, 'main.c')), original);
            assert.equal(await fs.readFile(path.join(root, 'src/main.c'), 'utf8'), '/* 中文 */\nint value = 2;\n');
            assert.equal(await fs.readFile(path.join(root, 'src/gpio.h'), 'utf8'), '/* GPIO */\n');
            await assert.rejects(fs.lstat(path.join(root, 'gpio.h')), { code: 'ENOENT' });
            await assert.rejects(fs.lstat(path.join(root, 'extra')), { code: 'ENOENT' });
            assert.deepEqual(await fs.readFile(path.join(root, '.git/index')), index);
            assert.equal(cmd(root, 'config', key), value);
        });
    }
});

test('working and committed engineering text readers reject LFS pointers instead of previewing fake source',async t=>{
 const {root,m}=await repo(t);
 const file='src/pointer.c',pointer='version https://git-lfs.github.com/spec/v1\noid sha256:'+'a'.repeat(64)+'\nsize 12345\n';
 await fs.writeFile(path.join(root,file),pointer);
 await assert.rejects(readSource(root,file),/Git LFS 指针/);
 cmd(root,'add',file);cmd(root,'commit','-m','pointer fixture');
 await assert.rejects(versionSource(m,file,'head'),/Git LFS 指针/);
 assert.equal(await fs.readFile(path.join(root,file),'utf8'),pointer);
});
