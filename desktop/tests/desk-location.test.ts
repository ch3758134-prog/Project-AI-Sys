import test from 'node:test';
import assert from 'node:assert/strict';
import {locationFor,sameLocation,appendLocation,parseLocation,sourcePosition,resumeReading,changeReadingRevision,parseDirectoryLocation,readingObjectIdentity} from '../src/shared/desk-location.ts';
test('same object at different versions and scopes has distinct history',()=>{
 const a=locationFor('item:a','area:one',{revision:'old',location:'Heading'});
 const b=locationFor('item:a','area:one',{revision:'new',location:'Heading'});
 const c=locationFor('item:a','area:two',{revision:'new',location:'Heading'});
 assert.equal(sameLocation(a,b),false);assert.equal(sameLocation(b,c),false);
 assert.deepEqual(appendLocation(appendLocation([a],b),c),[a,b,c]);
 assert.deepEqual(appendLocation([a],a),[a]);
 assert.equal(sameLocation(b,locationFor('item:a','area:one')),false);
});
test('persisted exact position survives JSON and ordinary navigation clears it',()=>{
 const a=locationFor('item:a','area:one',{revision:'2026-12-08T01:00:00.000Z',location:'Result'});
 assert.deepEqual(parseLocation(JSON.parse(JSON.stringify(a))),a);
 assert.deepEqual(locationFor(a.route,a.scope),{route:a.route,scope:a.scope});
 assert.deepEqual(locationFor('home','area:one'),{route:'home',scope:''});
 assert.equal(parseLocation({route:'item:a',scope:'',position:{revision:7}}),undefined);
 assert.equal(parseLocation({route:'',scope:''}),undefined);
});
test('history is bounded and reference anchors are specific to each open',()=>{
 let h=Array.from({length:100},(_,i)=>locationFor('item:'+i,''));
 h=appendLocation(h,locationFor('item:100',''));assert.equal(h.length,100);assert.equal(h[0].route,'item:1');
 assert.deepEqual(sourcePosition('https://github.com/x/y/blob/abc/a.c#L19-L27','a.c'),{location:'a.c : 19'});
 assert.deepEqual(sourcePosition('https://github.com/x/y/blob/abc/a.pdf#page=12','a.pdf'),{location:'PDF 第 12 页'});
 assert.equal(sourcePosition('https://github.com/x/y/blob/abc/a.c','a.c'),undefined);
});

test('resuming a reader keeps the selected revision but consumes the entry anchor',()=>{
 const v=locationFor('engine-file:fw:a.c','topic:fw',{revision:'a'.repeat(64),location:'a.c : 12'});
 assert.deepEqual(resumeReading(v),locationFor(v.route,v.scope,{revision:'a'.repeat(64)}));
 assert.equal(v.position?.location,'a.c : 12');
 assert.deepEqual(changeReadingRevision(v,''),locationFor(v.route,v.scope));
 assert.deepEqual(changeReadingRevision(v,'b'.repeat(64)),locationFor(v.route,v.scope,{revision:'b'.repeat(64)}));
});

test('Markdown and HTML chapter links retain their exact decoded anchor',()=>{
 assert.deepEqual(sourcePosition('https://github.com/x/y/blob/abc/spec.md#GPIO-%E9%85%8D%E7%BD%AE-1','spec.md'),{location:'#GPIO-配置-1'});
 assert.equal(sourcePosition('https://github.com/x/y/blob/abc/a.c#name','a.c'),undefined);
});

test('fixed directory navigation retains repository, revision and path independently of reading tabs',()=>{
 const a=locationFor('resources','topic:x',undefined,{repo:'Owner/Repo',sha:'a'.repeat(40),path:'docs'});
 const b=locationFor('resources','',undefined,{repo:'owner/repo',sha:'b'.repeat(40),path:'docs'});
 const c=locationFor('resources','',undefined,{repo:'owner/repo',sha:'b'.repeat(40),path:'src'});
 assert.equal(a.scope,'');assert.equal(a.directory?.repo,'owner/repo');
 assert.equal(sameLocation(a,b),false);assert.equal(sameLocation(b,c),false);
 assert.deepEqual(appendLocation(appendLocation([a],b),c),[a,b,c]);
 assert.deepEqual(parseLocation(JSON.parse(JSON.stringify(a))),a);
 assert.deepEqual(resumeReading(b),b);assert.equal(locationFor('home','',undefined,a.directory).directory,undefined);
 for(const path of ['../docs','x/.git','/src','x//y','x\\y'])assert.equal(parseDirectoryLocation({repo:'owner/repo',sha:'a'.repeat(40),path}),undefined);
 assert.equal(parseDirectoryLocation({repo:'owner/repo',sha:'main',path:''}),undefined);
 assert.equal(parseLocation({...a,route:'item:note'}),undefined);
});

test('discussion identity follows the actual reader instead of a local record citation',()=>{
 const old='2026-12-08T01:00:00.000Z',now='2026-12-09T01:00:00.000Z',sha='a'.repeat(40),hash='b'.repeat(64);
 assert.deepEqual(readingObjectIdentity({recordUpdated:now,selectedRevision:old,remoteSha:sha}),{local:true,revision:old});
 assert.deepEqual(readingObjectIdentity({recordUpdated:now,remoteSha:sha}),{local:false,revision:sha});
 assert.deepEqual(readingObjectIdentity({recordUpdated:now}),{local:true,revision:now});
 assert.deepEqual(readingObjectIdentity({recordUpdated:now,attachment:true,selectedRevision:hash,remoteSha:sha}),{local:true,revision:hash});
 assert.deepEqual(readingObjectIdentity({recordUpdated:now,attachment:true,remoteSha:sha}),{local:true,revision:undefined});
 assert.deepEqual(readingObjectIdentity({engine:true,selectedRevision:hash}),{local:true,revision:hash});
 assert.deepEqual(readingObjectIdentity({engine:true,selectedRevision:sha}),{local:true,revision:undefined});
});
