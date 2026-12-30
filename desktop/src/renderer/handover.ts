import type {Result} from '../main/read-model.ts';
const words:Record<string,string>={
  unknown:'未知',canonical:'规范记录',alternate:'原项目位置',ambiguous:'多个来源，需核对',incompatible:'旧记录不兼容',
  'source-mismatch':'记录与仓库或分支不符','not-found-at-known-paths':'常用位置没有记录',unreadable:'资料未读全',
  active:'进行中',review:'审核中',draft:'草稿',planned:'已计划',submitted:'待验收',accepted:'已接受',assigned:'已分配',
  blocked:'受阻',cancelled:'已取消',paused:'暂停',equal:'一致',diverged:'已分叉',behind:'落后',ahead:'领先',
  in_progress:'运行中',queued:'排队中',success:'通过',failure:'失败',skipped:'已跳过',timed_out:'超时',completed:'已结束',
  'no-local-git-root':'目录不是 Git 根目录','linked-or-unsupported':'关联工作树或不支持的目录',
  'unsupported-config-or-hooksPath':'有特殊 Git 配置，已保留原设置','incomplete-or-shared-history':'浅克隆或共享历史',
};
export const label=(s?:string|null)=>s?words[s]??s:'未知';
type Job=NonNullable<Result['jobs']>[number];
export const runUrl=(v:Result,j:Job)=>'https://github.com/'+v.repo+'/actions/runs/'+j.run+'/attempts/'+j.attempt;
export const docUrl=(v:Result,name:string)=>'https://github.com/'+v.repo+'/blob/'+v.oid+'/'+name.split('/').map(encodeURIComponent).join('/');
export const workList=(v:Result)=>v.rows.filter(w=>['submitted','review','active','assigned'].includes(w.state));

export function resumeSelection(v:Result){
  const key=v.mark?.focus??'';
  if(key.startsWith('file:')&&v.docs.some(d=>d.name===key.slice(5)))return '@doc';
  return key.startsWith('work:')&&workList(v).some(w=>w.id===key.slice(5))?key.slice(5):'';
}
function precautions(v:Result){
  const c=v.changes,notes:string[]=[];
  if(v.next==='reconcile')notes.push('传输回执未确认，先核对，勿重复推送。');
  if(v.next==='check-transfer')notes.push('无法核对受管副本的传输记录。');
  if(v.next==='stopped')notes.push('本机工作已停止，勿自动恢复。');
  if(v.markError)notes.push('停点不可读，保留本机记录。');
  if(v.mark?.paused)notes.push('本机跟踪已暂停。');
  if(v.sinceMark===null)notes.push('停点与当前历史不连续。');
  if(v.mark?.focus&&!resumeSelection(v))notes.push('上次关注项已结束或不在当前范围。');
  if(c?.conflict||v.comparison==='diverged')notes.push('保留本机现场，先核对冲突或分叉。');
  if(c&&(c.modified||c.untracked||c.staged))notes.push('本机有未提交内容，换机前先保存。下方资料只反映提交版本。');
  if(c&&v.plan?.source!=='github'&&v.comparison==='ahead')notes.push('本机领先缓存，提交可能尚未上传。换机前核对远端是否包含本机版本。');
  if(c&&v.plan?.source!=='github'&&v.comparison==='behind')notes.push('本机落后缓存，先比较版本，勿覆盖现场。');
  if(c&&v.plan?.source!=='github'&&!['ahead','behind','equal','diverged'].includes(v.comparison??''))notes.push('缓存关系未知，换机前核对远端。');
  if(v.lineEndings==='unknown')notes.push('换行配置未核实，先与本机 Git 比对。');
  return notes.join(' ');
}

