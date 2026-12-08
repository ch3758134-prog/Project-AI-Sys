/** Classification by original filename, never by project-specific business rules. */
export type AssetFormat='markdown'|'text'|'html'|'code'|'pdf'|'image'|'external';
export function assetFormat(file:string):AssetFormat{
 const name=file.split(/[\\/]/).at(-1)?.toLowerCase()||'';
 if(/\.(md|markdown)$/.test(name))return 'markdown';
 if(/\.(html?|htm)$/.test(name))return 'html';
 if(/\.(txt|log)$/.test(name))return 'text';
 if(/\.pdf$/.test(name))return 'pdf';
 if(/\.(png|jpe?g|gif|webp|bmp)$/.test(name))return 'image';
 if(/\.(c|h|cc|cpp|cxx|hpp|s|asm|cs|csproj|sln|xaml|ts|tsx|js|jsx|mjs|cjs|json|jsonc|xml|uvprojx?|uvoptx?|py|java|rs|go|css|scss|vue|yaml|yml|toml|ini|cfg|cmake|sh|bat|ps1|sql|csv|dbc|hex|ld|map|gradle|properties)$/.test(name)||/^(makefile|cmakelists\.txt|dockerfile|\.gitignore|\.gitattributes|\.editorconfig)$/.test(name))return 'code';
 return 'external';
}
export function assetLimit(format:AssetFormat):number{
 return format==='pdf'?64*1024*1024:format==='html'||format==='image'?16*1024*1024:2*1024*1024;
}
export function pinnedAsset(url:string,repo:string):{sha:string;path:string;format:AssetFormat}|null{
 try{
  const u=new URL(url);if(u.origin!=='https://github.com'||u.username||u.password)return null;
  const p=u.pathname.slice(1).split('/').map(decodeURIComponent);
  if(!repo||p.slice(0,2).join('/').toLowerCase()!==repo.toLowerCase()||p[2]!=='blob'||! /^[a-f0-9]{40}$/.test(p[3]||''))return null;
  if(p.length<5||p.slice(4).some(x=>!x||x==='.'||x==='..'||x.toLowerCase()==='.git'||x.includes('/')||/[\\/:\x00-\x1f]/.test(x)))return null;
  const file=p.slice(4).join('/'),format=assetFormat(file);
  return format==='external'?null:{sha:p[3],path:file,format};
 }catch{return null;}
}
export function imageMime(file:string):string{
 const ext=file.split('.').at(-1)?.toLowerCase();
 return ext==='jpg'||ext==='jpeg'?'image/jpeg':ext==='png'?'image/png':ext==='gif'?'image/gif':ext==='webp'?'image/webp':ext==='bmp'?'image/bmp':'application/octet-stream';
}
