import { build } from 'esbuild';
await build({ entryPoints: { 'read-worker': 'src/main/desktop-read-worker.mjs', main: 'src/main/main.ts', preload: 'src/main/preload.ts' }, bundle: true, platform: 'node', format: 'cjs', outdir: 'dist', outExtension: {'.js': '.cjs'}, external: ['electron'], target: 'node22', sourcemap: true });
