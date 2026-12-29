import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './sync.css';

type Reply={state:string,rotation?:{state:string,at?:number,completeAt?:number},authorized?:boolean,experiment?:boolean,used?:number,limit?:number,localIssue?:string,repo?:string,ref?:string,head?:string,login?:string,work?:string,paths?:string[],until?:string,effects?:string,
 base?:string,checked?:number,remaining?:number,pending?:string,last?:{candidate:string},received?:string,root?:string,code?:string,
 issues?:{name?:string,code:string,oid?:string}[]};
declare global{interface Window{managed:{run:(action:string)=>Promise<Reply>}}}
const text:Record<string,string>={
 choose:'选择已有工程，查看本机保护状态',unmanaged:'未接管 · 普通推送未受保护',available:'可开启本机保护',
 'not-qualified':'专用私仓验证尚未通过',protected:'保护已开启',stopped:'已停止新发送',detached:'已解除本机保护',
 expired:'授权已过期或需要重新核对',pending:'上一次发送尚未确认，请先核对',blocked:'检查未通过，本次未发送',
 confirmed:'远端已收到本次提交',included:'远端已包含该提交，之后又有更新',equal:'没有新增提交',
 unchanged:'远端仍在原位置，保留未决记录',conflict:'远端历史不同，请保留现场',unknown:'暂时无法确认，请先核对',
 'guard-missing':'保护失效，已停止受管写入',received:'已取到新的独立副本',failed:'操作未确认，请先核对现场',
 'lab-ok':'独立演练完成','inspect-again':'请刷新并核对现场'
};
const observations:Record<string,string>={
 observed:'已核对换值前后身份，轮换原因待审',unchanged:'本次凭据未变化',
 'missing-before':'已恢复，缺少换值前的身份核验',incomplete:'维护未完成，尚无本次完整证据',
 unreadable:'本机记录无法核对，请保留原件'
};
const advice:Record<string,string>={
 'rotation-invalid':'本机轮换记录异常，已停止。请保留原件并核对。','invalid-identity':'登录身份响应无效，未尝试其他账号。',
 'choose-outside-workspace':'选择工程以外的空闲位置。','approval-changed':'许可已变更，请刷新。','budget-exhausted':'已达发送上限，先保留本机进度。',
 'dirty-policy':'本机还有管理或验证文件改动，需单独核对。','policy-unknown':'远端规则未确认，本次不发送。',
 'wrong-account':'请核对已绑定账号，未尝试其他账号。','account-unavailable':'绑定身份未通过核验，请检查该账号，无需切换默认账号。',
 'keyring-unavailable':'请核对系统钥匙串及 gh 版本。未读取其他账号。',
 'credential-source-changed':'凭据来源变化，请核对该账号的安全存储。',
 'maintenance-unconfirmed':'本次登录维护未确认。请检查网络和该账号授权。',
 'auth-timeout':'等待登录维护超时，已停止后续操作。维护可能仍在进行，请稍后核对。','auth-review':'登录维护意外中断，请先检查原进程。',
 'auth-cooldown':'该账号正在等待恢复，请稍后再核对。','rate-limited':'GitHub 限流，请等待服务端允许后再核对。',
 'tls-invalid':'证书核验失败，已停止联网。','network':'无法连接 GitHub，请检查网络。',
 'transport-unknown':'连接结果不明确，先核对当前网络和上次回执。','redirect-refused':'目标发生跳转，已停止。请核对原仓库。',
 'probe-denied':'网络预检未通过，未尝试其他登录。','invalid-network-policy':'请核对副本登记的网络策略。',
 'auth-lock-unavailable':'无法写入本机认证状态，请检查控制目录。','auth-lock-invalid':'本机认证记录异常，请保留原件并核对。',
 'gh-unavailable':'未能启动 GitHub CLI。请核对安装路径。','stopped':'保存已停止，本机进度已保留。',
 'proxy-changed':'系统代理已改变，请核对本机网络策略。','proxy-unsupported':'此运行环境不支持指定代理。',
 'proxy-unavailable':'请检查已批准的系统代理。','selection-changed':'维护期间现场已改变，请刷新后重新选择。',
 'api-denied':'请核对此账号的仓库权限。','no-write-permission':'当前账号没有可用写权限。',
 'remote-moved':'远端有变化，请比较版本。原文件已保留。','pending-write':'请先核对上次发送。','candidate-changed':'本机版本已改变，请刷新。',
 'private-or-missing':'仓库不可见，请核对私仓授权。','no-approved-target':'此副本未获得受管写入许可。',
 'not-qualified':'当前副本尚未获准用于生产同步。','guard-missing':'请核对原保护文件，未覆盖。',
 'unfinished-git-operation':'请先处理未完成的 Git 操作。','busy-or-unwritable':'另一操作仍在执行或本机记录不可写。'
};
function Sync(){
 const [v,view]=useState<Reply>({state:'choose'}),[result,set]=useState<Reply>(),[busy,wait]=useState('');
 const [slow,showSlow]=useState(false);
 useEffect(()=>{
   if(!busy)return;
   const timer=setTimeout(()=>showSlow(true),3000);
   return ()=>{clearTimeout(timer);showSlow(false);};
 },[busy]);
 const [confirm,ask]=useState(''),[error,fail]=useState('');
 async function run(action:string){
   if(busy&&action!=='stop')return;
   if(['detach','enable','unlock'].includes(action)&&confirm!==action){ask(action);return;}
   ask('');if(action!=='stop')wait(action);fail('');set(undefined);
   try{
     const r=await window.managed.run(action);
     if(!r||r.state==='cancelled')return;
     if(action==='inspect'||action==='choose')view(r);
     else{
       set(r);
       if(action!=='exercise')view(await window.managed.run('inspect'));
     }
   }catch{fail('未能确认操作结果。请刷新并核对，勿重复发送。');}
   finally{if(action!=='stop')wait('');}
 }
 useEffect(()=>{void run('inspect');},[]);
 const button=(a:string,s:string,primary=false)=><button className={primary?'primary':''} disabled={!!busy&&a!=='stop'} onClick={()=>void run(a)}>{confirm===a?'确认'+s:s}</button>;
 const managed=['protected','stopped','expired','pending','guard-missing'].includes(v.state);
 const r=result??v;
 return <><header><strong>Project-AI-Sys</strong><span>受管同步</span>{button('back','返回只读接手')}</header>
 <main><div className="line"><h1>保存研发进度</h1>{button('choose','选择本地副本')}{button('inspect','刷新现场')}</div>
 <section>
 <h2>{text[v.state]??v.state}</h2>
 {v.repo?<><p>{v.repo} · {v.ref}　账号 {v.login}</p><p>工作 {v.work}　截止 {v.until}</p>
 <p>共享范围 {v.paths?.join('、')}　{v.effects}</p></>:<p>仅对已完成双账号私仓验证且明确获准的副本开放发送。原有编辑、构建和提交方式保持不变。</p>}
 {v.head&&<p>本机 <code>{v.head}</code></p>}
 {v.rotation&&<p>账号维护 · {observations[v.rotation.state]??'待核对'}
 {v.rotation.at&&' · '+new Date(v.rotation.at).toLocaleString()}
 {v.rotation.completeAt&&v.rotation.state!=='observed'&&' · 上次完整换值观察 '+new Date(v.rotation.completeAt).toLocaleString()}</p>}
 {v.base&&<p>上次基线 <code>{v.base}</code></p>}
 {v.experiment&&<p>独立专仓实验仅限单独授权的交互终端。</p>}
 {v.authorized===false&&<p>已暂停写入，仅可核对或退出。</p>}
 {v.used!==undefined&&<p>已用发送次数 {v.used} / {v.limit}　未提交路径 {v.remaining??'待核对'}</p>}
 {v.localIssue&&<p>{advice[v.localIssue]??'本机现场需核对'}　{v.localIssue}</p>}
 {v.pending&&<p>待核对操作 <code>{v.pending}</code></p>}
 {v.last&&<p>上次确认 <code>{v.last.candidate}</code></p>}
 <div className="line">
 {v.state==='available'&&button('enable','开启副本保护',true)}
 {v.authorized&&!v.localIssue&&v.used!==v.limit&&v.state==='protected'&&button('save','保存已提交进度',true)}
 {managed&&button('stop','停止发送')}
 {v.authorized&&['stopped','expired'].includes(v.state)&&button('resume','核对并恢复')}
 {v.pending&&button('reconcile','核对上次发送',true)}
 {managed&&!v.pending&&button('detach','解除保护')}
 {v.authorized&&button('receive','另取新副本')}
 {r.code==='busy-or-unwritable'&&button('unlock','核对失效锁')}
 {confirm&&<button onClick={()=>ask('')}>取消</button>}</div>
 {confirm==='enable'&&<p>仅在联网时由 GitHub CLI 维护此副本绑定的账号，不切换默认账号。安装 pre-push 后将拦截直接推送。解除保护时只移除本工具的原件。</p>}
 {v.used!==undefined&&v.used===v.limit&&<p>{advice['budget-exhausted']}</p>}
 <small>保存只发送已提交版本。未提交文件与私人停点留在本机。远端收到后仍需单独验证和验收。</small>
 </section>
 <section><div className="line"><h2>独立实验工程</h2>{button('exercise','运行隔离演练')}</div>
 <p>使用临时 Git 仓库测试误推拦截、进度保存和第二副本接续。结束后清理临时目录，不访问你的工程或 GitHub。</p>
 {result?.state==='lab-ok'&&<div data-lab="ok"><strong>演练通过 · 两个副本版本一致</strong>
 <ol><li>普通推送被拦截，远端保持原版本。</li><li>受管发送后回读确认，1 个未提交文件留在原机。</li>
 <li>新副本独立取到同一提交，未继承写权限。</li></ol><code>{result.received}</code></div>}
 </section>
 {busy&&slow&&<div role="status">{busy==='exercise'?'正在建立临时仓库并验证两份工作副本…':'正在核对绑定身份、版本和操作结果…'}</div>}
 {error&&<div role="alert">{error}</div>}
 {(result||v.code)&&r.state!=='lab-ok'&&<section role="status"><h2>{text[r.state]??r.state}</h2>
 {r.code&&<p>{advice[r.code]??'请检查本机保护、授权与网络。'} <code>{r.code}</code></p>}
 {r.state==='received'&&<p>仅含已提交内容。另一台设备还有哪些本地改动未知，未继承写入许可。</p>}
 {r.checked!==undefined&&<p>已检查 {r.checked} 个提交。测试和正式验收需单独核对。</p>}
 {r.head&&<code>{r.head}</code>}{r.root&&<p>{r.root}</p>}
 {r.remaining!==undefined&&<p>本机仍有 {r.remaining} 个未提交路径</p>}
 {r.issues?.map((x,i)=><p key={i}>{x.oid?.slice(0,8)}　{x.name}　{x.code}</p>)}
 </section>}</main></>;
}
createRoot(document.getElementById('root')!).render(<Sync/>);
