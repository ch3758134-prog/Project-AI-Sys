// Never target a configured network remote. Both arms use independent throwaway bare clones.
// Times exclude fixture construction, checkout, the functional suite and network costs.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {preview} from './preview.mjs';

export const base='32d61f977e55f97f1c5714185461602b19589276';
export const work='r4-intake-20261226';
const repo='ch3758134-prog/Project-AI-Sys',ref='refs/heads/main';
const cmd=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8',timeout:60000,
  stdio:['ignore','pipe','pipe'],maxBuffer:8388608}).trim();
const measure=fn=>{const start=performance.now();fn();return Math.round(performance.now()-start);};

export async function frozenTools(tmp){
  const folder=path.join(tmp,'stable');
  const names=['core/evidence/gate.mjs','core/workflow/state.mjs','core/workflow/git.mjs',
    ...['progress','repository','save','pais'].map(n=>'core/continuity/'+n+'.mjs'),
    ...['management','management-capacity','continuity'].map(n=>'desktop/src/shared/'+n+'.ts')];
  for(const name of names){
    const dest=path.join(folder,name);fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.writeFileSync(dest,execFileSync('git',['show',base+':'+name],{maxBuffer:4194304}));
  }
  const load=name=>import(pathToFileURL(path.join(folder,name)).href);
  return {gate:(await load(names[0])).gate,cli:path.join(folder,'core/continuity/pais.mjs'),
    ...await load(names[3]),...await load(names[4]),...await load(names[5])};
}

export function pairedTrials(stable,candidate,expires,dir){
  const samples=[];
  const seed=path.join(dir,'seed.git');
  cmd(dir,'init','-q','--bare','-b','main',seed);
  cmd(process.cwd(),'push','-q',seed,base+':'+ref);
  assert.equal(cmd(seed,'rev-parse',ref),base);
  for(let i=0;i<5;i++)for(const mode of i%2?['managed','plain']:['plain','managed']){
    const tmp=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'r4-pair-')));
    try{
      const url=path.join(tmp,'receiver.git'),a=path.join(tmp,'A'),b=path.join(tmp,'B');
      cmd(tmp,'clone','-q','--bare','--no-hardlinks',seed,url);
      assert.equal(execFileSync('git',['cat-file','--batch-check'],{cwd:url,encoding:'utf8',input:candidate+'\n'}).trim(),candidate+' missing');
      cmd(tmp,'clone','-q','--no-hardlinks','--single-branch',process.cwd(),a);
      cmd(a,'remote','set-url','origin',url);
      assert.equal(cmd(a,'rev-parse','HEAD'),candidate);
      assert.equal(cmd(url,'rev-parse',ref),base);
      const p={schema:'pais/continuity/1',repo,ref,product:'management',work,mode:'develop',
        account:null,url,transport:'lab',paths:['core/continuity/'],temporary:false,entry:'project/STATUS.md',until:expires};
      const managed=mode==='managed';
      const dirty=i===2;
      const setupMs=measure(()=>{
        if(managed){
          const c=stable.context(a);stable.bind(c,p);stable.status(c,p,true);stable.begin(c,p,base);
        }else{
          assert.equal(cmd(a,'ls-remote','origin',ref).split(/\s/)[0],base);
          assert.equal(cmd(a,'status','--porcelain'),'');
        }
      });
      if(dirty){
        fs.writeFileSync(path.join(a,'keep-local'),'staged');
        cmd(a,'add','keep-local');fs.writeFileSync(path.join(a,'keep-local'),'edited');
        fs.writeFileSync(path.join(a,'untracked'),'local');
      }
      const before=cmd(a,'status','--porcelain');
      const saveMs=measure(()=>{
        if(managed){
          const r=JSON.parse(execFileSync(process.execPath,[stable.cli,'save',a,'observed','HEAD'],{encoding:'utf8',timeout:90000}));
          assert.equal(r.outcome,'confirmed');
        }else{
          cmd(a,'push','-q','origin','main');
          assert.equal(cmd(a,'ls-remote','origin',ref).split(/\s/)[0],candidate);
        }
      });
      assert.equal(cmd(url,'rev-parse',ref),candidate);
      assert.equal(cmd(a,'status','--porcelain'),before);
      if(dirty){
        assert.equal(cmd(a,'show',':keep-local'),'staged');
        assert.equal(fs.readFileSync(path.join(a,'keep-local'),'utf8'),'edited');
      }
      // Restart with no A session or profile. Only the receiver, selected project and work are known.
      cmd(tmp,'clone','-q','--no-hardlinks','--single-branch',url,b);
      assert.ok(!fs.existsSync(path.join(b,'.git','pais-r3'))&&!fs.existsSync(path.join(b,'keep-local')));
      assert.equal(cmd(b,'rev-parse','HEAD'),candidate);
      const resumeMs=measure(()=>{
        if(managed){
          const c=stable.context(b);stable.bind(c,p);
          const x=stable.status(c,p,true);
          assert.equal(x.remote.oid,candidate);assert.equal(x.remote.management.workState,'active');
          assert.equal(x.verification,'unknown');assert.equal(x.otherDevicesUnpublished,'unknown');
        }else{
          assert.equal(cmd(b,'ls-remote','origin',ref).split(/\s/)[0],candidate);
          assert.equal(cmd(b,'status','--porcelain'),'');
          const journal=JSON.parse(cmd(b,'show','HEAD:project/PROJECT_MANAGEMENT.json'));
          assert.equal(journal.entries.at(-1).command.id,work);
          assert.equal(journal.entries.at(-1).command.action,'start');
          assert.ok(cmd(b,'show','HEAD:project/STATUS.md').includes('R4'));
        }
      });
      // Evaluate the new offline preview separately on the same clean clone with HTTPS metadata.
      const view=path.join(tmp,'view');
      cmd(tmp,'clone','-q','--no-hardlinks','--single-branch',url,view);
      cmd(view,'remote','set-url','origin','https://github.com/'+repo+'.git');
      const previewMs=measure(()=>{
        const v=preview(view,{work});
        assert.equal(v.management?.workState,'active',JSON.stringify(v));
        assert.equal(v.oid,candidate);assert.equal(v.writeAuthorized,false);
      });
      const sample={i,mode,dirty,setupMs,saveMs,resumeMs,previewMs};
      samples.push(sample);console.log('R4_PAIR '+JSON.stringify(sample));
    }finally{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5});}
  }
  assert.equal(samples.length,10);
  return samples;
}
