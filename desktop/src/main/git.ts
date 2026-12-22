import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import type { Engineering, GitState, Comparison, Change, Source } from '../shared/types.ts';
import { validateRelative, decodeSource, readSource } from './files.ts';
const run = promisify(execFile);
const SHA = /^[a-f0-9]{40}$/;
export function validRepo(s: string): boolean { return typeof s === 'string' && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(s) && !s.split('/').some(x => x === '.' || x === '..'); }
export function validBranch(s: string): boolean { return typeof s === 'string' && /^[A-Za-z0-9][A-Za-z0-9_./-]{0,180}$/.test(s) && !s.includes('..') && !s.split('/').some(x => !x || x.startsWith('.') || x.endsWith('.') || x.endsWith('.lock')); }
export function originRepo(s: string): string { const m = s.trim().match(/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?\/?$/i); return m && validRepo(m[1]) ? m[1] : ''; }
// 不执行 shell，不启用仓库 hooks / 外部 diff / 文本转换。
export async function git(root: string, args: string[], limit = 8 * 1024 * 1024, timeout = 30000): Promise<Buffer> {
    const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0', GIT_LITERAL_PATHSPECS: '1', GIT_NO_LAZY_FETCH: '1' };
    for(const key of Object.keys(env))if(/^(GIT_DIR|GIT_WORK_TREE|GIT_INDEX_FILE|GIT_COMMON_DIR|GIT_OBJECT_DIRECTORY|GIT_ALTERNATE_OBJECT_DIRECTORIES|GIT_NAMESPACE|GIT_CONFIG_COUNT|GIT_CONFIG_PARAMETERS|GIT_CONFIG_KEY_\d+|GIT_CONFIG_VALUE_\d+)$/.test(key))delete (env as NodeJS.ProcessEnv)[key];
    const r = await run('git', ['-C', root, '--no-replace-objects', '-c', 'core.hooksPath=' + (process.platform === 'win32' ? 'NUL' : '/dev/null'), '-c', 'core.fsmonitor=false', '-c', 'protocol.ext.allow=never', '-c', 'protocol.file.allow=never', ...args], { encoding: 'buffer', maxBuffer: limit, timeout, windowsHide: true, env });
    return r.stdout as Buffer;
}
const txt = async (root: string, args: string[]) => (await git(root, args)).toString('utf8').trimEnd();
export async function verifyRoot(root: string): Promise<string> {
    const real = await fs.realpath(root);
    const gitRoot = await fs.realpath(await txt(real, ['rev-parse', '--show-toplevel']));
    if (path.relative(real, gitRoot) !== '')
        throw new Error('请选择 Git 仓库根目录');
    return real;
}
const candidateRef = (m: Engineering) => { if (!validBranch(m.candidateBranch))
    throw new Error('候选分支未配置或不合法'); return 'refs/pais/candidates/' + m.candidateBranch; };
