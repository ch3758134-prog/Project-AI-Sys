import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {read,canonical,sha,exists,atomic,requireThat as check} from '../workflow/state.mjs';
const inside=(root,p)=>{
  const d=path.relative(root,p);
  return !path.isAbsolute(d)&&d!=='..'&&!d.startsWith('..'+path.sep);
};
// Optional event handler. It signals a boundary only. It never connects to a network or echoes input.
export function hint(profile,cwd,event,elapsed=()=>0){
  if(!['SessionStart','UserPromptSubmit'].includes(event))return {};
  const root=canonical(path.resolve(cwd));
  const match=profile.roots?.filter(r=>inside(r,root));
  if(match?.length!==1||elapsed()>=500)return {};
  if(event==='UserPromptSubmit'&&!profile.changed)return {};
  const additionalContext='已登记的研发现场。发起或恢复工作时调用已安装的只读接续入口，核对原件及已有选择。未授权时只读，无法核对时沿用原项目规则。';
  return {hookSpecificOutput:{hookEventName:event,additionalContext}};
}

// One local fingerprint per registered root. No hook stdin, network or project writes.
export function privateHome(dir){
  canonical(dir);
  for(let p=dir; ;p=path.dirname(p)){
    if(exists(path.join(p,'.git')))throw Object.assign(new Error('cache-in-workspace'),{reason:'cache-in-workspace'});
    if(path.dirname(p)===p)return dir;
  }
}

export function boundary(dir,cwd,event){
  privateHome(dir);
  const started=performance.now(),elapsed=()=>performance.now()-started;
  const hints=path.join(dir,'hints.json');
  check(fs.statSync(canonical(hints)).size<16384,'hints-size');
  const profile=read(hints),roots=profile.roots.filter(r=>inside(r,cwd));
  if(roots.length!==1)return {};
  const root=canonical(roots[0]);
  check(!inside(root,dir),'private-home-required');
  const git=path.join(root,'.git');
  const head=path.join(git,'HEAD');
  const small=p=>{
    const stat=fs.lstatSync(canonical(p));
    check(stat.isFile()&&stat.size<=512,'bad-marker');
    return fs.readFileSync(p,'utf8').trim();
  };
  const value=small(head);
  let version='';
  if(value.startsWith('ref: refs/heads/')){
    const ref=value.slice(5);
    check(ref.split('/').every(s=>/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(s)),'bad-ref');
    const file=path.join(git,ref);
    if(exists(file))version=small(file);
  }
  const stamp=sha(JSON.stringify([value,version,profile.generation??0]));
  const name=path.join(dir,'seen-'+sha(root)+'.json');
  const changed=!exists(name)||read(name).stamp!==stamp;
  if(changed&&elapsed()<500)atomic(name,{stamp});
  return hint({roots,changed},cwd,event,elapsed);
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  let result={};
  try{
    const [event,home]=process.argv.slice(2);
    check(['SessionStart','UserPromptSubmit'].includes(event),'unsupported-event');
    result=boundary(canonical(home),process.cwd(),event);
  }catch{/* fail open for ordinary local development */}
  console.log(JSON.stringify(result));
}
