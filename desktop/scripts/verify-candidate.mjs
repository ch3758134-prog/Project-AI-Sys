// Collect real C0 evidence. No application launch, userData access, git writes or source repair.
import {spawnSync,execFileSync} from 'node:child_process';
import {mkdtempSync,openSync,closeSync,readFileSync,writeFileSync,existsSync,realpathSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const args=process.argv.slice(2);
// Validate the actual consumer schema independently of Git/network availability.
// Useful for a proposed projection before committing it to the shared branch.
if(args[0]==='--project-view'){
 if(args.length>2){console.error('Supply at most one projection file.');process.exit(2);}
 try{
  const {parseProjectView}=await import('../src/shared/project-view.ts');
  const {parseUniqueJson}=await import('../src/shared/strict-json.ts');
  const file=args[1]||fileURLToPath(new URL('../../project/PROJECT_VIEW.json',import.meta.url));
  const view=parseProjectView(parseUniqueJson(readFileSync(file,'utf8')),{name:'Project-AI-Sys',repo:'ch3758134-prog/Project-AI-Sys',managementRef:'main'});
  console.log(JSON.stringify({topics:view.topics.length,sources:view.sources.length,actions:view.actions.length,outputs:(view.outputs||[]).length}));
  console.log('Project view schema passed; Git evidence, authorization and actual runtime remain unverified.');
 }catch(e){console.error('Project view schema failed: '+String(e));process.exitCode=1;}
 process.exit(process.exitCode||0);
}
if(args.length===1&&args[0]==='--shared-knowledge'){
 try{
  const {preflightSelfKnowledge}=await import('../src/main/local-git-asset.ts');
  const result=await preflightSelfKnowledge(fileURLToPath(new URL('../../',import.meta.url)));
  console.log(JSON.stringify(result,null,2));
  if(result.failures.length)process.exitCode=1;
  else console.log('Shared Git history preflight passed; other sources and actual validation remain separate.');
 }catch(e){console.error('Shared knowledge not verified: '+String(e));process.exitCode=1;}
 process.exit(process.exitCode||0);
}
if(args.includes('--help')){
 console.log('node scripts/verify-candidate.mjs <40-character candidate SHA> [--prepare]');
 console.log('node --experimental-strip-types scripts/verify-candidate.mjs --project-view [file]');
 console.log('node --experimental-strip-types scripts/verify-candidate.mjs --shared-knowledge');
 process.exit(0);
}
const expected=args[0],prepare=args.includes('--prepare');
if(!/^[a-f0-9]{40}$/.test(expected||'')||args.length!==(prepare?2:1)||prepare&&args[1]!=='--prepare'){
 console.error('Supply the exact candidate SHA; --prepare explicitly allows npm install or npm ci.');
 process.exit(2);
}
const out=mkdtempSync(path.join(tmpdir(),'pais-c0-')),log=path.join(out,'verification.log'),summary=path.join(out,'summary.json');
const result={candidate:expected,head:null,platform:process.platform,arch:process.arch,node:process.version,startedAt:new Date().toISOString(),steps:[],lockSha256:null,finishedAt:null,sourceVerified:false};
const git=(...a)=>execFileSync('git',['--no-replace-objects',...a],{cwd:root,encoding:'utf8',windowsHide:true,timeout:15000}).trim();
// A clean tracked diff alone is insufficient: TypeScript, npm tests and Vite
// can consume untracked or ignored inputs. Only known dependency/build outputs
// may remain outside the commit. Do not clean or overwrite any local files.
// Git's repository/index environment can redirect status to a different clean
// checkout while npm still builds the physical directory containing this script.
const repositoryOverrides=new Set([
 'GIT_DIR','GIT_WORK_TREE','GIT_COMMON_DIR','GIT_INDEX_FILE','GIT_OBJECT_DIRECTORY',
 'GIT_ALTERNATE_OBJECT_DIRECTORIES','GIT_IMPLICIT_WORK_TREE','GIT_NAMESPACE',
 'GIT_CONFIG','GIT_CONFIG_COUNT','GIT_CONFIG_PARAMETERS','GIT_GRAFT_FILE',
 'GIT_SHALLOW_FILE','GIT_PREFIX','GIT_LITERAL_PATHSPECS','GIT_GLOB_PATHSPECS',
 'GIT_NOGLOB_PATHSPECS','GIT_ICASE_PATHSPECS'
]);
function assertCandidateSource(){
 const overrides=Object.keys(process.env).filter(key=>repositoryOverrides.has(key.toUpperCase()));
 if(overrides.length)throw Error('Git repository environment overrides detected: '+overrides.join(', ')+'. Use an isolated exact checkout without overrides.');
 const physicalRoot=realpathSync.native(path.resolve(root,'..'));
 const gitRoot=realpathSync.native(git('rev-parse','--show-toplevel'));
 if(path.relative(physicalRoot,gitRoot)!=='')throw Error('Git worktree root differs from the physical build repository. Preserve both checkouts; use an isolated exact checkout.');
 // Replacement refs can make a different tree appear clean under the same HEAD.
 // Refuse the altered local interpretation; never remove the user's refs.
 if(process.env.GIT_REPLACE_REF_BASE||git('for-each-ref','--format=%(refname)','refs/replace/'))throw Error('Git replacement refs or alternate replacement namespace detected. Use an isolated exact checkout without replacements.');
 result.head=git('rev-parse','HEAD');
 if(result.head!==expected)throw Error('Candidate mismatch. Preserve the current worktree.');
 if(git('status','--porcelain=v1','--untracked-files=no','--ignore-submodules=none'))throw Error('Tracked source is modified. Preserve changes; do not reset or clean.');
 const hidden=git('ls-files','-v','--full-name','--',':/').split('\n').filter(line=>/^[a-zS] /.test(line));
 if(hidden.length)throw Error('Source has assume-unchanged or skip-worktree index entries. Use an isolated exact checkout: '+hidden.slice(0,5).join('; '));
 // Deliberately do not use --exclude-standard: global/local ignores can hide
 // additional tests, environment files or source. Explicit root-relative
 // exceptions match only the existing Desktop-generated directories.
 const extra=git('ls-files','--full-name','--others','--directory','--no-empty-directory',
  '--exclude=/desktop/node_modules/','--exclude=/desktop/dist/','--exclude=/desktop/out/','--exclude=/desktop/release-candidate/','--',':/');
 if(extra)throw Error('Untracked verification inputs exist outside allowed output directories. Preserve them; use an isolated exact checkout: '+extra.split('\n').slice(0,5).join('; '));
}
function step(label,command,args=[]){
 console.log(label+' — log: '+log);
 const fd=openSync(log,'a');
 let r;
 try{
  writeFileSync(fd,'\n=== '+label+' ===\n');
  r=spawnSync(command,args,{cwd:root,stdio:['ignore',fd,fd],windowsHide:true,timeout:20*60*1000});
 }finally{closeSync(fd);}
 const passed=r.status===0&&!r.error&&!r.signal;
 result.steps.push({label,exitCode:r.status,signal:r.signal||null,error:r.error?.message||null,passed});
 console.log(label+': '+(passed?'PASS':'FAIL'));
 return passed;
}
function npm(label,args){
 return process.platform==='win32'?step(label,process.env.ComSpec||'cmd.exe',['/d','/s','/c','npm '+args.join(' ')]):step(label,'npm',args);
}
function skipped(label,reason){result.steps.push({label,passed:false,skipped:true,reason});}
try{
 assertCandidateSource();
 const env=step('Environment',process.execPath,['scripts/check-env.mjs','source']);
 if(!env)throw Error('Environment check failed.');
 if(!npm('npm version',['--version']))throw Error('npm unavailable.');
 if(prepare&&!npm('Dependency preparation',[existsSync(path.join(root,'package-lock.json'))?'ci':'install']))throw Error('Dependency preparation failed.');
 const lock=path.join(root,'package-lock.json');
 if(existsSync(lock)){
  const bytes=readFileSync(lock);result.lockSha256=createHash('sha256').update(bytes).digest('hex');
  writeFileSync(path.join(out,'package-lock.json'),bytes);
 }
 if(!step('Build prerequisites',process.execPath,['scripts/check-env.mjs','build']))throw Error('Build prerequisites incomplete; use --prepare once if needed.');
 // Execute tests even if the build fails, to consolidate independent defects in a single report.
 npm('Full build',['run','build']);
 npm('Full tests',['test']);
 // Recheck the same source boundary after actual build and tests. A failed
 // check (including a Git error) must never retain sourceVerified=true.
 assertCandidateSource();
 result.sourceVerified=true;
}catch(e){result.error=String(e);console.error(result.error);}
finally{
 for(const label of ['Full build','Full tests'])if(!result.steps.some(s=>s.label===label))skipped(label,'Prerequisites failed');
 result.finishedAt=new Date().toISOString();
 result.passed=result.sourceVerified&&!!result.lockSha256&&!result.error&&result.steps.every(s=>s.passed);
 writeFileSync(summary,JSON.stringify(result,null,2)+'\n');
 console.log('Evidence: '+out+'\n'+(result.passed?'BUILD AND TEST PASS; actual Windows runtime acceptance is still separate.':'NOT PASSED; retain evidence.'));
 process.exitCode=result.passed?0:1;
}
