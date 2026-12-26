import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

export class LabError extends Error {
  constructor(message, code = 3) { super(message); this.code = code; }
}
export function requireThat(ok, message, code = 3) { if (!ok) throw new LabError(message, code); }
export const sha = value => createHash('sha256').update(value).digest('hex');
export const fullSha = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
export const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
export const stamp = () => new Date().toISOString();
export const id = () => randomUUID();
export const json = value => JSON.stringify(value, null, 2) + '\n';
export const exists = file => { try { fs.lstatSync(file); return true; } catch (e) { if (e.code === 'ENOENT') return false; throw e; } };
// Validate JSON before JSON.parse: duplicate keys, including escaped equivalents,
// must not be silently collapsed by JavaScript's parser.
export function strictJson(text) {
  requireThat(typeof text === 'string' && Buffer.byteLength(text) <= 2 * 1024 * 1024, 'JSON size invalid', 4);
  let i = 0;
  const ws = () => { while (/[\x20\t\r\n]/.test(text[i] ?? 'x')) i++; };
  const token = () => {
    ws(); const m = /"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y;
    m.lastIndex = i; const found = m.exec(text); requireThat(found, 'Invalid JSON string', 4); i = m.lastIndex; return JSON.parse(found[0]);
  };
  const value = depth => {
    requireThat(depth < 100, 'JSON nesting limit', 4); ws();
    if (text[i] === '{') {
      i++; ws(); const keys = new Set(); if (text[i] === '}') { i++; return; }
      while (true) { const k = token(); requireThat(!keys.has(k), 'Duplicate JSON key', 4); keys.add(k); ws(); requireThat(text[i++] === ':', 'Invalid JSON object', 4); value(depth + 1); ws(); const end = text[i++]; if (end === '}') return; requireThat(end === ',', 'Invalid JSON object', 4); }
    }
    if (text[i] === '[') {
      i++; ws(); if (text[i] === ']') { i++; return; }
      while (true) { value(depth + 1); ws(); const end = text[i++]; if (end === ']') return; requireThat(end === ',', 'Invalid JSON array', 4); }
    }
    if (text[i] === '"') { token(); return; }
    const m = /(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/y; m.lastIndex = i; requireThat(m.exec(text), 'Invalid JSON value', 4); i = m.lastIndex;
  };
  value(0); ws(); requireThat(i === text.length, 'Trailing JSON data', 4); return JSON.parse(text);
}
export function keys(value, expected, label) {
  requireThat(value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).sort().join('\0') === [...expected].sort().join('\0'), label + ' fields invalid', 4);
  return value;
}
export function canonical(p, missing = false) {
  requireThat(typeof p === 'string' && path.isAbsolute(p) && path.normalize(p) === p && !p.startsWith('\\\\'), 'Explicit normalized local absolute path required', 2);
  let cur = p;
  while (true) {
    if (exists(cur)) {
      const s = fs.lstatSync(cur); requireThat(!s.isSymbolicLink(), 'Symlink/junction path rejected', 4);
      const actual = fs.realpathSync.native(cur);
      const equivalent = process.platform === 'win32' && (path.relative(actual, cur) === '' ||
        (cur === path.parse(cur).root && actual.toLowerCase() === cur.slice(0,-1).toLowerCase()));
      requireThat(actual === cur || equivalent, 'Noncanonical path rejected: '+cur+' -> '+actual, 4);
    } else requireThat(missing && cur === p, 'Path missing', 4);
    const parent = path.dirname(cur); if (parent === cur) break; cur = parent;
  }
  return p;
}
export function read(file) {
  canonical(file); requireThat(fs.lstatSync(file).isFile(), 'State not a regular file', 4);
  return strictJson(fs.readFileSync(file, 'utf8'));
}
export function atomic(file, value) {
  canonical(path.dirname(file)); if (exists(file)) { canonical(file); requireThat(fs.lstatSync(file).isFile(), 'State not a regular file', 4); read(file); }
  const temporary = file + '.' + id() + '.tmp';
  const descriptor = fs.openSync(temporary, 'wx', 0o600);
  try { fs.writeFileSync(descriptor, json(value), 'utf8'); fs.fsyncSync(descriptor); } finally { fs.closeSync(descriptor); }
  try {
    if (exists(file)) {
      const prev = file + '.prev';
      if (exists(prev)) { canonical(prev); requireThat(fs.lstatSync(prev).isFile(), 'Invalid backup', 4); }
      const backup = prev + '.' + id() + '.tmp'; fs.copyFileSync(file, backup, fs.constants.COPYFILE_EXCL);
      fs.renameSync(backup, prev);
    }
    fs.renameSync(temporary, file);
  } finally { if (exists(temporary)) fs.unlinkSync(temporary); }
}
export const statePath = (root, name) => path.join(root, 'state', name);
export function withLock(root, callback) {
  const lock = statePath(root, 'writer.lock'); const owner = { schema: 'pais/r1-lab-lock/1', pid: process.pid, id: id(), at: stamp() };
  canonical(path.dirname(lock));
  let fd;
  try { fd = fs.openSync(lock, 'wx', 0o600); } catch (e) { if (e.code === 'EEXIST') throw new LabError('Writer lock present; inspect/recover, never blindly delete', 4); throw e; }
  try { fs.writeFileSync(fd, json(owner)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  return Promise.resolve().then(callback).finally(() => {
    const actual = read(lock); requireThat(actual.id === owner.id, 'Lock ownership changed', 4); fs.unlinkSync(lock);
  });
}
