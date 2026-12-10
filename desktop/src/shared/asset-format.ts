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

/** Fixed references remain independent of project identity and the current working tree. */
export type FixedAsset={repo:string;sha:string;path:string;format:AssetFormat};
type RepositoryScope={repo:string;engines:readonly {repo:string}[];repositories?:readonly {repo:string}[]};
const validRepository=(s:string)=>/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(s)&&!s.split('/').some(x=>x==='.'||x==='..');
export function projectRepositories(p:RepositoryScope):string[]{
 return [...new Set([p.repo,...(p.repositories||[]).map(e=>e.repo),...p.engines.map(e=>e.repo)].filter(validRepository).map(s=>s.toLowerCase()))];
}
export function projectPinnedAsset(url:string,p:RepositoryScope):FixedAsset|null{
 for(const repo of projectRepositories(p)){const pin=pinnedAsset(url,repo);if(pin)return {repo,...pin};}
 return null;
}
export function fixedAssetRoute(pin:Pick<FixedAsset,'repo'|'sha'|'path'>,managementRepo:string):string{
 const prefix=pin.repo.toLowerCase()===managementRepo.toLowerCase()?'source:file:':'source:repo:'+encodeURIComponent(pin.repo.toLowerCase())+':';
 return prefix+pin.sha+':'+encodeURIComponent(pin.path);
}
export function parseFixedAssetRoute(route:string,managementRepo=''): {repo:string;sha:string;path:string}|null{
 try{
  const legacy=/^source:file:([a-f0-9]{40}):(.+)$/.exec(route),cross=/^source:repo:([^:]+):([a-f0-9]{40}):(.+)$/.exec(route);
  if(!legacy&&!cross)return null;
  const repo=cross?decodeURIComponent(cross[1]):managementRepo.toLowerCase(),sha=cross?cross[2]:legacy![1],encoded=cross?cross[3]:legacy![2],path=decodeURIComponent(encoded);
  if(cross&&(!validRepository(repo)||repo!==repo.toLowerCase()||encodeURIComponent(repo)!==cross[1]))return null;
  if(encodeURIComponent(path)!==encoded||path.length>2048||path.split('/').some(s=>!s||s==='.'||s==='..'||s.toLowerCase()==='.git'||/[\\:\x00-\x1f]/.test(s)))return null;
  return {repo,sha,path};
 }catch{return null;}
}
export function fixedAssetUrl(p:{repo:string;sha:string;path:string}):string{
 return 'https://github.com/'+p.repo+'/blob/'+p.sha+'/'+p.path.split('/').map(encodeURIComponent).join('/');
}

/** Git identity is independent of preview format. A deliverable can be a binary, a directory or a whole commit. */
export type FixedGitObject={repo:string;sha:string;kind:'file'|'directory'|'commit';path:string};
export function projectGitObject(url:string,p:RepositoryScope):FixedGitObject|null{
 try{
  const u=new URL(url);
  if(u.origin!=='https://github.com'||u.username||u.password)return null;
  const parts=u.pathname.slice(1).split('/').map(decodeURIComponent);
  const repo=parts.slice(0,2).join('/').toLowerCase(),kind=parts[2],sha=parts[3]||'';
  if(!projectRepositories(p).includes(repo)||! /^[a-f0-9]{40}$/.test(sha))return null;
  const pathParts=parts.slice(4);
  if(kind==='commit')return pathParts.length===0?{repo,sha,kind:'commit',path:''}:null;
  if(kind!=='blob'&&kind!=='tree')return null;
  if(kind==='blob'&&!pathParts.length)return null;
  if(pathParts.some(x=>!x||x==='.'||x==='..'||x.toLowerCase()==='.git'||x.includes('/')||/[\\/:\x00-\x1f]/.test(x)))return null;
  const path=pathParts.join('/');
  if(path.length>2048)return null;
  return {repo,sha,kind:kind==='blob'?'file':'directory',path};
 }catch{return null;}
}
