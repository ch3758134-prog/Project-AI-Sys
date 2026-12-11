import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifyOutputObjects} from '../src/main/output-object-verification.ts';
const sha='a'.repeat(40),tree='b'.repeat(40),sub='c'.repeat(40),blob='d'.repeat(40);
const base={repo:'owner/outputs',sha};
function transport(missing=false){
 const requests:string[]=[];
 const request:typeof fetch=async(input)=>{
  const url=String(input);requests.push(url);
  if(url.endsWith('/git/commits/'+sha))return missing?new Response('',{status:404}):Response.json({sha,tree:{sha:tree}});
  if(url.endsWith('/git/trees/'+tree))return Response.json({sha:tree,tree:[{path:'release',type:'tree',mode:'040000',sha:sub},{path:'link.zip',type:'blob',mode:'120000',sha:blob}]});
  if(url.endsWith('/git/trees/'+sub))return Response.json({sha:sub,tree:[{path:'app.zip',type:'blob',mode:'100644',sha:blob}]});
  throw Error('Unexpected endpoint '+url);
 };
 return {request,requests};
}
test('verify binary, directory and complete commit using the exact published Git objects',async()=>{
 const t=transport();
 await verifyOutputObjects([{...base,kind:'file',path:'release/app.zip'},{...base,kind:'directory',path:'release'},{...base,kind:'commit',path:''}],'fake',t.request);
 assert.equal(t.requests.length,3);
});
test('reject missing commit, missing file, symlink and mismatched object kind',async()=>{
 await assert.rejects(verifyOutputObjects([{...base,kind:'commit',path:''}],'fake',transport(true).request),/尚未在远端核实/);
 for(const object of [{...base,kind:'file' as const,path:'release/missing.zip'},{...base,kind:'file' as const,path:'link.zip'},{...base,kind:'directory' as const,path:'release/app.zip'}]){
  await assert.rejects(verifyOutputObjects([object],'fake',transport().request));
 }
});
