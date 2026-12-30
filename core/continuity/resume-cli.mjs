// Run the installed reader, never a script discovered in the observed project.
import {spawnSync} from 'node:child_process';
// Older 22.x builds require the opt-in even when the caller supports TS.
const [major,minor]=process.versions.node.split('.').map(Number);
if(major===22&&minor<18&&!process.execArgv.includes('--experimental-strip-types')){
  const result=spawnSync(process.execPath,['--experimental-strip-types',...process.argv.slice(1)],{stdio:'inherit',windowsHide:true});
  process.exit(result.status??2);
}
const {inspectLocal,inspectRemote,target}=await import('./desktop.mjs');
const {reader}=await import('../evidence/attempt.mjs');
const {handover}=await import('../../desktop/src/renderer/handover.ts');
const args=process.argv.slice(2);
const emit=value=>console.log(JSON.stringify({schema:'pais/resume/1',readOnly:true,writeAuthorized:false,formalSyncAuthorized:false,...value},null,2));
try{
  const remote=args[0]==='--github';
  if(args.length>(remote?5:2)||remote&&args.length<3)throw Error('usage');
  const [root,repo,branch,login='']=args,work=args[remote?4:1];
  const v=remote?await inspectRemote(target({repo,branch,login}),reader(login)):inspectLocal(root||process.cwd());
  if(!v.resume){
    emit({limited:true,reason:v.limited??'unknown',next:v.limited==='incomplete-or-shared-history'?
      '历史不完整或对象共享，保留现场并核对原副本。':'无法确认完整项目来源，请核对当前目录、分支与配置。'});
    process.exitCode=2;
  }else{
  if(work&&!v.rows.some(w=>w.id===work))throw Error('missing');
  const model=handover(v,work||'');
  const rows=work?v.rows.filter(w=>w.id===work):[...model.focus,...model.held];
  const items=v.resume.items.filter(x=>!work||x.id===work);
  const guidance=work&&rows[0]?.state==='accepted'?
    (rows[0].valid?'已接受，交付另查登记。':'前置已变化，需复核。'):model.guidance;
  emit({repo:v.repo,branch:v.branch,head:v.oid,observedAt:v.observedAt,online:v.online,
    changes:v.changes??null,cache:v.cachedOrigin??null,comparison:v.comparison??null,
    management:v.management,work:rows.map(({id,title,expected,state,candidate,prerequisiteGap})=>
      ({id,title,expected,state,candidate,prerequisiteGap})),next:guidance,attention:model.risk,
    accepted:!work||work===v.accepted?.id?v.accepted?.tested??null:undefined,
    evidence:{...v.resume,items,suggestion:work?null:v.resume.suggestion},
    documents:v.docs.slice(0,8).map(x=>x.name),jobs:v.jobs?.filter(j=>j.exact||rows.some(w=>w.candidate===j.oid))??null,
    limits:'仅列固定版本及可见记录，资料内容不等于复验。其他设备未上传内容、私有对话及实时进程未知。'});
  }
}catch(e){
  process.exitCode=2;
  emit({limited:true,next:e.message==='missing'?'未找到所选工作，请重新核对项目和分支。':
    '无法确认项目，请核对目录、分支、身份和可读权限。用法为 <目录> [工作] 或 --github <仓库> <分支> [账号] [工作]。'});
}
