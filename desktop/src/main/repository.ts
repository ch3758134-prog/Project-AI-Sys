import {git,verifyRoot,parseChanges} from './git.ts';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {validateRelative,readSource} from './files.ts';
import {untrackedDirectory} from '../shared/repository.ts';
import type {RepositoryView,RepositoryRef,RepositoryCommit,RepositoryHistory,RepositoryDiffTarget,RepositoryDiff,RepositoryWorktree} from '../shared/repository.ts';

const shaPattern=/^[a-f0-9]{40}$/;
const run=(root:string,args:string[],limit=8*1024*1024)=>git(root,['--no-replace-objects',...args],limit);
const text=async(root:string,args:string[]) => (await run(root,args)).toString('utf8').trimEnd();
const samePath=(left:string,right:string)=>{const a=path.resolve(left),b=path.resolve(right);return process.platform==='win32'?a.toLowerCase()===b.toLowerCase():a===b;};
async function commit(root:string,sha:string){
 if(typeof sha!=='string'||!shaPattern.test(sha))throw Error('请选择确切的 Git 提交');
 const actual=await text(root,['rev-parse','--verify',sha+'^{commit}']);
 if(actual!==sha)throw Error('不是确切的提交对象');
 return sha;
}
export function parseWorktrees(raw:string):RepositoryWorktree[]{
 const rows:RepositoryWorktree[]=[];let current:RepositoryWorktree|undefined;
 for(const field of raw.split('\0')){
  if(field.startsWith('worktree ')){if(current)rows.push(current);current={path:field.slice(9),head:null,branch:'',detached:false,bare:false,locked:false,prunable:false,workingTree:'unknown',changeCount:null};}
  else if(current){if(field.startsWith('HEAD ')&&shaPattern.test(field.slice(5)))current.head=field.slice(5);
   else if(field.startsWith('branch '))current.branch=field.slice(7).replace(/^refs\/heads\//,'');
   else if(field==='detached')current.detached=true;
   else if(field==='bare')current.bare=true;
   else if(field==='locked'||field.startsWith('locked '))current.locked=true;
   else if(field==='prunable'||field.startsWith('prunable '))current.prunable=true;
  }
 }
 if(current)rows.push(current);return rows;
}
async function observeWorktree(worktree:RepositoryWorktree,currentRoot:string,currentHead:string|null,currentChangeCount:number,currentTracking:RepositoryView['tracking']):Promise<RepositoryWorktree>{
 if(worktree.bare||worktree.prunable)return worktree;
 try{
  const root=await verifyRoot(worktree.path),sameRoot=samePath(root,currentRoot);
  if(sameRoot)return {...worktree,workingTree:currentChangeCount?'dirty':'clean',changeCount:currentChangeCount,...(currentTracking?{tracking:currentTracking}:{})};
  if(!worktree.head)return worktree;
  const before=await text(root,['rev-parse','--verify','HEAD']).catch(()=>null);
  if(before!==worktree.head)return worktree;
  const raw=(await run(root,['status','--porcelain=v1','-z','--no-renames','--untracked-files=all','--ignore-submodules=none'])).toString('utf8');
  let count=0;
  if(raw){const fields=raw.split('\0');if(fields.pop()!=='')return worktree;count=fields.length;}
  const upstream=await text(root,['rev-parse','--abbrev-ref','--symbolic-full-name','@{upstream}']).catch(()=>''),counts=upstream?await text(root,['rev-list','--left-right','--count','HEAD...@{upstream}']).catch(()=>''):'';
  const match=/^(\d+)\s+(\d+)$/.exec(counts),after=await text(root,['rev-parse','--verify','HEAD']).catch(()=>null);
  if(after!==before)return worktree;
  return {...worktree,workingTree:count?'dirty':'clean',changeCount:count,...(match?{tracking:{ref:upstream,ahead:Number(match[1]),behind:Number(match[2])}}:{})};
 }catch{return worktree;}
}
export async function repositoryView(directory:string):Promise<RepositoryView>{
 const root=await verifyRoot(directory);
 const head=await text(root,['rev-parse','--verify','HEAD']).catch(()=>null);
 if(head!==null&&!shaPattern.test(head))throw Error('不支持的 Git 对象格式');
 const branch=await text(root,['symbolic-ref','--quiet','--short','HEAD']).catch(()=>'');
 const raw=await text(root,['for-each-ref','--count=301','--sort=refname','--format=%(refname)%00%(objecttype)%00%(objectname)%00%(*objecttype)%00%(*objectname)%00%(symref)','refs/heads','refs/remotes','refs/tags']);
 const rows=raw?raw.split('\n'):[];
 const refs:RepositoryRef[]=[];
 for(const row of rows.slice(0,300)){
  const [name,type,object,peeledType,peeled,symref]=row.split('\0');
  if(symref)continue;
  const sha=type==='commit'?object:peeledType==='commit'?peeled:'';
  if(!shaPattern.test(sha))continue;
  const kind=name.startsWith('refs/heads/')?'branch':name.startsWith('refs/remotes/')?'remote':'tag';
  refs.push({name,sha,kind});
 }
 const rawStatus=(await run(root,['status','--porcelain=v1','-z','--no-renames','--untracked-files=all','--ignore-submodules=none'])).toString('utf8');
 const fields=rawStatus.split('\0');if(fields.pop()!=='')throw Error('Git 状态输出不完整');
 const changes=fields.map(row=>{if(row.length<4||row[2]!==' ')throw Error('Git 状态格式无效');return {index:row[0],working:row[1],path:row.slice(3)};});
 const indexToken=createHash('sha256').update(await run(root,['ls-files','--stage','-z'])).digest('hex');
 const upstream=await text(root,['rev-parse','--abbrev-ref','--symbolic-full-name','@{upstream}']).catch(()=>'');
 let tracking:RepositoryView['tracking'];
 if(head&&upstream){const counts=await text(root,['rev-list','--left-right','--count','HEAD...@{upstream}']).catch(()=>'');const m=/^(\d+)\s+(\d+)$/.exec(counts);if(m)tracking={ref:upstream,ahead:Number(m[1]),behind:Number(m[2])};}
 const listedWorktrees=parseWorktrees((await run(root,['worktree','list','--porcelain','-z'])).toString('utf8'));
 const worktrees=[] as RepositoryWorktree[];
 for(const worktree of listedWorktrees)worktrees.push(await observeWorktree(worktree,root,head,changes.length,tracking));
 return {worktrees,head,branch,refs,refsLimited:rows.length>300,changes,indexToken,tracking,observedAt:new Date().toISOString()};
}
export async function repositoryHistory(directory:string,sha:string,offset=0):Promise<RepositoryHistory>{
 const root=await verifyRoot(directory);await commit(root,sha);
 if(!Number.isSafeInteger(offset)||offset<0||offset>100000)throw Error('历史分页范围无效');
 const raw=(await run(root,['log','--topo-order','--no-show-signature','--no-notes','--encoding=UTF-8','-101','--skip='+offset,'--format=%H%x00%P%x00%an%x00%aI%x00%s','-z',sha,'--'])).toString('utf8');
 const fields=raw.split('\0');if(fields.pop()!==''||fields.length%5)throw Error('Git 历史输出不完整');
 const commits:RepositoryCommit[]=[];
 for(let i=0;i<fields.length;i+=5){
  const [hash,parents,author,date,subject]=fields.slice(i,i+5);
  if(!shaPattern.test(hash)||parents&&parents.split(' ').some(p=>!shaPattern.test(p)))throw Error('Git 历史格式无效');
  commits.push({sha:hash,parents:parents?parents.split(' '):[],author,date,subject});
 }
 return {commits:commits.slice(0,100),more:commits.length>100};
}
async function diffArgs(root:string,target:RepositoryDiffTarget,patch:boolean,file?:string):Promise<string[]>{
 if(!target||!['commits','staged','working'].includes(target.kind))throw Error('无效比较范围');
 const common=['--no-ext-diff','--no-textconv','--no-renames','--no-color',...(patch?['--patch','--no-prefix']:['--name-status','-z'])];
 const files=file===undefined?[]:[file];
 if(file!==undefined)validateRelative(file);
 if(target.kind==='commits'){
  await commit(root,target.target);
  if(target.base===null){
   const parents=await text(root,['rev-list','--parents','-n','1',target.target,'--']);
   if(parents!==target.target)throw Error('仅根提交可以与空树比较');
   return ['diff-tree','--root','--no-commit-id','-r',...common,target.target,'--',...files];
  }
  await commit(root,target.base);
  return ['diff',...common,target.base,target.target,'--',...files];
 }
 return ['diff',...common,...(target.kind==='staged'?['--cached']:[]),'--',...files];
}
export async function repositoryDiff(directory:string,target:RepositoryDiffTarget):Promise<RepositoryDiff>{
 const root=await verifyRoot(directory),args=await diffArgs(root,target,false);
 const files=parseChanges(await run(root,args)).map(({status,path})=>({status,path}));
 if(target.kind==='working')for(const c of (await repositoryView(root)).changes)if(c.index==='?'&&c.working==='?'&&!untrackedDirectory(c))files.push({status:'?',path:c.path});
 return {target,files};
}
export async function repositoryPatch(directory:string,target:RepositoryDiffTarget,file:string):Promise<string>{
 const root=await verifyRoot(directory),args=await diffArgs(root,target,true,file);
 if(target.kind==='working'){
  const raw=(await run(root,['status','--porcelain=v1','-z','--no-renames','--untracked-files=all','--',file])).toString('utf8');
  if(raw.split('\0').includes('?? '+file)){
   // A new file has no index side. Read only the explicitly selected ordinary file.
   try{
    const source=await readSource(root,file),content=source.text.replace(/\r\n|\r/g,'\n');
    if(!content)return '未跟踪文件 · 空文件';
    const lines=content.split('\n');const terminated=lines.at(-1)==='';if(terminated)lines.pop();
    if(lines.length>30000)return '未跟踪文件 · 行数超过预览上限，请打开原件';
    return ['未跟踪文件 · '+source.encoding,'@@ -0,0 +1,'+lines.length+' @@',...lines.map(l=>'+'+l),...(!terminated?['\\ No newline at end of file']:[])].join('\n');
   }catch{return '未跟踪文件 · 无法预览文本（文件过大、二进制、链接或已变化），请检查原件';}
  }
 }
 return (await run(root,args,2*1024*1024)).toString('utf8');
}
