import test from 'node:test';
import assert from 'node:assert/strict';
import {configureGitHubFetch,githubFetch,githubFailure} from '../src/main/github-transport.ts';
test('shared network policy preserves method and explicit API auth but rejects other hosts and raw auth',async()=>{
 const seen:{url:string;init?:RequestInit}[]=[];
 configureGitHubFetch(async(input,init)=>{seen.push({url:String(input),init});return new Response('ok');});
 await githubFetch('https://api.github.com/repos/owner/repo/contents/a',{method:'PUT',headers:{Authorization:'Bearer test-token'},body:'{}'});
 assert.equal(seen[0].init?.method,'PUT');assert.equal(seen[0].init?.redirect,'error');assert.equal(seen[0].init?.credentials,'omit');
 assert.equal(new Headers(seen[0].init?.headers).get('Authorization'),'Bearer test-token');
 await assert.rejects(githubFetch('https://raw.githubusercontent.com/a/b',{headers:{Authorization:'Bearer test-token'}}));
 await assert.rejects(githubFetch('https://api.github.com.evil.test/a'));
 assert.equal(seen.length,1);
});
test('network diagnostics preserve known codes but not arbitrary secrets',()=>{
 assert.match(githubFailure(new TypeError('fetch failed',{cause:{code:'ENOTFOUND'}})),/域名解析失败/);
 assert.match(githubFailure(new Error('net::ERR_CERT_AUTHORITY_INVALID')),/证书/);
 assert.equal(githubFailure(new Error('Bearer secret')), '网络连接失败');
});
