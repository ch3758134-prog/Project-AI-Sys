import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {build as bundle} from 'esbuild';
const require=createRequire(import.meta.url);
export default defineConfig({base:'./',plugins:[react(),{name:'local-pdf-assets',async closeBundle(){
 const root=path.dirname(require.resolve('pdfjs-dist/package.json'));
 for(const dir of ['cmaps','standard_fonts','wasm','iccs']){
  const source=path.join(root,dir);
  try{await fs.access(source);}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT'&&['wasm','iccs'].includes(dir))continue;throw e;}
  await fs.cp(source,path.resolve('dist/renderer/pdf-assets',dir),{recursive:true});
 }
}},{name:'isolated-diagrams',async closeBundle(){
 const out=path.resolve('dist/renderer');
 await bundle({entryPoints:['src/renderer/diagram-frame.ts'],bundle:true,platform:'browser',format:'iife',target:'es2022',outfile:path.join(out,'diagram.js'),minify:true,define:{'process.env.NODE_ENV':'"production"'}});
 await fs.writeFile(path.join(out,'diagram.html'),`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src pais://workbench/diagram.js; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'"><style>body{margin:10px;background:white;overflow:auto}#diagram{display:flex;justify-content:center}svg{max-width:100%;height:auto}</style></head><body><div id="diagram"></div><script defer src="./diagram.js"></script></body></html>`);
}}],build:{rollupOptions:{input:{sync:path.resolve('sync.html'),index:path.resolve('index.html'),read:path.resolve('read.html')}},outDir:'dist/renderer',emptyOutDir:true}});
