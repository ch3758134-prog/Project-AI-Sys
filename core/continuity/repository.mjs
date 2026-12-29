import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {canonical,exists,fullSha,sha,strictJson,atomic,read} from '../workflow/state.mjs';
import {executable} from '../workflow/git.mjs';

export function check(condition,reason){
  if(!condition)throw Object.assign(new Error(reason),{reason});
}
export const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/.test(x);
export const safePath=x=>typeof x==='string'&&x.length<=512&&x.split('/').every(s=>
  /^[\p{Letter}\p{Number}_. -]+$/u.test(s)&&!/[. ]$/.test(s)&&!/^ /.test(s)&&
  !/^(\.git|con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(s));
export const split0=x=>x?x.split('\0').slice(0,-1):[];
export function context(input){
  const root=canonical(path.resolve(input)),dot=canonical(path.join(root,'.git'));
  check(fs.lstatSync(dot).isDirectory(),'standalone-clone-required');
  for(const file of ['objects','refs','config','HEAD'])canonical(path.join(dot,file));
  for(const file of ['commondir','shallow','info/grafts','objects/info/alternates','objects/info/http-alternates'])
    check(!exists(path.join(dot,file)),'incomplete-or-shared-history');
  const dir=path.join(dot,'pais-r3'),hook=path.join(dot,'hooks','pre-push');
  if(exists(dir))canonical(dir);
  const clean={};
  for(const k of ['PATH','Path','SystemRoot','WINDIR','TEMP','TMP','TMPDIR','HOME','USERPROFILE','APPDATA','LOCALAPPDATA'])
    if(process.env[k])clean[k]=process.env[k];
  const git=executable('git');
  // No inherited Git redirection, credentials or candidate-supplied hooks in managed operations.
  function run(args,{input,env,optional=false,bytes=false}={}){
    const r=spawnSync(git,['-c','core.hooksPath='+osNull,'-c','core.fsmonitor=false',
      '-c','credential.helper=','-c','protocol.allow=never','-c','protocol.file.allow=always',
      '-c','protocol.https.allow=always','-c','http.followRedirects=false',
      '-c','push.followTags=false','-c','push.recurseSubmodules=no',...args],{
      cwd:root,env:{...clean,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:osNull,GIT_OPTIONAL_LOCKS:'0',
        GIT_TERMINAL_PROMPT:'0',GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',LC_ALL:'C',...env},
      input,windowsHide:true,timeout:30000,maxBuffer:8388608});
    check(!r.error&&r.status!==null,'git-unavailable-timeout-or-limit');
    if(optional)return r;
    check(r.status===0,'git-'+args[0]+'-failed');
    return bytes?r.stdout:new TextDecoder('utf-8',{fatal:true}).decode(r.stdout);
  }
  const osNull=process.platform==='win32'?'NUL':'/dev/null';
  const g=(...args)=>run(args).trimEnd();
  const config=g('config','--file',path.join(dot,'config'),'--no-includes','--list','--name-only').split(/\r?\n/);
  const allowed=/^(core\.(repositoryformatversion|filemode|bare|logallrefupdates|ignorecase|symlinks|autocrlf|precomposeunicode|longpaths|protectntfs|protecthfs|eol|editor)|remote\.[^.]+\.(url|fetch)|branch\..+\.(remote|merge|rebase|vscode-merge-base)|user\.(name|email)|gui\..+|gc\.auto)$/i;
  check(config.every(k=>allowed.test(k)),'unsupported-config-or-hooksPath');
  check(!path.relative(dot,g('rev-parse','--absolute-git-dir'))&&!g('for-each-ref','--format=%(refname)','refs/replace'),'wrong-git-directory');
  const head=()=>g('rev-parse','--verify','HEAD');
  const ancestor=(a,b)=>{
    check(fullSha(a)&&fullSha(b),'bad-oid');
    const r=run(['merge-base','--is-ancestor',a,b],{optional:true});
    check([0,1].includes(r.status),'history-unavailable');return !r.status;
  };
  const checkHooks=()=>{
    // Inspect effective settings too: a global hooksPath overrides .git/hooks.
    const r=spawnSync(git,['config','--get','core.hooksPath'],{
      cwd:root,env:clean,windowsHide:true,timeout:5000,stdio:'ignore'});
    check(!r.error&&r.status===1,'custom-hooks-path');
    const hooks=path.dirname(hook);
    if(exists(hooks))canonical(hooks);
  };
  return {root,dot,dir,hook,run,g,clean,head,ancestor,checkHooks};
}

export function validate(c,p){
  check(p&&p.schema==='pais/continuity/1'&&['lab','github','public'].includes(p.transport),'bad-profile');
  check(Object.keys(p).sort().join(',')==='account,entry,mode,paths,product,ref,repo,schema,temporary,transport,until,url,work','profile-fields');
  check(validId(p.product)&&validId(p.work)&&['observe','develop'].includes(p.mode)&&
    typeof p.repo==='string'&&p.repo.split('/').length===2&&p.repo.split('/').every(validId),'bad-identity');
  check(typeof p.ref==='string'&&p.ref.startsWith('refs/heads/')&&!p.ref.startsWith('refs/heads/handoff/')&&
    p.ref.slice(11).split('/').every(validId)&&c.g('check-ref-format',p.ref)==='','bad-ref');
  check(p.entry===null||safePath(p.entry),'bad-entry');
  check(typeof p.temporary==='boolean'&&(!p.temporary||p.transport==='lab'),'handoff-not-authorized');
  check(Array.isArray(p.paths)&&p.paths.length&&p.paths.every(s=>typeof s==='string'&&safePath(s.replace(/\/$/,''))),'bad-scope');
  check(typeof p.until==='string'&&Number.isFinite(Date.parse(p.until))&&new Date(p.until).toISOString()===p.until,'bad-deadline');
  check(c.g('config','--local','--get-all','remote.origin.url')===p.url&&c.g('remote','get-url','--push','--all','origin')===p.url,'wrong-origin');
  if(p.transport==='lab'){
    check(p.account===null&&canonical(p.url)&&fs.lstatSync(p.url).isDirectory()&&
      fs.lstatSync(canonical(path.join(p.url,'HEAD'))).isFile()&&!exists(path.join(p.url,'.git')),'lab-bare-required');
  }else{
    check(p.url==='https://github.com/'+p.repo+'.git','canonical-https-required');
    if(p.transport==='public')check(p.mode==='observe'&&p.account===null,'public-read-only');
    else check(p.account&&validId(p.account.login)&&Object.keys(p.account).sort().join(',')==='id,login,ownerId,repoId'&&
      [p.account.id,p.account.ownerId,p.account.repoId].every(x=>typeof x==='string'&&/^[1-9]\d*$/.test(x)),'bad-account-binding');
  }
  return p;
}

export function verifyIdentity(p,user,repo,write){
  check(String(user.id)===p.account.id&&user.login===p.account.login,'wrong-account');
  check(String(repo.id)===p.account.repoId&&String(repo.owner?.id)===p.account.ownerId&&
    repo.full_name===p.repo&&repo.permissions?.pull===true,'wrong-repository');
  if(write)check(repo.permissions.push===true&&!repo.archived,'no-write-permission');
}

// Only the selected gh login is queried. Never return a token in a command result.
function network(c,p,write){
  if(p.transport!=='github')return {};
  const gh=executable('gh');
  function invoke(args,env={}){
    const r=spawnSync(gh,args,{cwd:c.dir,env:{...c.clean,GH_PROMPT_DISABLED:'1',GH_NO_UPDATE_NOTIFIER:'1',...env},
      timeout:12000,windowsHide:true,maxBuffer:1048576});
    check(!r.error&&r.status===0,'gh-identity-unavailable');return r.stdout.toString().trim();
  }
  const token=invoke(['auth','token','--hostname','github.com','--user',p.account.login,'--no-refresh']);
  check(token&&!/\s/.test(token),'invalid-credential');
  const api=route=>strictJson(invoke(['api','--hostname','github.com',route],{GH_TOKEN:token}));
  verifyIdentity(p,api('user'),api('repos/'+p.repo),write);
  return {GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'http.https://github.com/.extraheader',
    GIT_CONFIG_VALUE_0:'Authorization: Basic '+Buffer.from('x-access-token:'+token).toString('base64')};
}
export function transport(c,p,write=false){
  const env=network(c,p,write);
  const call=args=>c.run(args,{env});
  function remote(ref,missing=false){
    const result=call(['ls-remote','--refs',p.url,ref]).trim();
    if(!result&&missing)return null;
    const [oid,name]=result.split('\t');
    check(name===ref&&fullSha(oid),'missing-or-ambiguous-ref');
    if(c.run(['cat-file','-e',oid+'^{commit}'],{optional:true}).status!==0){
      call(['fetch','--no-tags','--no-write-fetch-head','--no-auto-maintenance',p.url,ref]);
      check(c.run(['cat-file','-e',oid+'^{commit}'],{optional:true}).status===0,'remote-moved-during-fetch');
    }
    return oid;
  }
  function push(oid,ref){
    check(write&&p.transport!=='public'&&fullSha(oid)&&
      (ref===p.ref||(p.temporary&&ref==='refs/heads/handoff/'+p.work)),'target-denied');
    call(['push','--porcelain',p.url,oid+':'+ref]);
  }
  return {remote,push};
}
export function state(c){
  const value=read(path.join(c.dir,'binding.json'));
  check(value.root===c.root&&value.digest===sha(JSON.stringify(value.profile)),'binding-changed');
  return validate(c,value.profile);
}
export function bind(c,p){
  validate(c,p);
  check(!exists(c.dir),'already-bound');
  fs.mkdirSync(c.dir,{mode:0o700});
  atomic(path.join(c.dir,'binding.json'),{root:c.root,digest:sha(JSON.stringify(p)),profile:p});
  return {product:p.product,work:p.work,ref:p.ref,transport:p.transport};
}
