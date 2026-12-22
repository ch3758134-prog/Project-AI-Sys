import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { assertNotLfsPointer, validateRelative } from './files.ts';
import type { Source } from '../shared/types.ts';

/** Immutable remote document cache. The key includes repo, exact commit and path. */
export class DocumentCache {
    private readonly root: string;
    constructor(root: string) { this.root = root; }
    async read(repo: string, sha: string, relative: string, fetchSource: () => Promise<Source>): Promise<Source> {
        if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo) || !/^[a-f0-9]{40}$/.test(sha)) throw new Error('无效资料来源');
        validateRelative(relative);
        const key = JSON.stringify([repo.toLowerCase(), sha, relative]);
        const digest = (s: string) => createHash('sha256').update(s).digest('hex');
        const file = path.join(this.root, digest(key) + '.json');
        let cached: Source | undefined;
        try {
            const value = JSON.parse(await fs.readFile(file, 'utf8'));
            if (value.key === key && value.source?.path === relative && typeof value.source.text === 'string' &&
                value.hash === digest(JSON.stringify(value.source)) && typeof value.source.encoding === 'string' &&
                typeof value.source.eol === 'string' && typeof value.source.size === 'number' && Array.isArray(value.source.warnings)) cached = value.source as Source;
        } catch(e) {
            if ((e as NodeJS.ErrnoException).code && (e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
        }
        if (cached) {
            assertNotLfsPointer(cached.text);
            return cached;
        }
        const source = await fetchSource();
        if (source.path !== relative || typeof source.text !== 'string' || source.size > 1000000) throw new Error('资料内容与请求不一致');
        assertNotLfsPointer(source.text);
        await fs.mkdir(this.root, {recursive:true});
        const temp = file + '.' + randomUUID() + '.tmp';
        try {
            await fs.writeFile(temp, JSON.stringify({key, source, hash:digest(JSON.stringify(source))}), {flag:'wx'});
            await fs.rename(temp, file);
        } finally { await fs.rm(temp,{force:true}); }
        return source;
    }
}
