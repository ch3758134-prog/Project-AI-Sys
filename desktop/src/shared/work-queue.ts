export type QueueFilter='open'|'all'|'done'|'review'|'waiting';
export type QueueWork={id:string;title:string;requirements:string;expected:string;responsible:string;state:string;accepted:boolean};
export function workInQueue(w:QueueWork,filter:QueueFilter):boolean{
 const done=w.state==='cancelled'||w.accepted;
 return filter==='all'||filter==='done'&&done||filter==='open'&&!done||filter==='review'&&(['submitted','review'].includes(w.state)||w.state==='accepted'&&!w.accepted)||filter==='waiting'&&w.state==='blocked';
}
export function workQueue(rows:readonly QueueWork[],filter:QueueFilter,query:string,role:string,scope?:ReadonlySet<string>|null):string[]{
 const q=query.trim().toLocaleLowerCase();
 return rows.filter(w=>(!scope||scope.has(w.id))&&workInQueue(w,filter)&&(!role||w.responsible===role)&&(!q||[w.title,w.requirements,w.expected,w.responsible].join(' ').toLocaleLowerCase().includes(q))).map(w=>w.id);
}
export function chooseWorkDetail(ids:readonly string[],requested?:string):string|undefined{return requested||ids[0];}
