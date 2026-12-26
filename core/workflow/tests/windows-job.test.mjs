// Mandatory native verification. Linux cannot provide this evidence.
// Run explicitly on Windows x64 with .NET 10 and Node 24.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { init } from '../workflow.mjs';
import { executable, env, cloneExact } from '../git.mjs';
import { id } from '../state.mjs';
const supported=process.platform==='win32'&&process.arch==='x64';
const alive=pid=>{try{process.kill(pid,0);return true;}catch(e){return e.code!=='ESRCH';}};
const wait=async(fn,ms=6000)=>{const end=Date.now()+ms;while(Date.now()<end){const v=fn();if(v)return v;await sleep(60);}throw Error('Timed out waiting for independent observation');};
function exit(child){return new Promise((resolve,reject)=>{let stdout='',stderr='';child.stdout?.on('data',x=>stdout+=x);child.stderr?.on('data',x=>stderr+=x);child.once('error',reject);child.once('close',(code,signal)=>resolve({code,signal,stdout,stderr}));});}
test('E06 owned Windows Job: timeout, stop, runner termination, unrelated process stays alive',{skip:!supported,timeout:180000},async()=>{
  const base=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'pais-job-')),root=path.join(base,'lab');
  let external;
  try{
    const first=init(root),dotnet=executable('dotnet'),dir=path.join(root,'scratch',id());cloneExact(root,path.join(root,'remote.git'),dir,first.head);
    const buildOut=path.join(root,'state','job-test-build');
    const project=path.join(root,'authority','verifier','runner','Pais.Lab.Runner.csproj');
    const built=spawnSync(dotnet,['build',project,'-c','Release','-o',buildOut,'--disable-build-servers','-p:RestoreSources='+path.join(root,'state','packages'),'-p:NuGetAudit=false'],{cwd:dir,env:env(root),encoding:'utf8',timeout:120000});
    assert.equal(built.status,0,built.stdout+built.stderr);
    const dll=path.join(buildOut,'Pais.Lab.Runner.dll');
    const newRun=()=>{const p=path.join(root,'state','runs',id());fs.mkdirSync(p);return p;};
    const outside=newRun();external=spawn(dotnet,[dll,'--fixture-tree',outside,'2'],{cwd:dir,env:env(root),stdio:'ignore',windowsHide:true});
    await wait(()=>fs.existsSync(path.join(outside,'fixture-2.pid')));
    for(const operation of ['timeout','stop','runner-close']){
      const run=newRun(),timeout=operation==='timeout'?3500:30000;
      const child=spawn(dotnet,[dll,'tree',dir,run,'0',String(timeout)],{cwd:dir,env:env(root),stdio:['ignore','pipe','pipe'],windowsHide:true});const done=exit(child);
      const all=await wait(()=>{const files=[0,1,2].map(n=>path.join(run,'fixture-'+n+'.pid'));return files.every(fs.existsSync)&&files.map(f=>Number(fs.readFileSync(f,'utf8')));});
      await wait(()=>!alive(all[0])&&alive(all[1])&&alive(all[2]));
      if(operation==='stop')fs.writeFileSync(path.join(run,'stop'),'stop\n',{flag:'wx'});
      if(operation==='runner-close')assert.equal(child.kill(),true);
      const result=await done;
      await wait(()=>all.every(pid=>!alive(pid)));
      assert(alive(external.pid),'External process unexpectedly terminated');
      if(operation!=='runner-close'){assert.equal(result.code,0,result.stderr);const outcome=JSON.parse(result.stdout);assert.equal(outcome.confirmed,true);assert.equal(outcome.activeCount,0);assert.equal(outcome.stopped,operation==='stop');assert.equal(outcome.timedOut,operation==='timeout');}
      console.log(JSON.stringify({operation,rootExitedBeforeChildren:true,allOwnedProcessesGone:true,unrelatedAlive:true}));
    }
  }finally{if(external&&alive(external.pid)){external.kill();await wait(()=>!alive(external.pid)).catch(()=>{});}fs.rmSync(base,{recursive:true,force:true});}
});
