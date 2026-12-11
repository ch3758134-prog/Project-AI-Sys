// One desktop GitHub network policy. Tests and non-Electron callers can inject a transport.
let transport:typeof fetch=(input,init)=>fetch(input,init);
export function configureGitHubFetch(request:typeof fetch):void{transport=request;}

/** Only stable network codes are exposed; never include headers, credentials or arbitrary exception text. */
export function githubFailure(error:unknown):string{
 const e=error as {name?:string;code?:string;message?:string;cause?:{code?:string}};
 const candidates=[e?.cause?.code,e?.code,e?.message?.match(/(?:net::|（)(ERR_[A-Z0-9_]+)/)?.[1],e?.message?.match(/（(ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|UND_ERR_[A-Z0-9_]+)）/)?.[1]];
 if(typeof e?.message==='string'&&/^(网络连接失败|网络请求超时或中止|域名解析失败|代理连接失败|安全连接或证书校验失败)(（[A-Z0-9_]+）)?$/.test(e.message))return e.message;
 const code=candidates.find(v=>typeof v==='string'&&/^(?:ERR_[A-Z0-9_]+|EAI_AGAIN|ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|UND_ERR_[A-Z0-9_]+|CERT_[A-Z0-9_]+|UNABLE_[A-Z0-9_]+|SELF_SIGNED_CERT_IN_CHAIN)$/.test(v));
 let message='网络连接失败';
 if(e?.name==='TimeoutError'||e?.name==='AbortError'||code?.includes('TIME')||code?.includes('CONNECT_TIMEOUT'))message='网络请求超时或中止';
 else if(code&&/DNS|NAME_NOT_RESOLVED|ENOTFOUND|EAI_AGAIN/.test(code))message='域名解析失败';
 else if(code&&/PROXY|TUNNEL/.test(code))message='代理连接失败';
 else if(code&&/CERT|SSL|TLS/.test(code))message='安全连接或证书校验失败';
 return message+(code?'（'+code+'）':'');
}
export function githubStatus(status:number):string{
 if(status===401)return 'GitHub 认证失败（HTTP 401）';
 if(status===403||status===429)return 'GitHub 拒绝访问或达到请求限额（HTTP '+status+'）';
 if(status===404)return '未找到原件或无仓库访问权限（HTTP 404）';
 if(status>=500)return 'GitHub 服务暂时不可用（HTTP '+status+'）';
 return 'GitHub 请求失败（HTTP '+status+'）';
}
export const githubFetch:typeof fetch=async(input,init)=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
 if(url.protocol!=='https:'||url.port||url.username||url.password||!['api.github.com','raw.githubusercontent.com'].includes(url.hostname))throw Error('GitHub 请求地址不受支持');
 const headers=new Headers(init?.headers??(input instanceof Request?input.headers:undefined));
 if(url.hostname!=='api.github.com'&&headers.has('Authorization'))throw Error('禁止向原件域名发送认证信息');
 try{return await transport(input,{...init,headers,credentials:'omit',redirect:'error'});}
 catch(e){const message=githubFailure(e);console.warn('[GitHub]',url.hostname,message);throw new Error(message);}
};
