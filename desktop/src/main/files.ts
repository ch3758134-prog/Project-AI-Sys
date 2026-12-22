import fs from 'node:fs/promises';
import path from 'node:path';
import { TextDecoder } from 'node:util';
import type { FileItem, Source } from '../shared/types.ts';
// 只读取明确关联的工程；不跟随符号链接、junction 或 .git。
export function validateRelative(relative: string, allowRoot = false): void {
    if (relative === '' && allowRoot)
        return;
    if (typeof relative !== 'string' || relative.length > 2048 || relative.includes('\\') || relative.includes(':') || /[\x00-\x1f]/.test(relative) || relative.split('/').some(x => !x || x === '.' || x === '..' || x.toLowerCase() === '.git'))
        throw new Error('无效工程相对路径');
}
export async function scoped(root: string, relative: string): Promise<string> {
    validateRelative(relative, true);
    const base = await fs.realpath(root);
    let cursor = base;
    for (const part of relative.split('/').filter(Boolean)) {
        cursor = path.join(cursor, part);
        const st = await fs.lstat(cursor);
        if (st.isSymbolicLink())
            throw new Error('不跟随链接或 junction');
    }
    const actual = await fs.realpath(cursor);
    const diff = path.relative(base, actual);
    if (diff === '..' || diff.startsWith('..' + path.sep) || path.isAbsolute(diff))
        throw new Error('路径超出工程范围');
    return actual;
}
export function assertNotLfsPointer(text: string): void {
    // Conservative prefix guard; not a parser or proof of the LFS payload.
    if (['https://git-lfs.github.com/spec/v1','https://hawser.github.com/spec/v1','http://git-media.io/v/2'].some(version=>text.startsWith('version '+version)))
        throw Error('该版本是 Git LFS 指针，请打开原件获取实际资料');
}
export function decodeSource(relative: string, bytes: Buffer, maxBytes = 2 * 1024 * 1024): Source {
    if (bytes.length > maxBytes)
        throw new Error('文件超过阅读上限，请打开原件');
    let encoding = 'UTF-8', text: string;
    const warnings: string[] = [];
    if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
        encoding = 'UTF-8 BOM';
        warnings.push('含 UTF-8 BOM');
    }
    if (bytes[0] === 0xff && bytes[1] === 0xfe)
        encoding = 'UTF-16LE BOM';
    if (bytes[0] === 0xfe && bytes[1] === 0xff)
        encoding = 'UTF-16BE BOM';
    try {
        text = new TextDecoder(encoding.startsWith('UTF-16LE') ? 'utf-16le' : encoding.startsWith('UTF-16BE') ? 'utf-16be' : 'utf-8', { fatal: true }).decode(bytes);
    }
    catch {
        try {
            text = new TextDecoder('gb18030', { fatal: true }).decode(bytes);
            encoding = 'GB18030（推测）';
            warnings.push('非有效 UTF-8，按 GB18030 尝试解码，未修改文件');
        }
        catch {
            throw new Error('非支持的文本编码或二进制文件');
        }
    }
    assertNotLfsPointer(text);
    if (text.includes('\0') || /[\x01-\x08\x0b\x0c\x0e-\x1f]/.test(text))
        throw new Error('二进制文件不按文本读取');
    const crlf = (text.match(/\r\n/g) || []).length, loneLF = (text.replace(/\r\n/g, '').match(/\n/g) || []).length, loneCR = (text.replace(/\r\n/g, '').match(/\r/g) || []).length;
    const eol = [crlf && 'CRLF', loneLF && 'LF', loneCR && 'CR'].filter(Boolean).join(' + ') || '无换行';
    if ([crlf, loneLF, loneCR].filter(Boolean).length > 1)
        warnings.push('混合换行符');
    if (encoding !== 'UTF-8' && !warnings.length)
        warnings.push('非 UTF-8 无 BOM');
    return { path: relative, text, encoding, eol, size: bytes.length, warnings };
}
export async function readSource(root: string, relative: string): Promise<Source> {
    const p = await scoped(root, relative);
    const st = await fs.stat(p);
    if (!st.isFile() || st.size > 2 * 1024 * 1024)
        throw new Error('不是受支持的文本文件或文件过大');
    const h = await fs.open(p, 'r');
    try {
        const buf = Buffer.alloc(st.size + 1);
        const { bytesRead } = await h.read(buf, 0, buf.length, 0);
        return decodeSource(relative, buf.subarray(0, bytesRead));
    }
    finally {
        await h.close();
    }
}
export async function tree(root: string, relative: string): Promise<FileItem[]> {
    const p = await scoped(root, relative);
    const items = await fs.readdir(p, { withFileTypes: true });
    return items.filter(x => !['.git', 'node_modules', 'Objects', 'Listings', 'dist', 'out'].includes(x.name)).map(x => ({ name: x.name, path: relative ? relative + '/' + x.name : x.name, kind: x.isSymbolicLink() ? 'link' : x.isDirectory() ? 'dir' : 'file' } as FileItem)).sort((a, b) => (a.kind === 'dir' ? 0 : 1) - (b.kind === 'dir' ? 0 : 1) || a.name.localeCompare(b.name, 'zh-CN')).slice(0, 2000);
}
