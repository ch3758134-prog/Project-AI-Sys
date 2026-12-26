import {refuseLegacy} from '../../desktop/src/shared/managed-targets.ts';
import {preview,describe} from './preview.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {exists,canonical,id,read} from '../workflow/state.mjs';
import {context,check,bind,state,transport} from './repository.mjs';
import {status,begin,review,store,local} from './progress.mjs';
import {handoffRef,handoff,reconcile,save,closeUnsent,install,uninstall,installed,hook} from './save.mjs';

const [op,root,...args]=process.argv.slice(2);
const counts={bind:1,detach:1,status:0,resume:0,begin:1,halt:1,install:0,uninstall:0,save:2,
  reconcile:0,abandon:1,hook:2,unlock:1,inspectHandoff:0,verify:5,submit:5};
function command(c){
  if(op==='bind')return bind(c,read(path.resolve(args[0])));
  const p=state(c);
  switch(op){
    case 'status':case 'resume':return {...status(c,p,op==='resume'),hook:installed(c)};
    case 'begin':return begin(c,p,args[0]==='observed'?local(c,'observed')?.oid:args[0]);
    case 'halt':{
      check(['paused','cancelled','completed'].includes(args[0])&&!local(c,'halt'),'invalid-stop');
      const halt={reason:args[0],at:new Date().toISOString()};store(c,'halt',halt);return halt;
    }
    case 'detach':{
      const item=local(c,'intent');
      check(args[0]===p.work&&(!item||item.closed),'pending-or-wrong-work');
      check(!installed(c),'uninstall-first');
      return {detached:true,archive:'pais-r3.archive-'+id()};
    }
    case 'install':return install(c);
    case 'uninstall':return uninstall(c);
    case 'hook':return hook(c,p,...args,fs.readFileSync(0,'utf8'));
    case 'save':{
      // Capture the explicit HEAD selector once. Never substitute a newly discovered remote base.
      const old=args[0]==='observed'?local(c,'observed')?.oid:args[0];
      const target=args[1]==='HEAD'?c.head():args[1];
      check(old,'resume-first');
      const result=save(c,p,old,target);
      if(result.closed)store(c,'observed',{oid:result.head,at:new Date().toISOString(),
        origin:result.outcome==='confirmed'?'read-back':'needs-reconciliation'});
      return result;
    }
    case 'reconcile':return reconcile(c,p);
    case 'abandon':return closeUnsent(c,p,args[0]);
    case 'handoff':return handoff(c,p,args[0],args.slice(1));
    case 'inspectHandoff':{
      check(p.temporary,'handoff-not-authorized');
      const ref=handoffRef(p),oid=transport(c,p).remote(ref);
      return {ref,oid,subject:c.g('show','-s','--no-show-signature','--format=%s',oid),accepted:false};
    }
    case 'verify':case 'submit':return review(c,p,op,...args);
  }
}

function execute(){
  if(op==='preview'){
    check(root,'usage-see-readme');
    const opts={};
    for(let i=0;i<args.length;){
      const flag=args[i++];
      if(flag==='--json')opts.json=true;
      else if(flag==='--source'&&args[i]&&args[i+1]){opts.sourceRef=args[i++];opts.explicit=args[i++];}
      else if(flag==='--work'&&args[i])opts.work=args[i++];
      else check(false,'usage-see-readme');
    }
    return preview(root,opts);
  }
  check(root&&(op==='handoff'?args.length>=2:Object.hasOwn(counts,op)&&args.length===counts[op]),'usage-see-readme');
  const c=context(root);
  if(['save','handoff','install','bind'].includes(op)){
    const target=op==='bind'?read(path.resolve(args[0])):state(c);
    refuseLegacy(target.repo,target.ref,c.root);
  }
  if(op==='bind')return command(c);
  canonical(c.dir);
  const lock=path.join(c.dir,'writer.lock');
  if(op==='unlock'){
    const owner=read(lock);
    check(owner.id===args[0]&&Number.isSafeInteger(owner.pid)&&owner.pid>0,'lock-id');
    try{process.kill(owner.pid,0);check(false,'live-writer');}
    catch(e){check(e.code==='ESRCH','live-or-unknown-writer');}
    check(read(lock).id===owner.id,'lock-drift');
    fs.unlinkSync(lock);return {next:'inspect-and-reconcile'};
  }
  if(op==='status')return {...command(c),writer:exists(lock)?read(lock):null};
  const owner={id:id(),pid:process.pid};
  fs.writeFileSync(lock,JSON.stringify(owner),{flag:'wx',mode:0o600});
  let release=lock;
  try{
    const result=command(c);
    if(op==='detach'){
      const dest=path.join(c.dot,result.archive);
      fs.renameSync(c.dir,dest);
      release=path.join(dest,'writer.lock');
    }
    return result;
  }finally{if(read(release).id===owner.id)fs.unlinkSync(release);}
}
try{
  const data=execute();
  if(op==='preview'&&!args.includes('--json'))console.log(describe(data));
  else if(op!=='hook')console.log(JSON.stringify({ok:true,...data}));
  if(data.closed===false)process.exitCode=3;
}catch(e){
  const error=e.reason??(e.code==='EEXIST'?'writer-or-file-exists':e.code==='ENOENT'?'missing-input':'invalid-or-unavailable');
  console.error(JSON.stringify({ok:false,error,formalSyncAuthorized:false}));
  process.exitCode=error==='usage-see-readme'?2:3;
}
