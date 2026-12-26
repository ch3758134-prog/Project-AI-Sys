import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import {init,begin,status} from '../workflow.mjs';
import {read} from '../state.mjs';
import {git,remoteHead} from '../git.mjs';

test('stop CLI waits for the verifying Job and leaves remote unchanged',{skip:process.platform!=='win32',timeout:180000},async()=>{
  const temp=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'r1-stop-'));
  const root=path.join(temp,'lab'),work=path.join(root,'work');
  const cli=fileURLToPath(new URL('../pais-lab.mjs',import.meta.url));
  init(root);
  const baseline=await begin(root,'lab-decode-1');
  fs.writeFileSync(path.join(work,'CanLab','Program.cs'),'Console.WriteLine("R1_HOLD"); Console.Out.Flush(); Thread.Sleep(30000);\n');
  git(root,work,['add','CanLab/Program.cs']);git(root,work,['commit','-m','isolated waiting candidate']);
  const c=git(root,work,['rev-parse','HEAD']);
  const worker=spawn(process.execPath,[cli,'submit','--candidate',c,'--root',root],{windowsHide:true});
  let output='';worker.stdout.on('data',data=>output+=data);worker.stderr.on('data',data=>output+=data);
  const done=new Promise((resolve,reject)=>{worker.once('error',reject);worker.once('close',resolve);});
  try{
    const limit=performance.now()+110000;
    let run;
    while(performance.now()<limit&&worker.exitCode===null){
      const a=read(path.join(root,'state','active.json')).active;
      if(a?.latestRun){
        const dir=path.join(root,'state','runs',a.latestRun);
        if(fs.readdirSync(dir).filter(name=>name.endsWith('.stdout')).some(name=>fs.readFileSync(path.join(dir,name),'utf8').includes('R1_HOLD'))){
          run=a.latestRun;break;
        }
      }
      await sleep(100);
    }
    assert.ok(run,output);
    const stop=spawnSync(process.execPath,[cli,'stop','--root',root,'--run',run],{encoding:'utf8',timeout:10000});
    assert.equal(stop.status,0,stop.stdout+stop.stderr);
    const receipt=JSON.parse(stop.stdout).result;assert.equal(receipt.stopped,true);assert.equal(receipt.activeCount,0);
    assert.equal(await done,3,output);
    assert.equal(remoteHead(root),baseline.head);
    assert.equal(status(root).active.lastStep,'stopped');
    console.log(JSON.stringify({confirmedStop:run,rootAndChildrenRemaining:0,remoteUnchanged:true}));
  }finally{
    await done;
    fs.rmSync(temp,{recursive:true,force:true});
  }
});
