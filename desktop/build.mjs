import { build } from 'esbuild';
await build({ entryPoints: { main: 'src/main/main.ts', preload: 'src/main/preload.ts' }, bundle: true, platform: 'node', format: 'cjs', outdir: 'dist', outExtension: {'.js': '.cjs'}, external: ['electron'], target: 'node22', sourcemap: true });
// Only the helper inspects real Git paths. Use native Windows realpath semantics
// even when Electron loads this bundle from app.asar.
await build({
  entryPoints:{'sync-worker':'src/main/sync-worker.mjs','read-worker':'src/main/desktop-read-worker.mjs'},
  bundle:true,platform:'node',format:'cjs',outdir:'dist',outExtension:{'.js':'.cjs'},
  alias:{'node:fs':'original-fs'},external:['original-fs'],target:'node22',sourcemap:true
});
