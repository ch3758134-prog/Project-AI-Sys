import {githubFetch,githubStatus} from './github-transport.ts';
/** A read-only repository session. Credentials never leave api.github.com. */
export class GitHubRead {
    private auth?:Promise<string|undefined>;
    private token?:string;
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
        let response=await send(this.token);
        if(!this.token&&[403,404,429].includes(response.status)){
            this.auth??=this.credential();
            const token=await this.auth;
            if(token){
                this.token=token;
                await response.body?.cancel();
                response=await send(token);
            }
        }
        if(!response.ok)throw Error('GitHub HTTP '+response.status+'；检查网络、仓库访问权限或 API 限额');
        return response.json();
    }
}
