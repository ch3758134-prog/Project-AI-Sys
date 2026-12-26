import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { canonical, exists, fullSha, requireThat, LabError, sha } from './state.mjs';
export const REF = 'refs/heads/main';
export const JOURNAL = 'project/PROJECT_MANAGEMENT.json';
export const SOURCE = 'CanLab/Program.cs';
export function executable(name) {
  const folders = (process.env.PATH ?? process.env.Path ?? '').split(path.delimiter);
  for (const folder of folders) {
    if (!path.isAbsolute(folder)) continue;
    const file = path.join(folder, process.platform === 'win32' ? name + '.exe' : name);
    try { if (fs.statSync(file).isFile()) return fs.realpathSync.native(file); } catch {}
  }
  throw new LabError(name + ' executable unavailable', 4);
}
export function env(root) {
  const clean = {};
  // No inherited GIT_*, GH_*, GITHUB_*, proxy, credential or MSBuild overrides.
  for (const k of ['PATH','Path','SystemRoot','SYSTEMROOT','WINDIR','TEMP','TMP','TMPDIR','HOME','USERPROFILE','LOCALAPPDATA','APPDATA','ProgramFiles','ProgramFiles(x86)','ProgramData','DOTNET_ROOT']) if (process.env[k]) clean[k] = process.env[k];
  Object.assign(clean,{GIT_OPTIONAL_LOCKS:'0',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:path.join(root,'authority','empty.gitconfig'),GIT_TERMINAL_PROMPT:'0',GIT_NO_REPLACE_OBJECTS:'1',GIT_PROTOCOL_FROM_USER:'0',LC_ALL:'C',DOTNET_CLI_TELEMETRY_OPTOUT:'1',DOTNET_NOLOGO:'1',DOTNET_SKIP_FIRST_TIME_EXPERIENCE:'1',DOTNET_CLI_HOME:path.join(root,'state','dotnet-home'),NUGET_PACKAGES:path.join(root,'state','packages')});
  return clean;
}
export function git(root, cwd, args, { allowFailure = false, raw = false } = {}) {
  const result = spawnSync(executable('git'), ['-c','protocol.file.allow=always','-c','protocol.ext.allow=never','-c','protocol.http.allow=never','-c','protocol.https.allow=never','-c','protocol.ssh.allow=never','-c','core.hooksPath='+path.join(root,'authority','empty-hooks'),'-c','core.fsmonitor=false','-c','credential.helper=','-c','core.autocrlf=false',...args],{cwd,env:env(root),encoding: raw ? null : 'utf8',timeout:15000,maxBuffer:2*1024*1024,windowsHide:true});
  if (result.error || result.status === null) throw new LabError('Git command unavailable/timed out: '+args[0],4);
  if (result.status !== 0 && !allowFailure) throw new LabError('Git '+args[0]+' rejected: '+String(result.stderr).trim().slice(0,800),4);
  return allowFailure ? result : raw ? result.stdout : result.stdout.trim();
}
export function inspectRepo(root, dir, bare = false) {
  canonical(dir); const dot = bare ? dir : path.join(dir,'.git'); canonical(dot);
  requireThat(fs.lstatSync(dot).isDirectory(), 'Shared/worktree .git rejected',4);
  for (const f of ['objects/info/alternates','objects/info/http-alternates','info/grafts','shallow','commondir']) requireThat(!exists(path.join(dot,...f.split('/'))),'Alternate/shared/shallow/replaced history rejected',4);
  for (const f of ['config','objects','refs','HEAD']) canonical(path.join(dot,f));
  // Inspect only the actual config file without following includes.
  const config = git(root,root,['config','--file',path.join(dot,'config'),'--no-includes','--list','--name-only']).split(/\r?\n/).filter(Boolean);
  const allowed = /^(core\.(repositoryformatversion|filemode|bare|logallrefupdates|ignorecase|symlinks|autocrlf|precomposeunicode)|remote\.origin\.(url|fetch)|branch\.main\.(remote|merge)|user\.(name|email))$/i;
  requireThat(config.every(k=>allowed.test(k)), 'Unexpected repository config: '+config.filter(k=>!allowed.test(k)).join(','),4);
  requireThat(git(root,dir,['rev-parse','--is-bare-repository']) === String(bare),'Repository kind mismatch',4);
  const repo = git(root,dir,['rev-parse','--absolute-git-dir']); requireThat(path.resolve(repo) === dot || (process.platform==='win32' && path.resolve(repo).toLowerCase()===dot.toLowerCase()),'Git dir mismatch',4);
  const refs = git(root,dir,['for-each-ref','--format=%(refname)','refs/replace']); requireThat(!refs,'Replace ref rejected',4);
}
export function remoteHead(root) {
  const remote=path.join(root,'remote.git'); inspectRepo(root,remote,true);
  const out=git(root,root,['ls-remote','--refs',remote,REF]).split(/\s+/);
  requireThat(out.length===2 && fullSha(out[0]) && out[1]===REF,'Remote main unknown',4); return out[0];
}
export function workInfo(root) {
  const work=path.join(root,'work'),remote=path.join(root,'remote.git'); inspectRepo(root,work);
  const value=git(root,work,['config','--local','--get-all','remote.origin.url']);
  requireThat(path.resolve(value)===remote && !value.includes('\n'),'Wrong remote',4);
  requireThat(git(root,work,['symbolic-ref','HEAD'])===REF,'Work branch must be main',4);
  const head=git(root,work,['rev-parse','HEAD']);
  const dirty=git(root,work,['status','--porcelain=v1','-z','--untracked-files=all'],{raw:true});
  return {head,dirty:dirty.length!==0,statusSha:sha(dirty)};
}
export function localConfig(root,dir) { git(root,dir,['config','user.name','CAN-Lab fixture']); git(root,dir,['config','user.email','can-lab@example.invalid']); }
export function cloneExact(root,source,dir,commit) {
  requireThat(fullSha(commit),'Full SHA required',2); canonical(path.dirname(dir)); requireThat(!exists(dir),'Clone target exists',4);
  git(root,root,['clone','--no-local','--no-checkout','--',source,dir]); localConfig(root,dir);
  git(root,dir,['checkout','--detach',commit]); requireThat(git(root,dir,['rev-parse','HEAD'])===commit,'Checkout SHA mismatch',4);
}
export function journalBytes(root, repo, at) { requireThat(fullSha(at),'Invalid journal commit',4);return git(root,repo,['show',at+':'+JOURNAL],{raw:true}); }
export function ancestor(root,repo,a,b) { return git(root,repo,['merge-base','--is-ancestor',a,b],{allowFailure:true}).status===0; }
export function checkCandidate(root,base,candidate,workHead) {
  const work=path.join(root,'work');
  requireThat(fullSha(base)&&fullSha(candidate)&&fullSha(workHead),'Full SHA required',2);
  requireThat(candidate!==base&&ancestor(root,work,base,candidate)&&ancestor(root,work,candidate,workHead),'Candidate not in active work history');
  const rows=git(root,work,['rev-list','--reverse','--parents',base+'..'+candidate]).split('\n');
  let previous=base;
  for(const row of rows) {
    const [commit,parent,...more]=row.trim().split(/\s+/);
    requireThat(fullSha(commit)&&parent===previous&&more.length===0,'Nonlinear candidate history');
    const changed=git(root,work,['diff-tree','--no-commit-id','--name-only','--no-renames','-r','-z',parent,commit],{raw:true}).toString('utf8').split('\0').filter(Boolean);
    requireThat(changed.length===1&&changed[0]===SOURCE,'Candidate changes disallowed path');
    const tree=git(root,work,['ls-tree',commit,'--',SOURCE]);
    requireThat(/^100644 blob [a-f0-9]{40}\tCanLab\/Program\.cs$/.test(tree),'Candidate file mode invalid');
    const bytes=git(root,work,['show',commit+':'+SOURCE],{raw:true});
    requireThat(bytes.length<=65536 && !bytes.includes(0) && !bytes.toString('utf8').startsWith('version https://git-lfs.github.com/spec/'),'Candidate content invalid');
    previous=commit;
  }
  requireThat(previous===candidate,'Incomplete candidate chain');
  return git(root,work,['rev-parse',candidate+'^{tree}']);
}
export function align(root,expected) {
  const work=path.join(root,'work'),before=workInfo(root); if(before.dirty)return false;
  if(before.head===expected)return true;
  git(root,work,['fetch','--no-tags',path.join(root,'remote.git'),REF]);
  requireThat(git(root,work,['rev-parse','FETCH_HEAD'])===expected,'Remote changed during alignment',4);
  if(!ancestor(root,work,before.head,expected))return false;
  git(root,work,['merge','--ff-only','--no-overwrite-ignore','--no-autostash',expected]);
  return workInfo(root).head===expected;
}
