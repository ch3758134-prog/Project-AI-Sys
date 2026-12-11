// Isolated runtime verification, never uses a real operator profile or publishes to GitHub.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const root=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]),expected=process.argv[4];
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',windowsHide:true}).trim();
if(git('rev-parse','HEAD')!==expected)throw Error('Wrong candidate checkout');
await fs.mkdir(out,{recursive:true});
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'pais-runtime-'));
await fs.mkdir(path.join(profile,'workspace'));
const repo='ch3758134-prog/Project-AI-Sys';
const project={id:'runtime',name:'Project-AI-Sys 实际版本验证',repo,managementRef:'work/1-controlled-orchestration',index:'project/INDEX.md',engines:[{id:'candidate',name:'候选源代码',root,entry:'',candidateBranch:'',repo}],remoteEngines:[],receipts:[]};
const researchRoot=await fs.mkdtemp(path.join(os.tmpdir(),'pais-research-'));
const researchGit=(...args)=>execFileSync('git',args,{cwd:researchRoot,encoding:'utf8',windowsHide:true}).trim();
researchGit('init','-b','main');researchGit('config','user.name','Isolated verification');researchGit('config','user.email','verification@example.invalid');
await fs.copyFile(path.join(root,'project','design','GIT_FIRST_PRODUCT_DECISIONS.md'),path.join(researchRoot,'研究文稿.md'));
researchGit('add','--','研究文稿.md');researchGit('commit','-m','Import actual design text into isolated research repository');
const researchHead=researchGit('rev-parse','HEAD');
const research={id:'research',name:'独立研究项目验证',repo:'',managementRef:'',index:'',engines:[{id:'documents',name:'研究文稿仓库',root:researchRoot,entry:'',candidateBranch:'',repo:''}],remoteEngines:[],receipts:[]};
await fs.writeFile(path.join(profile,'workspace','projects.json'),JSON.stringify([project,research]));
const listener=net.createServer();listener.listen(0,'127.0.0.1');await once(listener,'listening');const port=listener.address().port;await new Promise(resolve=>listener.close(resolve));
const desktop=path.join(root,'desktop');
const electronPath=createRequire(path.join(desktop,'package.json'))('electron');
if(typeof electronPath!=='string'||!(await fs.stat(electronPath)).isFile())throw Error('Electron runtime unavailable: '+electronPath);
const child=spawn(electronPath,['.','--pais-data-dir='+profile,'--remote-debugging-port='+port,'--remote-debugging-address=127.0.0.1'],{cwd:desktop,env:{...process.env,ELECTRON_ENABLE_LOGGING:'1'},windowsHide:false,stdio:['ignore','pipe','pipe']});
let launchError;child.on('error',e=>{launchError=e;});
const log=await fs.open(path.join(out,'electron.log'),'w');
for(const stream of [child.stdout,child.stderr])stream.on('data',b=>{void log.write(b).catch(()=>{});});
const checks=[],exceptions=[];let socket;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(label,run,ms=60000){
 const deadline=Date.now()+ms;let error;
 while(Date.now()<deadline){if(launchError)throw launchError;if(child.exitCode!==null)throw Error('Electron exited '+child.exitCode+' during '+label);try{const v=await run();if(v)return v;}catch(e){error=e;}await delay(350);}
 throw Error(label+' timeout '+(error||''));
}
try{
 const target=await until('desktop debug target',async()=>{
  const r=await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(2000)}),rows=await r.json();
  return rows.find(t=>t.type==='page'&&String(t.url).startsWith('pais://workbench/'));
 });
 const wsUrl=new URL(target.webSocketDebuggerUrl);
 socket=new WebSocket('ws://127.0.0.1:'+port+wsUrl.pathname);
 await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',()=>reject(Error('CDP connection failed')),{once:true});setTimeout(()=>reject(Error('CDP open timeout')),10000).unref();});
 let seq=0;const pending=new Map();
 socket.addEventListener('message',e=>{const m=JSON.parse(String(e.data));if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text||'exception');});
 function call(method,params={}){return new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>{pending.delete(id);reject(Error(method+' timeout'));},20000);pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));});}
 await call('Runtime.enable');await call('Page.enable');
 async function evaluate(expression){const v=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description||v.exceptionDetails.text);return v.result.value;}
 const helper="const visible=e=>!!e&&e.getClientRects().length>0&&!e.disabled;const byText=(selector,label)=>Array.from(document.querySelectorAll(selector)).find(e=>visible(e)&&e.textContent.trim()===label);";
 async function act(label,selector='button'){await until('button '+label,()=>evaluate('(()=>{'+helper+'const e=byText('+JSON.stringify(selector)+','+JSON.stringify(label)+');if(!e)return false;e.click();return true;})()'));}
 async function check(label,expr){await until(label,()=>evaluate(expr));checks.push(label);console.log('PASS '+label);}
 async function capture(name){await delay(300);const r=await call('Page.captureScreenshot',{format:'png',fromSurface:true});await fs.writeFile(path.join(out,name+'.png'),Buffer.from(r.data,'base64'));}
 async function input(selector,value){await until('input '+selector,()=>evaluate('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');if(!e||!e.getClientRects().length)return false;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(value)+');e.dispatchEvent(new Event("input",{bubbles:true}));return true;})()'));}
 await until('select real candidate project',()=>evaluate('(()=>{const e=Array.from(document.querySelectorAll(".project-row")).find(e=>e.querySelector("strong")?.textContent==="Project-AI-Sys 实际版本验证");if(!e)return false;e.click();return true;})()'));
 await check('real isolated workspace opens','!!document.querySelector(".workspace-shell[data-active=true]")&&document.body.innerText.includes("Project-AI-Sys 实际版本验证")');
 await act('Git','.sidebar-modes button');
 await check('actual Git history and selected revision','!!document.querySelector(".repo-history-layout .repo-selected-commit strong")&&!!document.querySelector(".repo-history-layout .repo-diff-files button.chosen")');
 await until('choose modified repository UI source',()=>evaluate('(()=>{const e=Array.from(document.querySelectorAll(".repo-diff-files button")).find(e=>e.title==="desktop/src/renderer/RepositoryWorkspace.tsx");if(!e)return false;e.click();return true;})()'));
 await check('unified patch rows are rendered vertically with real line numbers','(()=>{const r=[...document.querySelectorAll(".repo-patch .git-patch-row")];return r.length>5&&r[1].getBoundingClientRect().top>r[0].getBoundingClientRect().top&&r.some(e=>e.classList.contains("repo-hunk"))&&r.some(e=>e.querySelector(".git-patch-gutter")?.textContent.trim());})()');
 const before=await evaluate('JSON.stringify([document.querySelector(".repo-selected-commit small")?.title,document.querySelector(".repo-diff-files button.chosen")?.title])');
 if(!before.includes(expected))throw Error('Selected history revision is not the candidate');
 await check('Git toolbar fits available width','(()=>{const e=document.querySelector(".repo-main-toolbar");return !!e&&e.scrollWidth<=e.clientWidth+2;})()');
 await check('changed file names show their basename','!!document.querySelector(".repo-diff-files button.chosen .repo-file-name strong")?.textContent&&!document.querySelector(".repo-diff-files button.chosen .repo-file-name strong").textContent.includes("/")');
 await capture('01-git-review');
 await act('本版本原件','.repo-patch button');
 await check('actual committed source reader opens','!!Array.from(document.querySelectorAll(".asset-reader,.monaco-editor")).find(e=>e.getClientRects().length>0)');
 await check('exact revision reader has visible contents','!!Array.from(document.querySelectorAll(".monaco-editor,.reader-content,.asset-reader .reader")).find(e=>e.getClientRects().length>0)&&!Array.from(document.querySelectorAll(".asset-read-notice")).some(e=>e.getClientRects().length>0&&e.innerText.includes("无法读取原件"))');
 await check('fixed source directory appears in explorer','!!document.querySelector(".resource-breadcrumb")&&document.querySelector(".resource-breadcrumb").innerText.includes("desktop/src/renderer")&&Array.from(document.querySelectorAll(".explorer-tree button")).some(e=>e.getClientRects().length&&e.textContent.includes("RepositoryWorkspace.tsx"))');
 await check('TypeScript outline loads actual symbols','!!document.querySelector(".code-outline-list button strong")&&!document.querySelector(".code-outline>small").textContent.includes("失败")');
 await capture('02-fixed-source');
 const firstVersion=await evaluate('document.querySelector(".workspace-shell[data-active=true] select[aria-label=仓库及版本]")?.value');
 if(!firstVersion?.endsWith(expected))throw Error('Current source tree identity mismatch');
 await until('navigation back',()=>evaluate('(()=>{const e=document.querySelector(".v6-top button[title=返回]");if(!e||e.disabled)return false;e.click();return true;})()'));
 await check('return preserves commit and selected file','!!document.querySelector(".repo-history-layout")?.getClientRects().length&&JSON.stringify([document.querySelector(".repo-selected-commit small")?.title,document.querySelector(".repo-diff-files button.chosen")?.title])==='+JSON.stringify(before));
 await act('父 / 基准原件','.repo-patch button');
 const parent=git('rev-parse','HEAD^');
 await check('parent source uses exact parent tree','document.querySelector(".workspace-shell[data-active=true] select[aria-label=\\"仓库及版本\\"]")?.value.endsWith('+JSON.stringify(parent)+')');
 await check('parent source file is selected in tree','!!document.querySelector(".workspace-shell[data-active=true] .explorer-tree button.selected-file")');
 await until('switch to other fixed reading tab',()=>evaluate('(()=>{const e=document.querySelector(".workspace-shell[data-active=true] .v6-tabs>div:not(.active)>button:first-child");if(!e||!e.getClientRects().length)return false;e.click();return true;})()'));
 await check('switching fixed tabs restores exact source tree','document.querySelector(".workspace-shell[data-active=true] select[aria-label=\\"仓库及版本\\"]")?.value.endsWith('+JSON.stringify(expected)+')');
 await act('项目管理','.sidebar-modes button');
 await act('主要产出','.v6-sidebar button');
 await act('＋ 新建产出');
 await check('ordinary Git project can start output registration','!!document.querySelector(".output-edit-modal")');
 await input('.output-edit-modal label input[required]','候选软件');
 await act('＋ 从仓库选择原件');
 await until('choose local Git version',()=>evaluate('(()=>{const e=Array.from(document.querySelectorAll(".output-pick-panel select")).find(s=>Array.from(s.options).some(o=>o.value==="candidate"));if(!e)return false;Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(e,"candidate");e.dispatchEvent(new Event("change",{bubbles:true}));return true;})()'));
 await check('actual local Git directory at exact SHA','document.querySelector(".output-pick-panel")?.innerText.includes("'+expected.slice(0,12)+'")');
 await input('.output-pick-panel input[placeholder="搜索文件或目录"]','desktop/src/shared/output-edit.ts');
 await act('desktop/src/shared/output-edit.ts','.output-source-picker button');
 await check('selected real output source is pinned and submit is available without publishing','Array.from(document.querySelectorAll(".output-new-source input")).some(e=>e.value.includes("'+expected+'/desktop/src/shared/output-edit.ts"))&&Array.from(document.querySelectorAll(".output-edit-modal button")).some(e=>!e.disabled&&e.textContent.trim()==="提交到 GitHub")');
 await check('output footer remains fully visible','(()=>{const r=document.querySelector(".output-edit-footer").getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;})()');
 await capture('03-output-registration');
 await act('取消','.output-edit-modal button');
 await check('cancel returns without output mutation','!document.querySelector(".output-edit-modal")');
 await act('Git','.sidebar-modes button');
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await check('large viewport Git layout has no toolbar overflow','(()=>{const e=document.querySelector(".repo-main-toolbar");return innerWidth===1440&&!!e&&e.scrollWidth<=e.clientWidth+2;})()');
 await capture('04-git-wide');
 await call('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 await check('medium viewport Git layout has no toolbar overflow','(()=>{const e=document.querySelector(".repo-main-toolbar");return innerWidth===1280&&!!e&&e.scrollWidth<=e.clientWidth+2;})()');
 await capture('05-git-medium');
 await call('Emulation.clearDeviceMetricsOverride');
 async function selectProject(id){await until('switch '+id,()=>evaluate('(()=>{const e=document.querySelector("select[aria-label=\\"切换项目\\"]");if(!e)return false;Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(e,'+JSON.stringify(id)+');e.dispatchEvent(new Event("change",{bubbles:true}));return true;})()'));}
 await selectProject('research');
 await check('separate research project opens','document.querySelector(".workspace-shell[data-active=true] .v6-side-head")?.textContent.includes("独立研究项目验证")');
 await act('Git','.workspace-shell[data-active=true] .sidebar-modes button');
 await check('research repository shows its own real commit','document.querySelector(".workspace-shell[data-active=true] .repo-selected-commit small")?.title==='+JSON.stringify(researchHead));
 await act('文件','.workspace-shell[data-active=true] .sidebar-modes button');
 await until('open actual research markdown',()=>evaluate('(()=>{const e=document.querySelector(".workspace-shell[data-active=true] button.tree-row[title=\\"研究文稿.md\\"]");if(!e||e.disabled)return false;e.click();return true;})()'));
 await check('research file opens without engineering-specific requirements','!!Array.from(document.querySelectorAll(".workspace-shell[data-active=true] .asset-reader,.workspace-shell[data-active=true] .monaco-editor,.workspace-shell[data-active=true] .reader")).find(e=>e.getClientRects().length>0)');
 await capture('06-research-project');
 await selectProject('runtime');
 await check('returning to candidate keeps its Git review','document.querySelector(".workspace-shell[data-active=true] .repo-selected-commit small")?.title==='+JSON.stringify(expected));
 if(researchGit('status','--porcelain'))throw Error('Research fixture worktree changed');checks.push('research Git worktree unchanged');console.log('PASS research Git worktree unchanged');

 // Exercise actual user-authorized native Git operations, exclusively in the disposable research repository.
 await selectProject('research');
 await fs.appendFile(path.join(researchRoot,'研究文稿.md'),'\n\n## 独立验证新增段落\n\n版本对比验证。\n');
 await fs.writeFile(path.join(researchRoot,'证据 [1].md'),'# 实际证据\n');
 const originalText=await fs.readFile(path.join(researchRoot,'研究文稿.md'),'utf8');
 await act('Git','.workspace-shell[data-active=true] .sidebar-modes button');
 await act('刷新','.workspace-shell[data-active=true] .repo-main-toolbar button');
 await act('工作区与暂存','.workspace-shell[data-active=true] .repo-workspace button');
 await check('real modified and untracked research documents appear','document.querySelectorAll(".workspace-shell[data-active=true] .repo-change-row").length===2');
 async function nativeGit(label,button='执行 Git 操作'){
   await act(label,'.workspace-shell[data-active=true] .repo-workspace button');
   const proc=spawn('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(path.dirname(fileURLToPath(import.meta.url)),'confirm-git.ps1'),'-ElectronPid',String(child.pid),'-EncodedButton',Buffer.from(button,'utf16le').toString('base64')],{windowsHide:true,stdio:['ignore','pipe','pipe']});
   let output='';for(const stream of [proc.stdout,proc.stderr])stream.on('data',b=>output+=String(b));
   const [exit]=await once(proc,'close');if(exit!==0)throw Error('Native confirmation failed: '+output);console.log(output.trim());
 }
 async function gitCheck(label,assertion){await until(label,async()=>assertion());checks.push(label);console.log('PASS '+label);}
 await nativeGit('暂存全部 (2)','取消');
 await gitCheck('cancelled native Git action leaves index unchanged',()=>!researchGit('diff','--cached','--name-only')&&researchGit('rev-parse','HEAD')===researchHead);
 await nativeGit('暂存全部 (2)');
 await gitCheck('actual batch staging writes both research files to index',()=>researchGit('diff','--cached','--name-only').split('\n').length===2);
 await nativeGit('取消全部暂存 (2)');
 await gitCheck('actual unstage clears index without changing working text',()=>!researchGit('diff','--cached','--name-only')&&researchGit('status','--porcelain').split('\n').length===2);
 if(await fs.readFile(path.join(researchRoot,'研究文稿.md'),'utf8')!==originalText)throw Error('Unstage changed working text');
 await nativeGit('暂存全部 (2)');
 await gitCheck('actual restage succeeds',()=>researchGit('diff','--cached','--name-only').split('\n').length===2);
 await until('enter real commit message',()=>evaluate('(()=>{const e=document.querySelector(".workspace-shell[data-active=true] textarea[aria-label=提交说明]");if(!e)return false;Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(e,"Research text verification");e.dispatchEvent(new Event("input",{bubbles:true}));return true;})()'));
 await nativeGit('提交暂存内容');
 await gitCheck('actual research commit changes HEAD and clears working tree',()=>researchGit('rev-parse','HEAD')!==researchHead&&!researchGit('status','--porcelain')&&researchGit('rev-parse','HEAD^')===researchHead);
 const newHead=researchGit('rev-parse','HEAD');
 await act('版本比较','.workspace-shell[data-active=true] .repo-workspace button');
 await input('.workspace-shell[data-active=true] input[aria-label="基准提交 SHA"]',researchHead);
 await input('.workspace-shell[data-active=true] input[aria-label="目标提交 SHA"]',newHead);
 await act('比较所选版本','.workspace-shell[data-active=true] .repo-workspace button');
 await check('comparison lists real committed research changes','document.querySelectorAll(".workspace-shell[data-active=true] .repo-diff-files button").length===2');
 await until('select changed research manuscript',()=>evaluate('(()=>{const e=[...document.querySelectorAll(".workspace-shell[data-active=true] .repo-diff-files button")].find(e=>e.title==="研究文稿.md");if(!e)return false;e.click();return true;})()'));
 await check('actual research diff shows newly committed text','document.querySelector(".workspace-shell[data-active=true] .git-patch-lines")?.textContent.includes("独立验证新增段落")');
 await capture('07-research-version-comparison');
 if(git('rev-parse','HEAD')!==expected)throw Error('Candidate HEAD changed');checks.push('independent candidate HEAD retained');console.log('PASS independent candidate HEAD retained');
 if(exceptions.length)throw Error('Renderer exceptions: '+exceptions.join('\n').slice(0,5000));
} catch(e){console.error(e);process.exitCode=1;try{if(socket?.readyState===WebSocket.OPEN){const shot=await new Promise((resolve,reject)=>{const id=999999;const listener=e=>{const m=JSON.parse(String(e.data));if(m.id===id){socket.removeEventListener('message',listener);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result);}};socket.addEventListener('message',listener);socket.send(JSON.stringify({id,method:'Page.captureScreenshot',params:{format:'png',fromSurface:true}}));setTimeout(()=>reject(Error('failure screenshot timeout')),4000).unref();});if(shot?.data)await fs.writeFile(path.join(out,'failure.png'),Buffer.from(shot.data,'base64'));}}catch{};await fs.writeFile(path.join(out,'failure.txt'),String(e));}
finally{
 await fs.writeFile(path.join(out,'summary.json'),JSON.stringify({candidate:expected,checks,exceptions,passed:process.exitCode!==1},null,2));
 socket?.close();
 try{execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});}catch{}
 await log.close();
}