async function resolve(root: string, ref: string): Promise<string | null> { try {
    const sha = await txt(root, ['rev-parse', '--verify', ref + '^{commit}']);
    return SHA.test(sha) ? sha : null;
}
catch {
    return null;
} }
export async function state(m: Engineering): Promise<GitState> {
    await verifyRoot(m.root);
    const head = await resolve(m.root, 'HEAD');
    if (!head)
        throw new Error('仓库尚无提交');
    const branch = await txt(m.root, ['rev-parse', '--abbrev-ref', 'HEAD']);
    const origin = await txt(m.root, ['config', '--get', 'remote.origin.url']).catch(() => '');
    const changes = await txt(m.root, ['status', '--porcelain=v1', '--untracked-files=all', '--ignore-submodules=none']);
    const history = await txt(m.root, ['log', '-40', '--format=%h  %ad  %s', '--date=short']);
    const candidate = m.candidateBranch ? await resolve(m.root, candidateRef(m)) : null;
    let mergeBase: null | string = null, comparison = '未获取候选';
    if (candidate) {
        mergeBase = await txt(m.root, ['merge-base', head, candidate]).catch(() => null);
        comparison = candidate === head ? '相同版本' : mergeBase === head ? '候选基于本地 HEAD' : mergeBase === candidate ? '候选落后' : '历史分叉或不相关';
    }
    return { branch, head, origin, changes, history, dirty: !!changes, candidate, comparison, mergeBase };
}
export async function fetchCandidate(m: Engineering): Promise<GitState> {
    const s = await state(m);
    if (!validBranch(m.candidateBranch))
        throw new Error('候选分支无效');
    if (!validRepo(m.repo) || originRepo(s.origin).toLowerCase() !== m.repo.toLowerCase())
        throw new Error('仅支持已关联、origin 一致的 GitHub 仓库');
    // 只更新专用本地候选引用，不写工作树、不修改正式分支、不自动合并。
    await git(m.root, ['-c', 'protocol.https.allow=always', '-c', 'protocol.ssh.allow=never', '-c', 'http.followRedirects=false', 'fetch', '--no-tags', '--no-recurse-submodules', '--no-auto-maintenance', '--no-write-fetch-head', 'https://github.com/' + m.repo + '.git', 'refs/heads/' + m.candidateBranch + ':' + candidateRef(m)], 1024 * 1024, 120000);
    return state(m);
}
export function parseChanges(buf: Buffer): Change[] {
    const fields = buf.toString('utf8').split('\0');
    if (fields.pop() !== '')
        throw new Error('Git 差异输出不完整');
    const items: Change[] = [];
    for (let i = 0; i < fields.length;) {
        const status = fields[i++], first = fields[i++];
        if (!first)
            throw new Error('无效差异路径');
        if (status.startsWith('R') || status.startsWith('C')) {
            const p = fields[i++];
            if (!p)
                throw new Error('无效重命名');
            items.push({ status, path: p, oldPath: first });
        }
        else
            items.push({ status, path: first });
    }
    return items;
}
// 预览和执行共用同一非写入检查；只有 ENOENT 才代表路径不存在。
async function lstatIfPresent(file: string) {
    try { return await fs.lstat(file); }
    catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw error;
    }
}
async function inspectCandidateApplication(m: Engineering, base: string, target: string): Promise<void> {
    for (const marker of ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply', 'sequencer', 'BISECT_LOG']) {
        const p = await txt(m.root, ['rev-parse', '--git-path', marker]);
        if (await lstatIfPresent(path.resolve(m.root, p)))
            throw new Error('Git 操作尚未结束：' + marker);
    }
    // 特殊索引状态可能隐藏本地变化，禁止自动应用。
    const indexed = (await git(m.root, ['ls-files', '-v', '-z'])).toString('utf8').split('\0');
    if (indexed.some(x => /^[a-zS] /.test(x)))
        throw new Error('索引包含 assume-unchanged 或 skip-worktree，请人工处理');
    if (await txt(m.root, ['config', '--bool', 'core.sparseCheckout']).catch(() => '') === 'true')
        throw new Error('稀疏检出不支持自动应用');
    // 拒绝链接、子模块、模式变化等，避免候选直接替换本机特殊路径。
    const raw = (await git(m.root, ['diff', '--raw', '--no-abbrev', '--no-renames', '-z', base, target, '--'])).toString('utf8').split('\0');
    raw.pop();
    for (let i = 0; i < raw.length; i += 2) {
        const match = raw[i].match(/^:(\d{6}) (\d{6}) /);
        const file = raw[i + 1];
        if (!match || !file)
            throw new Error('无法审查候选文件模式');
        validateRelative(file);
        if (![match[1], match[2]].every(x => ['000000', '100644', '100755'].includes(x)) || (match[1] !== '000000' && match[2] !== '000000' && match[1] !== match[2]))
            throw new Error('候选含特殊文件或权限变化，须人工处理：' + file);
        let p = m.root;
        for (const part of file.split('/').slice(0, -1)) {
            p = path.join(p, part);
            const st = await lstatIfPresent(p);
            if (st?.isSymbolicLink())
                throw new Error('拒绝穿过链接目录：' + file);
            if (st && !st.isDirectory())
                throw new Error('本地父路径不是目录，须人工处理：' + file);
        }
        const existing = await lstatIfPresent(path.join(m.root, file));
        if (existing?.isSymbolicLink())
            throw new Error('拒绝替换本地链接：' + file);
        if (match[1] === '000000' && existing)
            throw new Error('本地已有同名文件（可能为忽略文件）：' + file);
        if (existing && !existing.isFile())
            throw new Error('本地路径不是普通文件，须人工处理：' + file);
    }
}
export async function comparison(m: Engineering, kind: 'working' | 'candidate'): Promise<Comparison> {
    const s = await state(m);
    if (kind === 'working') {
        const changes = parseChanges(await git(m.root, ['diff', '--no-ext-diff', '--no-textconv', '--name-status', '-z', '--no-renames', 'HEAD', '--']));
        const untracked = (await git(m.root, ['ls-files', '--others', '--exclude-standard', '-z'])).toString('utf8').split('\0').filter(Boolean);
        for (const p of untracked)
            changes.push({ status: '?', path: p });
        return { base: s.head, target: 'working', changes, canApply: false, reason: '工作区变更；请在 GitHub Desktop 审查并手动提交' };
    }
    if (!s.candidate)
        throw new Error('尚未获取候选');
    const changes = parseChanges(await git(m.root, ['diff', '--no-ext-diff', '--no-textconv', '--name-status', '-z', '--no-renames', s.head, s.candidate, '--']));
    let canApply = !s.dirty && s.branch !== 'HEAD' && s.mergeBase === s.head && s.head !== s.candidate && changes.length > 0;
    let reason = canApply ? '可将候选变化写入工作区，不提交、不暂存' : s.dirty ? '本地有修改，先由你处理' : s.mergeBase !== s.head ? '候选不是本地 HEAD 的后续版本；需要人工协调' : s.branch === 'HEAD' ? '当前为 detached HEAD' : '没有可应用的变化';
    if (canApply) {
        try { await inspectCandidateApplication(m, s.head, s.candidate); }
        catch (error) {
            canApply = false;
            reason = '候选不能直接应用：' + (error instanceof Error ? error.message : '无法核实本地路径或 Git 状态');
        }
    }
    return { base: s.head, target: s.candidate, changes, canApply, reason };
}
/** Read the raw bytes of an exact regular Git blob; never accept a replacement,
 * symlink, worktree filter, or a same-sized damaged object as the original. */
