import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { canonical, requireThat, LabError, sha, json, read, atomic, keys, stamp, hash, fullSha, strictJson } from '../state.mjs';
import { executable, env, git } from '../git.mjs';
import { verifierSha } from '../contract.mjs';

const MAX=1024*1024;
function version(root,dotnet){const r=spawnSync(dotnet,['--version'],{cwd:root,env:env(root),encoding:'utf8',timeout:10000,windowsHide:true});requireThat(r.status===0&&/^10\./.test(r.stdout.trim()),'.NET 10 unavailable: '+String(r.stdout||r.stderr||r.error).slice(0,300),4);return r.stdout.trim();}
function invoke(root,dir,dotnet,dll,mode,index,runDir,timeout) {
  return new Promise((resolve,reject)=>{
    const argv=[dll,mode,dir,runDir,String(index),String(timeout)];
    const start=stamp(), child=spawn(dotnet,argv,{cwd:dir,env:env(root),windowsHide:true,stdio:['ignore','pipe','pipe']});
    let stdout='',stderr='',bytes=0,overflow=false;
    const collect=(which,chunk)=>{bytes+=chunk.length;if(bytes>MAX){overflow=true;try{fs.writeFileSync(path.join(runDir,'stop'),'stop\n',{flag:'wx'});}catch{}return;}if(which==='out')stdout+=chunk;else stderr+=chunk;};
    child.stdout.on('data',x=>collect('out',x));child.stderr.on('data',x=>collect('err',x));child.on('error',reject);
    const timer=setTimeout(()=>{try{fs.writeFileSync(path.join(runDir,'stop'),'stop\n',{flag:'wx'});}catch{};child.kill();},timeout+8500);
    child.on('close',(code,signal)=>{clearTimeout(timer);try{requireThat(code===0&&!signal&&!overflow,'Runner failed or output limit',4);const outcome=strictJson(stdout);
      requireThat(outcome.confirmed===true&&outcome.activeCount===0&&Number.isInteger(outcome.exitCode),'Job completion unknown',4);
      resolve({mode,index,started:start,ended:stamp(),exit:outcome.exitCode,stopped:outcome.stopped===true,timedOut:outcome.timedOut===true,stdout:outcome.stdout,stderr:outcome.stderr,rootPid:outcome.rootPid,runnerStartedUtc:outcome.startedUtc,runnerStderr:stderr,activeCount:outcome.activeCount,confirmed:true});
    }catch(e){reject(e);}});
  });
}
export async function verifyCandidate(root,dir,profile,work,candidate,tree,run,deadline) {
  requireThat(process.platform==='win32'&&process.arch==='x64','Windows x64 .NET 10 Job verification required; cannot substitute',4);
  const dotnet=executable('dotnet'),dotnetVersion=version(root,dotnet),runDir=path.join(root,'state','runs',run);
  canonical(runDir);const start=stamp(),limit=Math.min(Date.now()+180000,Date.parse(deadline));
  const remaining=()=>{const ms=Math.min(120000,limit-Date.now());requireThat(ms>0,'Verification time expired');return ms;};
  // Build only the fixed trusted runner, not the candidate, before starting the job.
  const runnerOut=path.join(root,'state','runner-build');fs.mkdirSync(runnerOut,{recursive:true});
  const build=spawnSync(dotnet,['build',path.join(root,'authority','verifier','runner','Pais.Lab.Runner.csproj'),'-c','Release','-o',runnerOut,'-p:BaseIntermediateOutputPath='+path.join(root,'state','runner-obj')+path.sep,'--nologo','--disable-build-servers','-p:RestoreSources='+path.join(root,'state','packages'),'-p:NuGetAudit=false'],{cwd:root,env:env(root),encoding:'utf8',timeout:Math.min(remaining(),120000),maxBuffer:MAX,windowsHide:true});
  requireThat(build.status===0,'Fixed runner build failed: '+String(build.stdout).slice(-1200),4);
  const dll=path.join(runnerOut,'Pais.Lab.Runner.dll');canonical(dll);
  const spec=profile.tasks.find(t=>t.id===work);requireThat(spec,'Unknown verification task');
  const commands=[];let passed=false,error=null;
  try {
    const b=await invoke(root,dir,dotnet,dll,'build',0,runDir,remaining());commands.push(b);
    if(b.exit===0&&!b.stopped&&!b.timedOut) {
      passed=true;
      for(let i=0;i<spec.vectors.length;i++){
        if(fs.existsSync(path.join(runDir,'stop'))){passed=false;error='Stopped between commands';break;}
        const v=spec.vectors[i], r=await invoke(root,dir,dotnet,dll,'vector',i,runDir,remaining()); commands.push(r);
        let actual;try{actual=strictJson(r.stdout.trim());}catch{}
        if(r.stopped||r.timedOut||r.exit!==v.exit||!isDeepStrictEqual(actual,v.output)){passed=false;break;}
      }
    }
  }catch(e){error=e.message;passed=false;}
  if(fs.existsSync(path.join(runDir,'stop'))){passed=false;error??='Stop requested';}
  const evidence={schema:'pais/r1-lab-run/1',id:run,work,candidate,tree,verifierSha:verifierSha(),node:process.version,git:git(root,root,['--version']),dotnet:dotnetVersion,started:start,ended:stamp(),commands,passed,error};
  requireThat(Buffer.byteLength(json(evidence))<=MAX,'Evidence exceeds maximum size',4);
  atomic(path.join(runDir,'result.json'),evidence);return evidence;
}
export function validateEvidence(root,r,work,candidate,tree) {
  keys(r,['schema','id','work','candidate','tree','verifierSha','node','git','dotnet','started','ended','commands','passed','error'],'evidence');
  const profile=read(path.join(root,'authority','profile.json')),spec=profile.tasks.find(t=>t.id===work);
  requireThat(r.schema==='pais/r1-lab-run/1'&&typeof r.id==='string'&&/^[a-f0-9-]{36}$/.test(r.id)&&r.work===work&&r.candidate===candidate&&r.tree===tree&&fullSha(tree)&&r.verifierSha===verifierSha()&&r.passed===true&&r.error===null&&/^10\./.test(r.dotnet)&&Number.isFinite(Date.parse(r.started))&&Date.parse(r.ended)>=Date.parse(r.started)&&Date.parse(r.ended)-Date.parse(r.started)<=180000&&spec&&Array.isArray(r.commands)&&r.commands.length===spec.vectors.length+1,'Evidence identity or coverage mismatch',4);
  for(let i=0;i<r.commands.length;i++){const c=r.commands[i];requireThat(c.confirmed===true&&c.activeCount===0&&!c.stopped&&!c.timedOut,'Job result not verified',4);
    if(i===0)requireThat(c.mode==='build'&&c.exit===0,'Build not successful',4);else{const v=spec.vectors[i-1];requireThat(c.mode==='vector'&&c.index===i-1&&c.exit===v.exit&&isDeepStrictEqual(strictJson(c.stdout.trim()),v.output),'Independent vector mismatch',4);}}
  const original=read(path.join(root,'state','runs',r.id,'result.json'));requireThat(isDeepStrictEqual(original,r),'Evidence file mismatch',4);
  return true;
}
