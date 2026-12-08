import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
export default defineConfig({base:'./',plugins:[react(),{name:'local-pdf-assets',async closeBundle(){
 const root=path.dirname(require.resolve('pdfjs-dist/package.json'));
 for(const dir of ['cmaps','standard_fonts','wasm','iccs']){
  const source=path.join(root,dir);
  try{await fs.access(source);}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT'&&['wasm','iccs'].includes(dir))continue;throw e;}
  await fs.cp(source,path.resolve('dist/renderer/pdf-assets',dir),{recursive:true});
 }
}}],build:{outDir:'dist/renderer',emptyOutDir:true}});
