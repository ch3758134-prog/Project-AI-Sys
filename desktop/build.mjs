import { build } from 'esbuild';
await build({ entryPoints: { main: 'src/main/main.ts', preload: 'src/main/preload.ts' }, bundle: true, platform: 'node', format: 'cjs', outdir: 'dist', outExtension: {'.js': '.cjs'}, external: ['electron'], target: 'node22', sourcemap: true });
