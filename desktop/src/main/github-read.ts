import {refuseLegacy} from '../shared/managed-targets.ts';
import {createHash} from 'node:crypto';
import {githubFetch} from './github-transport.ts';
import {parseUniqueJson} from '../shared/strict-json.ts';
/** A read-only repository session. Credentials never leave api.github.com. */
export class GitHubRead {
    private auth?:Promise<string|undefined>;
    private token?:string;
    private credentialUnavailable=false;
    private rateLimitError?:string;
    constructor(privateRepo:string, privateRequest:typeof fetch=githubFetch, privateCredential:()=>Promise<string|undefined>=async()=>undefined){
        if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(privateRepo)||privateRepo.split('/').some(x=>x==='.'||x==='..'))throw Error('无效仓库');
        this.repo=privateRepo;this.request=privateRequest;this.credential=privateCredential;
    }
    private readonly repo:string;
    private readonly request:typeof fetch;
    private readonly credential:()=>Promise<string|undefined>;
    async json(endpoint:string):Promise<unknown>{
        const root='/repos/'+this.repo;
        if(typeof endpoint!=='string'||!endpoint.startsWith('/')||/[\\\x00-\x20#]/.test(endpoint))throw Error('无效读取路径');
        const url=new URL('https://api.github.com'+root+endpoint);
        if(url.origin!=='https://api.github.com'||!url.pathname.startsWith(root+'/'))throw Error('读取路径超出仓库范围');
        const send=(token?:string)=>this.request(url.href,{method:'GET',headers:{Accept:'application/vnd.github+json','User-Agent':'Project-AI-Sys','X-GitHub-Api-Version':'2022-11-28',...(token?{Authorization:'Bearer '+token}:{})},signal:AbortSignal.timeout(20000),redirect:'error'});
        // A read session may fan out into many source requests. Once a terminal
        // limit is observed, do not send more requests from this session.
        if(this.rateLimitError)throw Error(this.rateLimitError);
        const primary=(r:Response)=>[403,429].includes(r.status)&&r.headers.get('x-ratelimit-remaining')==='0';
        const secondary=(r:Response)=>[403,429].includes(r.status)&&(r.headers.has('retry-after')||(r.status===429&&!primary(r)));
        if(this.token)refuseLegacy(this.repo,'main');
        const usedToken=this.token;
        let response=await send(usedToken);
        // A different configured credential may resolve anonymous primary quota
        // exhaustion or private-repo access, but not an explicit secondary limit.
        if(!usedToken&&[403,404,429].includes(response.status)&&!secondary(response)&&!this.rateLimitError){
            refuseLegacy(this.repo,'main');
            this.auth??=this.credential();
            const token=await this.auth;
            if(token){
                this.token=token;
                await response.body?.cancel();
                if(this.rateLimitError)throw Error(this.rateLimitError);
                response=await send(token);
            }else this.credentialUnavailable=true;
        }
        if(!response.ok){
            const resetHeader=response.headers.get('x-ratelimit-reset');
            const resetSeconds=resetHeader&&/^\d{1,12}$/.test(resetHeader)?Number(resetHeader):NaN;
            const resetDate=Number.isSafeInteger(resetSeconds)&&resetSeconds>0?new Date(resetSeconds*1000):undefined;
            const resetText=resetDate&&Number.isFinite(resetDate.getTime())?`，预计于 ${resetDate.toISOString()} UTC 重置`:'';
            const rateLimitExhausted=primary(response),rateLimited=secondary(response);
            const retryHeader=response.headers.get('retry-after');
            const retryText=retryHeader&&/^\d{1,10}$/.test(retryHeader)?`，Retry-After 为 ${Number(retryHeader)} 秒`:'';
            const retryAdvice=retryText?'请遵守服务端等待时间':'请至少等待一分钟并核对限流状态';
            const reason=response.status===404?'仓库、分支或文件不存在，或当前身份无权访问仓库'+(this.credentialUnavailable?'。当前未取得本机 GitHub CLI 凭据，私有仓库可能因此返回 404。请检查 GitHub CLI 是否已安装并登录，再运行 gh auth status':''):
                response.status===401?'GitHub 身份验证失败或凭据已过期':
                rateLimited?`GitHub API 请求触发频率限制${retryText}${rateLimitExhausted?resetText:''}。${retryAdvice}`:
                rateLimitExhausted?`GitHub API 请求额度已用尽${resetText}。${this.token?'请等待重置':'请等待重置，或通过 GitHub CLI 登录后重试'}`:
                response.status===403?'当前身份无权访问，或 GitHub API 限额已用尽':
                response.status>=500?'GitHub 服务暂时不可用':'请求未成功';
            const message='GitHub HTTP '+response.status+'：'+reason;
            if(rateLimitExhausted||rateLimited){
                this.rateLimitError??=message+'；本次读取停止后续请求，限流解除后请重新同步。';
                throw Error(this.rateLimitError);
            }
            throw Error(message);
        }
        return response.json();
    }
}

/** Verify the original Git Contents bytes, never a re-serialized JSON object. */
export function verifiedContentsBytes(input:unknown,limit:number,label:string):{bytes:Buffer;token:string}{
 const v=input as {type?:string;sha?:string;content?:string;encoding?:string;size?:number}|null;
 if(!v||v.type!=='file'||v.encoding!=='base64'||typeof v.sha!=='string'||!/^[a-f0-9]{40}$/.test(v.sha)||typeof v.content!=='string'||typeof v.size!=='number'||!Number.isSafeInteger(v.size)||v.size<0||v.size>limit)throw Error(label+'格式或大小无效');
 const encoded=v.content.replace(/\s/g,'');
 if(encoded.length!==Math.ceil(v.size/3)*4)throw Error(label+'编码长度与声明不一致');
 const bytes=Buffer.from(encoded,'base64');
 if(bytes.length!==v.size||bytes.toString('base64')!==encoded)throw Error(label+'编码或大小与声明不一致');
 const actual=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(actual!==v.sha)throw Error(label+'内容与 Git blob SHA 不一致，拒绝更新');
 return {bytes,token:v.sha};
}
export function verifiedContentsJson(input:unknown,limit:number,label:string):{raw:unknown;token:string}{
 const {bytes,token}=verifiedContentsBytes(input,limit,label);
 return {raw:parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),token};
}

export type ObservedTreeEntry={type:string;mode?:string;sha?:string};
/** Check positive evidence from a tree already read for the same commit.
 * Missing or incomplete tree metadata is not independent path verification. */
export function checkObservedContents(entry:ObservedTreeEntry|undefined,token:string,label:string):void{
 if(!entry)return;
 if(entry.type!=='blob'||(entry.mode!==undefined&&!['100644','100755'].includes(entry.mode)))throw Error(label+'：固定文件树所列路径不是普通文件，拒绝将链接或其他对象内容当作原件');
 if(entry.sha!==undefined&&entry.sha!==token)throw Error(label+'：Contents blob SHA 与固定文件树不一致，拒绝作为原件');
}