export async function readCommittedBlob(root: string, sha: string, file: string, limit: number): Promise<Buffer> {
    validateRelative(file);
    if (!SHA.test(sha)) throw Error('需要确切提交');
    const run = (args: string[], max = 1024 * 1024) => git(root, ['--no-replace-objects', ...args], max);
    const actual = (await run(['rev-parse', '--verify', sha + '^{commit}'])).toString('utf8').trim();
    if (actual !== sha) throw Error('需要确切提交');
    const entry = (await run(['ls-tree', '-z', sha, '--', file])).toString('utf8');
    const m = /^(100644|100755) blob ([a-f0-9]{40})\t([^\0]+)\0$/.exec(entry);
    if (!m || m[3] !== file) throw Error('所选版本不是普通文件或原件不存在');
    const size = Number((await run(['cat-file', '-s', m[2]])).toString('utf8').trim());
    if (!Number.isSafeInteger(size) || size < 0 || size > limit) throw Error('文件超过阅读上限，请打开原件');
    const data = await run(['cat-file', 'blob', m[2]], limit + 1);
    const digest = createHash('sha1').update('blob ' + data.length + '\0').update(data).digest('hex');
    if (data.length !== size || digest !== m[2]) throw Error('Git原件字节与固定版本不一致');
    return data;
}
export async function versionSource(m: Engineering, file: string, version: 'working' | 'head' | 'candidate'): Promise<Source> {
    validateRelative(file);
    await verifyRoot(m.root);
    if (version === 'working')
        return readSource(m.root, file);
    const sha = await resolve(m.root, version === 'head' ? 'HEAD' : candidateRef(m));
    if (!sha)
        throw new Error('版本未取得');
    const raw = await readCommittedBlob(m.root, sha, file, 2 * 1024 * 1024);
    return decodeSource(file, raw);
}
// 只将已审查的后续候选差异写入干净的工作区；正式 Git 历史由人管理。
export async function applyCandidate(m: Engineering, base: string, target: string): Promise<GitState> {
    if (!SHA.test(base) || !SHA.test(target))
        throw new Error('无效版本');
    const c = await comparison(m, 'candidate');
    if (!c.canApply || c.base !== base || c.target !== target)
        throw new Error('候选或本地状态已变化，重新检查：' + c.reason);
    // 预览路径以仓库根为准；补丁前缀不得受个人 diff 配置影响，否则 apply 可能改写未审查的同名路径。
    const patch = await git(m.root, ['diff', '--binary', '--full-index', '--no-ext-diff', '--no-textconv', '--no-renames', '--src-prefix=a/', '--dst-prefix=b/', base, target, '--']);
    const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'pais-patch-'));
    const p = path.join(temp, 'candidate.patch');
    try {
        await fs.writeFile(p, patch, { flag: 'wx' });
        await git(m.root, ['apply', '--check', '-p1', '--whitespace=nowarn', p]);
        const again = await state(m);
        if (again.dirty || again.head !== base || again.candidate !== target || again.branch === 'HEAD')
            throw new Error('确认期间版本变化');
        // 忽略文件、索引标志或 Git 操作可在普通 status 不变时发生变化。
        await inspectCandidateApplication(m, base, target);
        await git(m.root, ['apply', '-p1', '--whitespace=nowarn', p]);
        const after = await state(m);
        if (after.head !== base)
            throw new Error('外部 Git 操作改变了 HEAD，请检查本地状态');
        return after;
    }
    finally {
        await fs.rm(temp, { recursive: true, force: true });
    }
}
