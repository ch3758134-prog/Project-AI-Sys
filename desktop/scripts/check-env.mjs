// Read-only preflight. Does not install dependencies or change system settings.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const mode = process.argv[2] ?? 'source';
if (!['source', 'build'].includes(mode)) {
    console.error('Usage: node scripts/check-env.mjs [source|build]');
    process.exit(2);
}
const checks = [];
function check(name, pass, detail) { checks.push({ name, pass, detail }); }
const [major, minor] = process.versions.node.split('.').map(Number);
check('Node.js', (major === 22 && minor >= 16) || major === 24, process.version + ' (22.16+ in 22.x, or 24.x LTS)');
check('Windows x64 target', process.platform === 'win32' && process.arch === 'x64' && Number(os.release().split('.')[0]) >= 10, `${process.platform}/${process.arch} ${os.release()}`);
try {
    const version = execFileSync('git', ['--version'], { encoding: 'utf8', windowsHide: true, timeout: 5000 }).trim();
    const match = version.match(/git version (\d+)\.(\d+)/);
    check('Git CLI', !!match && (Number(match[1]) > 2 || (Number(match[1]) === 2 && Number(match[2]) >= 40)), version + ' (minimum 2.40 for this candidate)');
} catch { check('Git CLI', false, 'Git for Windows must be on PATH'); }
check('Dependency lock', existsSync(path.join(root, 'package-lock.json')), 'Required for repeatable builds; first preparation must generate it.');
check('Local dependencies', ['electron', 'vite', 'tsc', 'electron-forge'].every(x => existsSync(path.join(root, 'node_modules', '.bin', x + (process.platform === 'win32' ? '.cmd' : '')))), 'Required for building, not for packaged runtime.');
for (const [i, c] of checks.entries()) {
    const optional = mode === 'source' && i >= 3;
    console.log(`[${c.pass ? 'OK' : optional ? 'PENDING' : 'FAIL'}] ${c.name}: ${c.detail}`);
}
const failed = checks.some((c, i) => !c.pass && !(mode === 'source' && i >= 3));
console.log(failed ? 'Environment NOT READY' : 'Preflight OK; not a build or runtime verification.');
process.exitCode = failed ? 1 : 0;