export function handover(v:Result,selection:string,doc?:string,issue?:string){
  const focus=workList(v);
  const held=v.rows.filter(w=>w.state==='blocked'||w.state==='paused');
  const chosen=[...focus,...held].find(w=>w.id===selection);
  const byDoc=selection==='@doc',stale=!!selection&&!byDoc&&!chosen;
  const rows=byDoc||stale?[]:chosen?[chosen]:focus;
  const reports=v.docs.filter(d=>rows.some(w=>w.delivery?.includes(d.name)));
  const known=['canonical','alternate'].includes(v.management.kind);
  const count=known?'当前工作 '+focus.length+' 项'+(held.length?' · 另有 '+held.length+' 项受阻或暂停':''):'工作数量未知';
  const a=v.accepted,c=v.changes;
  const plan=v.plan&&v.plan.head===v.oid&&v.plan.source==='github'&&
    (!v.plan.work||rows.length===1&&v.plan.work===rows[0].id)?v.plan:undefined;
  const risk=precautions({...v,plan});
  const checkpoint=!v.mark?'':v.sinceMark===null?'停点历史已变':
    v.mark.oid===v.oid?'停点后提交未变':v.sinceMark!==undefined?'停点后新增 '+v.sinceMark+' 个提交':'停点后版本待核对';
  const selected=rows.length===1?rows[0]:undefined;
  const headline=stale?'原关注项已变化':byDoc?doc||'按资料接手':!known?'按本分支资料接手':
    selected?.title??(rows.length?'请选择本次工作':'暂无当前工作');
  const guidance=v.next==='reconcile'?'只核对上次发送回执，勿重发。':
    v.next==='check-transfer'?'先在受管同步中核对原副本及回执，不重复发送。':
    v.next==='stopped'||v.mark?.paused?'先核对停止原因，不自动恢复。':
    c?.conflict||v.comparison==='diverged'||plan?.relation==='diverged'?'先比较双方变化，保留原文件。':
    v.sinceMark===null||v.markError?'先核对原停点与当前副本。':
    stale||v.mark?.focus&&!resumeSelection(v)&&!selection?'重新选择本次关注范围，不沿用旧分工。':
    ['ambiguous','incompatible','source-mismatch','unreadable'].includes(v.management.kind)?'核对管理原件与产品分支，暂不判断分工。':
    plan?.relation==='behind'||(!plan&&v.comparison==='behind')?'先比较远端变化，不自动更新本机。':
    issue?'先核对所选资料的读取结果。':
    !plan&&v.comparison==='ahead'?'换机前使用联机预检核对已提交进度。':
    plan?.issueCount?'查看预检列出的阻项，保留本机现场。':
    byDoc?'仅按资料交接，请对照项目记录核对分工，未选择具体工作。':!known?'先查阅本分支的合同和研发记录。':
    v.management.lifecycle!=='active'?'管理记录为'+label(v.management.lifecycle)+'，请结合项目资料核对实际分工。':
    rows.some(w=>w.prerequisiteGap)?'前置资格需复核，不自动继续。':
    !rows.length&&v.attention?'近期重点受阻，请核对该项。':
    !rows.length&&c&&(c.modified||c.staged||c.untracked)?'本机尚有未提交内容，请先保留现场。':
    !rows.length&&a?'本轮已完成，暂无需要操作的工作。':
    !rows.length?(held.length?'暂无可继续的当前工作，先核对受阻和暂停记录。':'核对历史记录和项目资料，未发现当前工作。'):
    rows.length>1?'按分工选择一项交接，或保留全部工作。':
    ({review:'正在审核，先核对候选和证据。',submitted:'已提交待验收，先核对候选和证据，勿自动开工。',active:'核对工作目标和最后回报。',assigned:'核对分工，分配记录不能证明已开工。',blocked:'先查明阻塞原因。',paused:'已暂停，勿自动恢复。'} as Record<string,string>)[rows[0].state];
  const candidates=[...new Set(rows.flatMap(w=>w.candidate?[w.candidate]:[]))];
  const runs=(oid:string)=>v.jobs?.filter(j=>j.oid===oid)??[];
  const other=v.jobs?.filter(j=>j.oid!==v.oid&&!candidates.includes(j.oid))??[];
  const limitation=!v.online?'本机未查询工作流。':v.jobs===null?'工作流不可读取，结果未知。':
    !v.jobs.length?'未见本分支的运行记录，验证结果未知。':'仅列最近 20 次运行中匹配的工作流总结果，具体步骤及制品未核实。分支运行不代表选中工作已通过。';
  const evidence=(oid:string)=>runs(oid).length?runs(oid).map(j=>j.name+' · '+label(j.state)+' · '+runUrl(v,j)):
    v.jobs?.length?['未见该提交的对应运行，结果未知。']:[];
  const trace=a?['已接受范围 · '+a.title,'提交引用  '+(a.reference??'未核实'),
    '受测源码  '+(a.tested??'未知，提交引用不证明已运行'),
    a.testRun&&'历史核对依据  https://github.com/'+v.repo+'/actions/runs/'+a.testRun+'/attempts/'+(a.testAttempt??1),
    a.reportAt&&'验证报告  '+a.reportAt,a.contractAt&&'工作登记  '+a.contractAt,a.submittedAt&&'提交事件  '+a.submittedAt,
    a.acceptedAt&&'接受记录  '+a.acceptedAt].filter(Boolean):[];
  const remote=plan?'联机核对 '+plan.finishedAt+' · '+label(plan.relation)+' · '+(plan.base??'未知'):
    v.online?'远端快照 · 本机余量未知':'实时远端未核实';
  const versions=['当前提交  '+v.oid,...rows.filter(w=>w.candidate).map(w=>'待验收  '+w.title+'  '+w.candidate),
    ...(v.cachedOrigin?['本机缓存  '+v.cachedOrigin]:[]),...trace];
  const docs=issue||stale?[]:doc?[doc]:byDoc?[]:(reports.length?reports:v.docs.slice(0,known?1:4)).map(d=>d.name);
  const summary=[
    v.repo+' / '+v.branch+' · '+(v.online?'远端':'本机')+' · '+remote+' · '+v.observedAt,
    '当前提交  '+v.oid,
    c?'已暂存 '+c.staged+'，未暂存 '+c.modified+'，未跟踪 '+c.untracked+'，冲突 '+c.conflict+'。相对本机缓存 '+label(v.comparison)+' '+(v.cachedOrigin??''):'本机现场未知',
    checkpoint,v.ahead?'本机领先缓存 '+v.ahead+' 个提交':'',risk,'下一步 · '+guidance,
    label(v.management.kind)+(known?' · 项目状态 '+label(v.management.lifecycle):'')+' · '+count,
    known&&'登记为进行中的工作 '+focus.filter(w=>w.state==='active').length+' 项，待验收或审核 '+focus.filter(w=>['submitted','review'].includes(w.state)).length+' 项。'+(chosen?'，仅交接选中 1 项':''),
    ...rows.flatMap(w=>[label(w.state)+' · '+w.title+' ['+w.id+']',w.expected&&'目标 · '+w.expected,
      ['submitted','review'].includes(w.state)&&('待验收候选  '+(w.candidate??'未核实')),w.delivery&&'提交说明 · '+w.delivery]),
    ...(v.resume&&!stale?['接续依据 · '+v.resume.gaps.join('。'),
      ...(v.resume.issues??[]).map(i=>'项目并行记录（非决定） https://github.com/'+v.repo+'/issues/'+i.id+(i.comment?'#issuecomment-'+i.comment:'')+' '+(i.updatedAt??'未实时核对')),
      ...v.resume.items.filter(i=>rows.some(w=>w.id===i.id)&&i.index).map(i=>i.id+' · '+i.version+' · 运行 '+i.run+' / '+i.attempt),
      ...v.resume.details.filter(d=>!byDoc&&!chosen||d.name===doc||reports.some(r=>r.name===d.name))
        .map(d=>'资料（未复验） '+d.name+' '+(d.tags?.join(' ')||'')+' '+(d.sha256??'不可读'))]:[]),
    limitation,...candidates.map(oid=>oid===v.oid?'候选与当前提交相同。':['候选工作流  '+oid,...evidence(oid)].join('\n')),
    ...(!byDoc&&v.jobs?.length?['当前提交工作流',...evidence(v.oid)]:[]),
    ...(!byDoc?(a?trace:['未核实接受版本']):[]),
    issue,byDoc&&!issue&&!doc&&'尚未选定可读资料',...docs.map(p=>'固定版本资料 · '+docUrl(v,p)),
    '其他设备未上传内容未知。工作记录不证明进程在运行，不授权开工或写入。'
  ].filter(Boolean).join('\n');
  return {headline,remote,checkpoint,focus,held,reports,rows,count,known,risk,guidance,candidates,runs,other,limitation,versions,summary};
}
