// Run manually with Node 24. CSV-like JSON, no existing repositories or network.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import {fixture,git,change} from './d4-lab.mjs';
import {maintain} from './d4-auth.mjs';
import {context} from './repository.mjs';
import {manager,evaluateRange} from './managed.mjs';
async function trial(kind,managed){
  const {tmp,a,p,base,tip,connect,clean}=fixture();
  try{
    let maintenance=0;
    const host=manager(tmp,p,undefined,undefined,async until=>{
      await maintain(tmp,p.account,undefined,until,{request:async()=>Response.json({login:p.account.login,id:Number(p.account.id)}),provider:()=>({read:()=>'fixture',rotate:async()=>{maintenance++;return true;}})});
      return connect();
    });
    if(managed)await host.enable(a,base);
    let head=change(a,'src/meter.txt','2\n');
    if(kind==='parallel')head=change(a,'src/render.txt','units\n');
    if(kind==='dirty'){
      fs.writeFileSync(path.join(a,'local.txt'),'not shared');git(a,'add','local.txt');
      fs.appendFileSync(path.join(a,'local.txt'),'still local');
    }
    const status=()=>git(a,'status','--porcelain'),prior=status();
    let t=performance.now();
    if(managed)assert.equal(evaluateRange(context(a),p,base,head).issues.length,0);
    else git(a,'rev-list','--count',base+'..'+head);
    assert.equal(status(),prior);
    const check=performance.now()-t;
    t=performance.now();
    if(managed){
      const r=await host.save(a,head);
      assert.equal(r.state,'confirmed');assert.equal(r.remaining,kind==='dirty'?1:0);
    }else{
      git(a,'push','origin','main');
      assert.equal(git(a,'ls-remote','origin',p.ref).split('\t')[0],head);
    }
    const push=performance.now()-t;
    assert.equal(tip(),head);assert.equal(status(),prior);
    return {check,push,maintenance};
  }finally{clean();}
}
for(const kind of ['ordinary','parallel','dirty'])for(let i=0;i<5;i++){
  const row={kind,i};
  for(const managed of i%2?[true,false]:[false,true])row[managed?'managed':'raw']=await trial(kind,managed);
  console.log(JSON.stringify(row));
}
