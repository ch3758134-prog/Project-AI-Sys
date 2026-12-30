// Internal delivery only. No endpoint accepts user-authored patches or roles.
// Transport, authorization, originals and the ledger belong to the trusted host.
import fs from 'node:fs';
import path from 'node:path';
import {atomic,canonical,exists,read,fullSha,hash,json,sha,strictJson,stamp} from '../workflow/state.mjs';
import {append,sameHistory} from '../../desktop/src/shared/management.ts';
import {check,validId,safePath} from '../continuity/repository.mjs';
import {inspectContent} from "../continuity/save.mjs";
import {collect,digest,verify,journal,fixedSource} from './collect.mjs';

const index='project/verification/DAILY_RECEIPT.json';
const equal=(a,b)=>digest(a)===digest(b);
const positive=x=>Number.isSafeInteger(x)&&x>0;
const actions=['submit','accept','return','deliver'];

export function control(dir,host){
  canonical(dir);
  const lock=path.join(dir,'writer.lock'),ledger=path.join(dir,'receipt.json');
  const state=()=>exists(ledger)?read(ledger):{pending:null,done:[]};
  function save(v){atomic(ledger,v);}
  async function locked(fn){
    const fd=fs.openSync(lock,'wx',0o600);
    try{
      fs.writeFileSync(fd,json({pid:process.pid,at:stamp()}));fs.fsyncSync(fd);
      const s=state();
      check(Array.isArray(s.done)&&Object.hasOwn(s,'pending'),'ledger');
      return await fn(s);
    }finally{fs.closeSync(fd);fs.unlinkSync(lock);}
  }
  async function identify(p){
    const actual=await host.identity();
    check(positive(p.userId)&&positive(p.repoId)&&positive(p.ownerId)&&actual.repoId===p.repoId&&
      actual.ownerId===p.ownerId&&actual.userId===p.userId&&actual.repo===p.repo&&actual.branch===p.branch&&
      actual.login===p.login&&validId(p.login)&&actual.branch==='main'&&fullSha(actual.head),'identity');
    return actual.head;
  }
  async function permitted(p){
    const current=await host.permit();
    check(current&&equal(p,current)&&p.enabled===true&&Date.parse(p.expires)>Date.now()&&
      !exists(path.join(dir,'STOP'))&&actions.includes(p.action)&&validId(p.operation)&&
      fullSha(p.head)&&positive(p.epoch)&&p.mode==='internal'&&p.target==='repository'&&
      p.head===await identify(p),'no-permit-or-moved');
  }
  async function confirm(s){
    const item=s.pending;
    check(item,'no-pending');
    let at=await identify(item.identity);
    // Inspect actual history, never turn a timeout or an unchanged tip into a retry.
    for(let i=0;i<64&&at!==item.parent;i++){
      const snap=await host.snapshot(at);
      check(snap.oid===at&&fullSha(snap.parent),'unknown-lineage');
      if(snap.parent===item.parent){
        check(equal([...snap.paths].sort(),Object.keys(item.files).sort()),'other-commit');
        for(const [name,expected] of Object.entries(item.files))
          check(sha(await host.file(at,name))===expected,'content');
        const receipt={...item,commit:at,observedAt:stamp()};
        s.pending=null;s.done.push(receipt);save(s);
        return receipt;
      }
      at=snap.parent;
    }
    throw Error('pending');
  }
  async function execute(s,action){
    check(!s.pending,'pending');
    const p=structuredClone(await host.permit());
    check(p?.action===action&&actions.includes(action),'action');
    await permitted(p);
    const key=digest([p.repoId,p.branch,p.work,p.candidate,action,p.journal]);
    check(!s.done.some(x=>x.key===key||x.operation===p.operation),'already-recorded');
    const onDisk=await host.file(p.head,journal);
    const source=fixedSource(onDisk,p);
    const files={},sub=source.w.submission;
    const original=fixedSource(await host.file(p.candidate,journal),p);
    check(original.eligible&&sameHistory(original.j,source.j)&&original.digest===p.journal&&
      original.w.requirements===source.w.requirements,'prefix');
    const stage=source.w.state;
    const receiptPathAllowed=source.rule.allowedPaths.includes(index)&&source.rule.allowedPaths.includes(journal);
    check(receiptPathAllowed&&fullSha(p.base)&&p.candidate!==p.base,'scope');
    const start=original.j.entries.findLast(e=>e.command.id===p.work&&
      (e.command.action==='start'||e.command.kind==='assign'&&e.command.start));
    check(start&&Date.parse(start.at)<=Date.now(),'start');
    if(action==='submit')check(Date.parse(start.at)+source.rule.budget.totalMinutes*60000>Date.now(),'execution-expired');
    const snap=await host.snapshot(p.candidate);
    check(snap.oid===p.candidate&&snap.parent===p.base&&snap.paths.length===1&&
      safePath(p.document)&&p.document.startsWith('project/verification/')&&p.document.endsWith('.md')&&
      source.rule.allowedPaths.includes(p.document)&&snap.paths[0]===p.document&&
      sha(await host.file(p.base,journal))===p.journal,'candidate-scope');
    check(p.document==='project/verification/DAILY_HANDOVER.md','document');
    inspectContent({paths:[p.document]},p.document,await host.file(p.candidate,p.document));
    const packet=await collect(p,host);
    check(packet.ready&&packet.checks.some(x=>x.run)&&p.checks.some(x=>x.kind==='document'&&x.path===p.document),'incomplete');
    const scope={work:p.work,repo:p.repo,branch:p.branch,candidate:p.candidate,stamp:packet.stamp};
    let next=source.j,record;
    const event=(verb,note,extra={})=>{
      const id='control-'+p.operation+'-'+verb;
      next=append(next,next.entries.length,{id,at:stamp(),actor:{name:'PAIS-MGR',role:'manager'},
        command:{kind:'transition',action:verb,id:p.work,note,...extra}});
      return id;
    };
    if(action==='submit'){
      check(stage==='active'&&p.head===p.candidate,'wrong-state');
      // Never replace a previous operation's file.
      check(await host.absent(p.head,index)===true,'receipt-exists');
      const submission=event('submit','内部成果待审 '+packet.stamp,{
        version:p.candidate,reference:'https://github.com/'+p.repo+'/commit/'+p.candidate});
      record={schema:'pais/internal/1',...scope,packet,submission};
      files[journal]=json(next);
    }else{
      record=strictJson((await host.file(p.head,index)).toString());
      check(record.schema==='pais/internal/1'&&record.stamp===packet.stamp&&equal(record.packet,packet)&&
        sub?.id===record.submission&&sub.version===p.candidate&&sub.reference==='https://github.com/'+p.repo+'/commit/'+p.candidate&&
        !record.delivery,'wrong-receipt');
      const prior=s.done.find(x=>x.commit===p.head&&x.identity.repoId===p.repoId&&x.stamp===packet.stamp);
      check(prior?.action===(action==='deliver'?'accept':'submit'),'wrong-previous');
      const previous=prior.files;
      check(previous[journal]===sha(onDisk)&&previous[index]===sha(await host.file(p.head,index)),'history');
      check(await host.managementVerified(p.head)===true,'management-check');
      check(equal(p.decision,{...scope,action,head:p.head,operation:p.operation}),'decision');
      if(action==='deliver'){
        check(stage==='accepted'&&source.valid(p.work)&&record.acceptance===source.w.acceptance,'not-accepted');
        record.delivery={target:p.target,acceptedAt:p.head,operation:p.operation,at:stamp()};
      }else{
        check(stage==='submitted','wrong-state');
        event('review','独立复核 '+packet.stamp);
        const id=event(action,'负责人决定 '+packet.stamp+' '+p.head);
        if(action==='accept')record.acceptance=id;
        else record.returned=id;
        record.submittedAt=p.head;files[journal]=json(next);
      }
    }
    files[index]=json(record);
    check(sameHistory(source.j,next),'changed');
    await verify(p,host,packet);
    await permitted(p);
    const {userId,login,repo,repoId,branch,ownerId}=p;
    s.pending={key,operation:p.operation,action,parent:p.head,stamp:packet.stamp,
      identity:{userId,login,repo,repoId,branch,ownerId},
      files:Object.fromEntries(Object.entries(files).map(([n,b])=>[n,sha(b)]))};
    save(s);
    await permitted(p);
    await host.commit({parent:p.head,files,message:'Internal '+action+' '+p.operation});
    return confirm(s);
  }
  return {
    inspect:()=>state(),
    reconcile:()=>locked(confirm),
    perform:action=>locked(s=>execute(s,action))
  };
}
