// Collect only an explicitly built Windows x64 ZIP. Never publish automatically.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
const root = fileURLToPath(new URL('../', import.meta.url));
const pkg = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
const lock = await fs.readFile(path.join(root, 'package-lock.json'));
if (JSON.parse(lock).version !== pkg.version) throw new Error('Lockfile version does not match package.json.');
if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('Collect on Windows x64 only.');
const started = Number(process.argv[2]);
if (!Number.isFinite(started) || started <= 0) throw new Error('Missing build start timestamp.');
const dir = path.join(root, 'out', 'make', 'zip', 'win32', 'x64');
const candidates = [];
for (const name of await fs.readdir(dir)) {
    if (!name.endsWith('.zip')) continue;
    const source = path.join(dir, name);
    const info = await fs.stat(source);
    if (info.isFile() && info.mtimeMs >= started - 2000) candidates.push(source);
}
if (candidates.length !== 1) throw new Error('Expected exactly one freshly built ZIP. Inspect out/make.');
const output = path.join(root, 'release-candidate', `${pkg.version}-${new Date().toISOString().replace(/[:.]/g, '-')}`);
await fs.mkdir(output, { recursive: true });
const name = `Project-AI-Sys-${pkg.version}-win-x64-candidate.zip`;
const target = path.join(output, name);
await fs.copyFile(candidates[0], target);
const hash = createHash('sha256');
await pipeline(createReadStream(target), hash);
const sha256 = hash.digest('hex');
await fs.writeFile(path.join(output, 'SHA256SUMS.txt'), `${sha256}  ${name}\n`);
await fs.writeFile(path.join(output, 'manifest.json'), JSON.stringify({ product: pkg.productName, version: pkg.version, platform: 'win32-x64', state: 'CANDIDATE_NOT_RELEASED', builtAt: new Date().toISOString(), node: process.version, electron: pkg.devDependencies.electron, lockSha256: createHash('sha256').update(lock).digest('hex'), artifact: name, sha256, bytes: (await fs.stat(target)).size, runtimeAcceptance: 'NOT_RUN', signature: 'NOT_VERIFIED' }, null, 2) + '\n');
console.log('Candidate collected: ' + output);
console.log('Extract and verify the packaged EXE before acceptance. Not a released version.');
