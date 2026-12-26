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

function precautions(v:Result){
  const c=v.changes,notes:string[]=[];
  if(v.next==='reconcile')notes.push('传输回执未确认，先核对，勿重复推送。');
  if(v.next==='stopped')notes.push('本机工作已停止，勿自动恢复。');
  if(c?.conflict||v.comparison==='diverged')notes.push('保留本机现场，先核对冲突或分叉。');
  if(c&&(c.modified||c.untracked||c.staged))notes.push('本机有未提交内容，换机前先保存。下方资料只反映提交版本。');
  if(c&&v.comparison==='ahead')notes.push('本机领先缓存，提交可能尚未上传。换机前核对远端是否包含本机版本。');
  if(c&&v.comparison==='behind')notes.push('本机落后缓存，先比较版本，勿覆盖现场。');
  if(c&&!['ahead','behind','equal','diverged'].includes(v.comparison??''))notes.push('缓存关系未知，换机前核对远端。');
  if(v.lineEndings==='unknown')notes.push('换行配置未核实，先与本机 Git 比对。');
  return notes.join(' ');
}

export function handover(v:Result,selection:string,doc?:string,issue?:string){
  const focus=workList(v);
  const held=v.rows.filter(w=>w.state==='blocked'||w.state==='paused');
  const chosen=[...focus,...held].find(w=>w.id===selection);
  const byDoc=selection==='@doc',rows=byDoc?[]:chosen?[chosen]:focus;
  const reports=v.docs.filter(d=>rows.some(w=>w.delivery?.includes(d.name)));
  const known=['canonical','alternate'].includes(v.management.kind);
  const count=known?'当前工作 '+focus.length+' 项'+(held.length?' · 另有 '+held.length+' 项受阻或暂停':''):'工作数量未知';
  const a=v.accepted,c=v.changes,risk=precautions(v);
  const guidance=byDoc?'仅按资料交接，请对照项目记录核对分工，未选择具体工作。':!known?'先查阅本分支的合同和研发记录。':
    v.management.lifecycle!=='active'?'管理记录为'+label(v.management.lifecycle)+'，请结合项目资料核对实际分工。':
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
  const versions=['当前提交  '+v.oid,...rows.filter(w=>w.candidate).map(w=>'待验收  '+w.title+'  '+w.candidate),
    ...(v.cachedOrigin?['本机缓存  '+v.cachedOrigin]:[]),...(a?['此前接受  '+a.title+'  '+a.candidate,
      a.contractAt&&'工作登记  '+a.contractAt,a.submittedAt&&'提交材料  '+a.submittedAt,a.acceptedAt&&'接受记录  '+a.acceptedAt].filter(Boolean):[])];
  const docs=issue?[]:doc?[doc]:byDoc?[]:(reports.length?reports:v.docs.slice(0,known?1:4)).map(d=>d.name);
  const summary=[
    v.repo+' / '+v.branch+' · '+(v.online?'远端':'本机，实时远端未核实')+' · '+v.observedAt,
    '当前提交  '+v.oid,
    c?'已暂存 '+c.staged+'，未暂存 '+c.modified+'，未跟踪 '+c.untracked+'，冲突 '+c.conflict+'。相对本机缓存 '+label(v.comparison)+' '+(v.cachedOrigin??''):'本机现场未知',
    risk,guidance,
    label(v.management.kind)+(known?' · 项目状态 '+label(v.management.lifecycle):'')+' · '+count,
    known&&'登记为进行中的工作 '+focus.filter(w=>w.state==='active').length+' 项，待验收或审核 '+focus.filter(w=>['submitted','review'].includes(w.state)).length+' 项。'+(chosen?'，仅交接选中 1 项':''),
    ...rows.flatMap(w=>[label(w.state)+' · '+w.title+' ['+w.id+']',w.expected&&'目标 · '+w.expected,
      ['submitted','review'].includes(w.state)&&('待验收候选  '+(w.candidate??'未核实')),w.delivery&&'提交说明 · '+w.delivery]),
    limitation,...candidates.map(oid=>oid===v.oid?'候选与当前提交相同。':['候选工作流  '+oid,...evidence(oid)].join('\n')),
    ...(v.jobs?.length?['当前提交工作流',...evidence(v.oid)]:[]),
    a?'此前接受 · '+a.title+'  '+a.candidate:'未核实接受版本',
    issue,byDoc&&!issue&&!doc&&'尚未选定可读资料',...docs.map(p=>'固定版本资料 · '+docUrl(v,p)),
    '其他设备未上传内容未知。工作记录不证明进程在运行，不授权开工或写入。'
  ].filter(Boolean).join('\n');
  return {focus,held,reports,rows,count,known,risk,guidance,candidates,runs,other,limitation,versions,summary};
}
