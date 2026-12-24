import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {assetFormat,pinnedAsset,assetLimit} from '../src/shared/asset-format.ts';
import {AssetReader,parseAsset,limitedResponse} from '../src/main/asset-read.ts';
const sha='a'.repeat(40),other='b'.repeat(40),repo='owner/repo';
const url=(file:string,version=sha)=>'https://github.com/'+repo+'/blob/'+version+'/'+file;
const proof=(text:string)=>{const b=Buffer.from(text);return Response.json({type:'file',size:b.length,sha:createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')});};
async function fixture(t:import('node:test').TestContext){const root=await fs.mkdtemp(path.join(os.tmpdir(),'pais-asset-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));return root;}
test('source, document, PDF and image routes classify without project-specific names',()=>{
 for(const [file,kind] of [['src/main.c','code'],['Driver.cs','code'],['Makefile','code'],['研究报告.HTML','html'],['技术规范.pdf','pdf'],['图.png','image'],['README.md','markdown'],['log.txt','text'],['table.xlsx','external']])assert.equal(assetFormat(file),kind);
 assert.equal(pinnedAsset(url('src/main.c')+'#L42',repo)?.path,'src/main.c');
 assert.equal(pinnedAsset(url('docs/%E6%8A%A5%E5%91%8A.html'),repo)?.format,'html');
 assert.equal(pinnedAsset(url('manual.pdf'),repo)?.format,'pdf');
 for(const u of [url('main.c','main'),url('x.exe'),url('a%2Fb.c'),url('.git/x.c'),url('a%5Cb.c'),url('x.c').replace('github.com','github.com.evil.example')])assert.equal(pinnedAsset(u,repo),null);
 assert.equal(pinnedAsset(url('main.c'),'other/repo'),null);
});
test('original format is respected; invalid binaries and LFS pointers never masquerade as documents',()=>{
 const code=parseAsset('main.c',Buffer.from('int main(void) { return 0; }'),sha);assert.equal(code.kind,'code');assert.ok('source' in code&&code.source.text.includes('main'));
 const pdf=parseAsset('manual.pdf',Buffer.from('%PDF-1.7\n'),sha);assert.equal(pdf.kind,'pdf');assert.ok('bytes' in pdf&&pdf.bytes[0]===37);
 const png=parseAsset('figure.png',Buffer.from([137,80,78,71,13,10,26,10]),sha);assert.equal(png.kind,'image');
 assert.throws(()=>parseAsset('manual.pdf',Buffer.from('not a pdf'),sha));
 assert.throws(()=>parseAsset('figure.png',Buffer.from('<svg/>'),sha));
 assert.throws(()=>parseAsset('main.c',Buffer.from([0,0,1]),sha));
 assert.throws(()=>parseAsset('report.html',Buffer.from('version https://git-lfs.github.com/spec/v1\n'),sha));
});
test('fixed LFS pointer blobs including historical version aliases are not professional text originals',()=>{
 // Git LFS v3.7.1 spec and TestDecodePreRelease; alpha alias from its pointer.go.
 const oid='4d7a214614ab2935c943f9e0ff69d22eadbb8f32b1258daaa5e2ca24d17e2393';
 for(const version of ['https://git-lfs.github.com/spec/v1','https://hawser.github.com/spec/v1','http://git-media.io/v/2']){
  const bytes=Buffer.from('version '+version+'\noid sha256:'+oid+'\nsize 12345\n');
  for(const file of ['report.md','report.html','log.txt','src/main.c','manual.pdf','figure.png'])assert.throws(()=>parseAsset(file,bytes,sha),/Git LFS 指针/);
 }
 const text='# LFS documentation\nversion https://hawser.github.com/spec/v1\n';
 const value=parseAsset('report.md',Buffer.from(text),sha);
 assert.ok('source' in value&&value.source.text===text);
});
test('long HTML can exceed the old text cap, with format-specific bounds',()=>{
 const html='<html><body>'+'a'.repeat(3*1024*1024)+'</body></html>';
 const value=parseAsset('report.html',Buffer.from(html),sha);assert.ok('source' in value&&value.source.text===html);
 assert.throws(()=>parseAsset('large.c',Buffer.alloc(assetLimit('code')+1),sha),/上限/);
});
test('remote reads use fixed commit and path, retain old versions offline',async t=>{
 const root=await fixture(t);let calls:string[]=[];const remote:typeof fetch=async(input,init)=>{calls.push(String(input));const body=String(input).includes('/'+sha+'/')||String(input).endsWith('?ref='+sha)?'int old;':'int newer;';return new Headers(init?.headers).get('Accept')==='application/vnd.github+json'?proof(body):new Response(body);};
 const reader=new AssetReader(root,remote),a=await reader.remote(repo,sha,'src/main.c'),b=await reader.remote(repo,other,'src/main.c');
 assert.ok('source' in a&&a.source.text==='int old;');assert.ok('source' in b&&b.source.text==='int newer;');
 assert.equal(calls[0],'https://raw.githubusercontent.com/owner/repo/'+sha+'/src/main.c');
 const reopened=new AssetReader(root,async()=>{throw Error('offline');});assert.deepEqual(await reopened.remote(repo,sha,'src/main.c'),a);assert.equal(calls.length,4);
 await assert.rejects(reader.remote(repo,sha,'../outside.c'));await assert.rejects(reader.remote(repo,'main','main.c'));await assert.rejects(reader.remote('owner/..',sha,'main.c'));
 assert.equal(calls.length,4);
});
test('local originals are unchanged and prior content survives original modification or removal',async t=>{
 const root=await fixture(t),file=path.join(root,'report.html'),cache=path.join(root,'cache'),reader=new AssetReader(cache);
 await fs.writeFile(file,'<h1>旧版</h1>');const a=await reader.local('project','item',file);
 await fs.writeFile(file,'<h1>新版</h1>');const b=await reader.local('project','item',file);
 assert.notEqual(a.revision,b.revision);assert.equal(await fs.readFile(file,'utf8'),'<h1>新版</h1>');
 assert.deepEqual(await reader.versions('project','item'),[a.revision,b.revision].sort());
 await fs.rm(file);const reopened=new AssetReader(cache);assert.deepEqual(await reopened.localVersion('project','item',file,a.revision),a);
 await assert.rejects(reopened.localVersion('other','item',file,a.revision));
 await assert.rejects(reopened.localVersion('project','item',file,'../outside'));
});
test('stream size limit is enforced even without a content-length header',async()=>{
 assert.equal((await limitedResponse(new Response('abc'),3)).toString(),'abc');
 await assert.rejects(limitedResponse(new Response('abcd'),3),/上限/);
 await assert.rejects(limitedResponse(new Response('no',{status:403}),5),/403/);
});
test('corrupt remote cache fails without silently replacing the fixed revision',async t=>{
 const root=await fixture(t);let calls=0;const reader=new AssetReader(root,async(_input,init)=>{calls++;return new Headers(init?.headers).get('Accept')==='application/vnd.github+json'?proof('int a;'):new Response('int a;');});
 await reader.remote(repo,sha,'main.c');const files=await fs.readdir(path.join(root,'remote'));const file=path.join(root,'remote',files.find(f=>f.endsWith('.asset'))!);await fs.writeFile(file,'int b;');
 await assert.rejects(reader.remote(repo,sha,'main.c'),/缓存校验失败/);assert.equal(calls,2);assert.equal(await fs.readFile(file,'utf8'),'int b;');
});

test('private fixed-version fallback authenticates only to GitHub API, not raw host',async t=>{
 const root=await fixture(t),calls:{url:string;authorization:string|null;redirect?:RequestRedirect}[]=[];
 const reader=new AssetReader(root,async(input,init)=>{
  calls.push({url:String(input),authorization:new Headers(init?.headers).get('Authorization'),redirect:init?.redirect});
  return calls.length===1?new Response('missing',{status:404}):new Headers(init?.headers).get('Accept')==='application/vnd.github+json'?proof('int private_value;'):new Response('int private_value;');
 },async()=> 'test-token');
 const value=await reader.remote(repo,sha,'src/main.c');assert.ok('source' in value&&value.source.text==='int private_value;');
 assert.deepEqual(calls,[{url:'https://raw.githubusercontent.com/owner/repo/'+sha+'/src/main.c',authorization:null,redirect:'error'},{url:'https://api.github.com/repos/owner/repo/contents/src/main.c?ref='+sha,authorization:'Bearer test-token',redirect:'error'},{url:'https://api.github.com/repos/owner/repo/contents/src/main.c?ref='+sha,authorization:'Bearer test-token',redirect:'error'}]);
});
test('private fixed original 404 checks unavailable credentials once and gives a recovery path',async t=>{
 const root=await fixture(t);let calls=0,credentials=0;
 const reader=new AssetReader(root,async()=>{calls++;return new Response('missing',{status:404});},async()=>{credentials++;return undefined;});
 await assert.rejects(reader.remote(repo,sha,'src/main.c'),/404.*本机未取得 GitHub CLI 凭据.*gh auth status/);assert.equal(calls,2);assert.equal(credentials,1);
});

test('credential lookup and recovery guidance stay consistent when blob proof fails after content fallback',async t=>{
 const root=await fixture(t);let calls=0,credentials=0;
 const reader=new AssetReader(root,async(_input,init)=>{
  calls++;const accept=new Headers(init?.headers).get('Accept');
  if(calls===1)return new Response('missing',{status:404});
  if(accept==='application/vnd.github.raw+json')return new Response('original text');
  return new Response('proof unavailable',{status:404});
 },async()=>{credentials++;return undefined;});
 await assert.rejects(reader.remote(repo,sha,'README.md'),/固定Git原件.*404.*本机未取得 GitHub CLI 凭据.*gh auth status/);
 assert.equal(calls,3);assert.equal(credentials,1);
});

test('a rejected available credential keeps the original private-repository 404 diagnosis',async t=>{
 const root=await fixture(t),authorization:(string|null)[]=[];let credentials=0;
 const reader=new AssetReader(root,async(_input,init)=>{authorization.push(new Headers(init?.headers).get('Authorization'));return new Response('missing',{status:404});},async()=>{credentials++;return 'test-token';});
 await assert.rejects(reader.remote(repo,sha,'src/main.c'),error=>error instanceof Error&&error.message.includes('HTTP 404')&&!error.message.includes('gh auth status'));
 assert.deepEqual(authorization,[null,'Bearer test-token']);assert.equal(credentials,1);
});

test('raw transport failure falls back to public fixed-version API and retains exact cache',async t=>{
 const root=await fixture(t),calls:string[]=[];
 const reader=new AssetReader(root,async(input,init)=>{
  calls.push(String(input));assert.equal(new Headers(init?.headers).has('Authorization'),false);
  if(calls.length===1)throw new TypeError('fetch failed',{cause:{code:'ENOTFOUND'}});
  return new Headers(init?.headers).get('Accept')==='application/vnd.github+json'?proof('actual original'):new Response('actual original');
 },async()=>{throw Error('public fallback should not request credentials');});
 const value=await reader.remote(repo,sha,'README.md');
 assert.ok('source' in value&&value.source.text==='actual original');
 assert.equal(calls[1],'https://api.github.com/repos/owner/repo/contents/README.md?ref='+sha);assert.equal(calls.length,3);
 assert.deepEqual(await new AssetReader(root,async()=>{throw Error('offline');}).remote(repo,sha,'README.md'),value);
});
test('both hosts failing reports safe cause without inventing original',async t=>{
 const root=await fixture(t);let calls=0;
 const reader=new AssetReader(root,async()=>{calls++;throw new Error('net::ERR_PROXY_CONNECTION_FAILED secret-value');});
 await assert.rejects(reader.remote(repo,sha,'README.md'),e=>e instanceof Error&&e.message.includes('代理连接失败')&&!e.message.includes('secret-value'));
 assert.equal(calls,2);
 await assert.rejects(fs.stat(path.join(root,'remote')));
});

test('local fixed bytes are cached under the exact repository and commit before any network request',async t=>{
 const root=await fixture(t);let calls=0;const reader=new AssetReader(root,async()=>{calls++;throw Error('offline');});
 const result=await reader.remote(repo,sha,'README.md',async()=>Buffer.from('exact committed content'));
 assert.ok('source' in result&&result.source.text==='exact committed content');
 assert.deepEqual(await reader.remote(repo,sha,'README.md'),result);assert.equal(calls,0);
 await assert.rejects(reader.remote('other/repo',sha,'README.md'));assert.equal(calls,2);
});


test('fixed source refuses corrupted CDN bytes even when they are readable',async t=>{
 const root=await fixture(t);let calls=0;
 const reader=new AssetReader(root,async(_input,init)=>{calls++;return new Headers(init?.headers).get('Accept')==='application/vnd.github+json'?proof('real committed bytes'):new Response('wrong but readable bytes');});
 await assert.rejects(reader.remote(repo,sha,'README.md'),/字节与固定Git版本不一致/);
 assert.equal(calls,2);await assert.rejects(fs.stat(path.join(root,'remote')));
});
test('legacy offline cache remains readable without promoting it to verified evidence',async t=>{
 const root=await fixture(t);const reader=new AssetReader(root,async(_input,init)=>new Headers(init?.headers).get('Accept')==='application/vnd.github+json'?proof('old committed bytes'):new Response('old committed bytes'));
 const first=await reader.remote(repo,sha,'README.md');assert.equal(first.proof,'verified');
 const dir=path.join(root,'remote'),names=await fs.readdir(dir);await fs.rm(path.join(dir,names.find(n=>n.endsWith('.blob'))!));
 const legacy=await new AssetReader(root,async()=>{throw Error('offline');}).remote(repo,sha,'README.md');
 assert.equal(legacy.proof,'legacy-cache');assert.ok('source' in legacy&&legacy.source.text==='old committed bytes');
});
test('tampered Git evidence marker cannot become a verified or legacy cached original',async t=>{
 const root=await fixture(t);const reader=new AssetReader(root,async(_input,init)=>new Headers(init?.headers).get('Accept')==='application/vnd.github+json'?proof('trusted bytes'):new Response('trusted bytes'));
 await reader.remote(repo,sha,'README.md');const dir=path.join(root,'remote'),names=await fs.readdir(dir);await fs.writeFile(path.join(dir,names.find(n=>n.endsWith('.blob'))!),'0'.repeat(40));
 await assert.rejects(new AssetReader(root,async()=>{throw Error('offline');}).remote(repo,sha,'README.md'),/缓存原件版本核验失败/);
});


test('trusted associated committed bytes upgrade an older cache offline without changing its content',async t=>{
 const root=await fixture(t);const remote=new AssetReader(root,async(_input,init)=>new Headers(init?.headers).get('Accept')==='application/vnd.github+json'?proof('committed original'):new Response('committed original'));
 await remote.remote(repo,sha,'README.md');const dir=path.join(root,'remote'),items=await fs.readdir(dir);await fs.rm(path.join(dir,items.find(x=>x.endsWith('.blob'))!));
 const result=await new AssetReader(root,async()=>{throw Error('offline');}).remote(repo,sha,'README.md',async()=>Buffer.from('committed original'));
 assert.equal(result.proof,'verified');assert.ok('source' in result&&result.source.text==='committed original');
 const again=await new AssetReader(root,async()=>{throw Error('offline');}).remote(repo,sha,'README.md');assert.equal(again.proof,'verified');
});
test('different old cache and actual committed bytes cannot silently rewrite the user history',async t=>{
 const root=await fixture(t);const remote=new AssetReader(root,async(_input,init)=>new Headers(init?.headers).get('Accept')==='application/vnd.github+json'?proof('old data'):new Response('old data'));
 await remote.remote(repo,sha,'README.md');const dir=path.join(root,'remote'),items=await fs.readdir(dir);await fs.rm(path.join(dir,items.find(x=>x.endsWith('.blob'))!));
 const saved=path.join(dir,items.find(x=>x.endsWith('.asset'))!);
 const historical=await new AssetReader(root,async()=>{throw Error('offline');}).remote(repo,sha,'README.md',async()=>Buffer.from('real committed data'));
 assert.equal(historical.proof,'legacy-cache');assert.match(historical.warning||'',/本地Git原件不同/);
 assert.ok('source' in historical&&historical.source.text==='old data');
 assert.equal(await fs.readFile(saved,'utf8'),'old data');
});


test('manual online recheck upgrades exact older offline text without redownloading the source',async t=>{
 const root=await fixture(t),first=new AssetReader(root,async(_input,init)=>new Headers(init?.headers).get('Accept')==='application/vnd.github+json'?proof('old original'):new Response('old original'));
 await first.remote(repo,sha,'README.md');
 const dir=path.join(root,'remote'),names=await fs.readdir(dir);await fs.rm(path.join(dir,names.find(n=>n.endsWith('.blob'))!));
 const legacy=await new AssetReader(root,async()=>{throw Error('offline');}).remote(repo,sha,'README.md');assert.equal(legacy.proof,'legacy-cache');
 let calls=0;const reader=new AssetReader(root,async(input,init)=>{calls++;assert.equal(new Headers(init?.headers).get('Accept'),'application/vnd.github+json');assert.match(String(input),new RegExp('ref='+sha+'$'));return proof('old original');});
 const value=await reader.remote(repo,sha,'README.md',undefined,true);assert.equal(value.proof,'verified');assert.equal(calls,1);
 assert.ok('source' in value&&value.source.text==='old original');assert.equal((await new AssetReader(root,async()=>{throw Error('offline');}).remote(repo,sha,'README.md')).proof,'verified');
});
test('failed online cache recheck gives the same GitHub CLI recovery guidance as a fresh read',async t=>{
 const root=await fixture(t);let calls=0,credentials=0;
 const original=new AssetReader(root,async(_input,init)=>new Headers(init?.headers).get('Accept')==='application/vnd.github+json'?proof('cached original'):new Response('cached original'));
 await original.remote(repo,sha,'README.md');
 const dir=path.join(root,'remote'),names=await fs.readdir(dir);await fs.rm(path.join(dir,names.find(n=>n.endsWith('.blob'))!));
 const reader=new AssetReader(root,async(_input,init)=>{calls++;assert.equal(new Headers(init?.headers).get('Accept'),'application/vnd.github+json');return new Response('not found',{status:404});},async()=>{credentials++;return undefined;});
 await assert.rejects(reader.remote(repo,sha,'README.md',undefined,true),/固定Git原件.*404.*本机未取得 GitHub CLI 凭据.*gh auth status/);
 assert.equal(calls,1);assert.equal(credentials,1);
});
test('mismatched recheck never replaces an older offline original',async t=>{
 const root=await fixture(t),first=new AssetReader(root,async(_input,init)=>new Headers(init?.headers).get('Accept')==='application/vnd.github+json'?proof('saved legacy'):new Response('saved legacy'));
 await first.remote(repo,sha,'README.md');
 const dir=path.join(root,'remote'),names=await fs.readdir(dir);await fs.rm(path.join(dir,names.find(n=>n.endsWith('.blob'))!));
 await assert.rejects(new AssetReader(root,async()=>proof('different actual bytes')).remote(repo,sha,'README.md',undefined,true),/字节与固定Git版本不一致/);
 const preserved=await new AssetReader(root,async()=>{throw Error('offline');}).remote(repo,sha,'README.md');
 assert.equal(preserved.proof,'legacy-cache');assert.ok('source' in preserved&&preserved.source.text==='saved legacy');
});


test('a later authentic remote check may resolve a conflict with a mismatched associated local original without changing either file',async t=>{
 const root=await fixture(t),first=new AssetReader(root,async(_input,init)=>new Headers(init?.headers).get('Accept')==='application/vnd.github+json'?proof('historical committed original'):new Response('historical committed original'));
 await first.remote(repo,sha,'README.md');const dir=path.join(root,'remote'),names=await fs.readdir(dir);await fs.rm(path.join(dir,names.find(x=>x.endsWith('.blob'))!));
 const differentLocal=async()=>Buffer.from('local Git mismatch');
 const reader=new AssetReader(root,async(_input,init)=>{assert.equal(new Headers(init?.headers).get('Accept'),'application/vnd.github+json');return proof('historical committed original');});
 const original=await reader.remote(repo,sha,'README.md',differentLocal,false);
 assert.equal(original.proof,'legacy-cache');assert.match(original.warning||'',/本地Git原件不同/);
 const recovered=await reader.remote(repo,sha,'README.md',differentLocal,true);
 assert.equal(recovered.proof,'verified');assert.match(recovered.warning||'',/关联Git原件/);
 assert.ok('source' in recovered&&recovered.source.text==='historical committed original');
});
