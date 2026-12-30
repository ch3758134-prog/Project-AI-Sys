// Isolated runtime verification, never uses a real operator profile or publishes to GitHub.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
const ciReadToken=process.env.PAIS_CI_READ_TOKEN;
delete process.env.PAIS_CI_READ_TOKEN;
const root=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]),expected=process.argv[4];
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',windowsHide:true}).trim();
if(git('rev-parse','HEAD')!==expected)throw Error('Wrong candidate checkout');
await fs.mkdir(out,{recursive:true});
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'pais-runtime-'));
await fs.mkdir(path.join(profile,'workspace'));
const repo='ch3758134-prog/Project-AI-Sys';
// Use only the existing read-only Actions credential for this repository's Contents API.
// Remove it before launching Electron or other child processes; never send it to external repos.
const {githubFetch}=await import(pathToFileURL(path.join(root,'desktop/src/main/github-transport.ts')).href);
async function ownGitHubRead(input,init){
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
 const headers=new Headers(init?.headers);
 if(ciReadToken&&url.origin==='https://api.github.com'&&url.pathname.startsWith('/repos/'+repo+'/contents/'))headers.set('Authorization','Bearer '+ciReadToken);
 const response=await githubFetch(input,{...init,headers});
 if(response.status===403||response.status===429){
  const limits=Object.fromEntries(['x-ratelimit-remaining','x-ratelimit-reset','retry-after'].map(key=>[key,response.headers.get(key)]).filter(([,value])=>value!==null&&/^\d+$/.test(value)));
  console.warn('PAIS_GITHUB_ACCESS '+JSON.stringify({status:response.status,authenticated:headers.has('Authorization'),...limits}));
 }
 return response;
}
// A real, read-only GitHub observation from the independent Windows runner.
// Fixed SHA is mandatory; changing branch HEADs cannot be treated as the tested candidate.
const confirmed=[];
for(const original of ['project/PROJECT_MANAGEMENT.json','project/PROJECT_VIEW.json','AGENTS.md']){
 const endpoint='https://api.github.com/repos/'+repo+'/contents/'+original+'?ref='+expected;
 const response=await ownGitHubRead(endpoint,{headers:{'Accept':'application/vnd.github+json','User-Agent':'pais-windows-verification','X-GitHub-Api-Version':'2022-11-28'},signal:AbortSignal.timeout(18000)});
 if(!response.ok)throw Error('Actual GitHub fixed read failed '+original+': HTTP '+response.status);
 const remote=await response.json();
 if(remote.type!=='file'||remote.encoding!=='base64'||typeof remote.content!=='string'||remote.size>2000000)throw Error('GitHub fixed result invalid: '+original);
 const bytes=Buffer.from(remote.content.replace(/\s/g,''),'base64'),local=await fs.readFile(path.join(root,original));
 const committed=execFileSync('git',['show','HEAD:'+original],{cwd:root,windowsHide:true});
 // Windows checkout may translate LF to CRLF; verify pinned Git object and only that text transform.
 const checkoutMatches=local.equals(committed)||Buffer.from(local.toString('utf8').replace(/\r\n/g,'\n'),'utf8').equals(committed);
 const objectMatches=bytes.equals(committed),shaMatches=remote.sha===git('rev-parse','HEAD:'+original),sizeMatches=remote.size===bytes.length;
 if(!objectMatches||!shaMatches||!sizeMatches||!checkoutMatches)throw Error('Actual GitHub fixed object mismatch '+original+' '+JSON.stringify({objectMatches,shaMatches,sizeMatches,checkoutMatches,remoteSize:remote.size,localBytes:local.length,committedBytes:committed.length}));
 confirmed.push({path:original,bytes:bytes.length,checkoutNewlineNormalized:!local.equals(committed)});
}
console.log('PAIS_REAL_REMOTE_READ '+JSON.stringify({candidate:expected,verified:confirmed,readOnly:true}));
// Exercise the real production professional reader against the same fixed public Git bytes,
// not only a hand-written Contents API comparison or a mock transport.
const {AssetReader}=await import(pathToFileURL(path.join(root,'desktop/src/main/asset-read.ts')).href);
const originalCache=path.join(profile,'fixed-originals'),reader=new AssetReader(originalCache,ownGitHubRead);
const actualAsset=await reader.remote(repo,expected,'AGENTS.md');
if(actualAsset.proof!=='verified'||!('source' in actualAsset)||actualAsset.revision!==expected||!actualAsset.source.text.includes('Project-AI-Sys'))throw Error('Production original reader did not verify the fixed Git blob');
const offlineAsset=await new AssetReader(originalCache,async()=>{throw Error('verified cache must not perform network reads');}).remote(repo,expected,'AGENTS.md');
if(offlineAsset.proof!=='verified'||!('source' in offlineAsset)||offlineAsset.source.text!==actualAsset.source.text)throw Error('Verified original cannot be re-read independently offline');
console.log('PAIS_REAL_ASSET_BLOB_EVIDENCE '+JSON.stringify({candidate:expected,path:'AGENTS.md',verified:true,offline:true,readOnly:true}));
const remoteCacheDir=path.join(originalCache,'remote');
const existingProof=(await fs.readdir(remoteCacheDir)).find(name=>name.endsWith('.blob'));
if(!existingProof)throw Error('Verified original did not preserve a Git blob identity');
await fs.rm(path.join(remoteCacheDir,existingProof));
const legacyAsset=await new AssetReader(originalCache,async()=>{throw Error('legacy cache must remain offline-readable');}).remote(repo,expected,'AGENTS.md');
if(legacyAsset.proof!=='legacy-cache'||!('source' in legacyAsset)||legacyAsset.source.text!==actualAsset.source.text)throw Error('Legacy cached original was lost during verification reset');
const recoveredAsset=await reader.remote(repo,expected,'AGENTS.md',undefined,true);
if(recoveredAsset.proof!=='verified'||!('source' in recoveredAsset)||recoveredAsset.source.text!==actualAsset.source.text)throw Error('Real fixed Git verification did not restore original evidence');
const verifiedAgain=await new AssetReader(originalCache,async()=>{throw Error('recovered cache must remain offline-verifiable');}).remote(repo,expected,'AGENTS.md');
if(verifiedAgain.proof!=='verified')throw Error('Recovered original lost trusted Git evidence on restart');
console.log('PAIS_REAL_LEGACY_REVERIFY_EVIDENCE '+JSON.stringify({candidate:expected,path:'AGENTS.md',legacyReadOnly:true,realRemoteProvenance:true,offlineAfter:true,originalUnchanged:true}));
// Independent public engineering consumer: source identity, actual management contract,
// and professional context are read from a fixed external commit. Never write or promote its framework.
const externalRepo='ch3758134-prog/AutoTest',externalSha='980309c0a3e1642c09d07aaab9319010b1c54c7c',externalDir='docs/project-management/current/';
const {createHash}=await import('node:crypto');
const externalReads=[];
async function fixedExternal(name){
 const response=await ownGitHubRead('https://api.github.com/repos/'+externalRepo+'/contents/'+externalDir+name+'?ref='+externalSha,{headers:{'Accept':'application/vnd.github+json','User-Agent':'pais-windows-verification','X-GitHub-Api-Version':'2022-11-28'},signal:AbortSignal.timeout(18000)});
 if(!response.ok)throw Error('External fixed public read failed '+name+': '+response.status);
 const value=await response.json(),bytes=Buffer.from(String(value.content||''),'base64');
 const digest=createHash('sha1').update('blob '+bytes.length).update(Buffer.from([0])).update(bytes).digest('hex');
 if(value.sha!==digest||value.size!==bytes.length||value.encoding!=='base64')throw Error('External Git blob evidence mismatch: '+name);
 externalReads.push({name,bytes:bytes.length});return JSON.parse(bytes.toString('utf8'));
}
const [externalView,externalJournal,externalTree]=await Promise.all([fixedExternal('PROJECT_VIEW.json'),fixedExternal('PROJECT_MANAGEMENT.json'),fixedExternal('PROJECT_STRUCTURE.json')]);
const {parseProjectView:parseExternalView}=await import(pathToFileURL(path.join(root,'desktop','src','shared','project-view.ts')).href);
const {parseStructure:parseExternalStructure}=await import(pathToFileURL(path.join(root,'desktop','src','shared','project-structure.ts')).href);
const {parseJournal:parseExternalJournal,replay:replayExternal}=await import(pathToFileURL(path.join(root,'desktop','src','shared','management.ts')).href);
const {projectPicture:externalPicture,pictureContext:externalContext}=await import(pathToFileURL(path.join(root,'desktop','src','shared','project-picture.ts')).href);
const externalProject={id:'external-observation',name:externalView.project,repo:externalRepo,managementRef:'R1',index:externalDir+'README.md',engines:[],remoteEngines:[],receipts:[]};
const validatedExternalView=parseExternalView(externalView,externalProject),validatedExternalTree=parseExternalStructure(externalTree,externalRepo,'R1');
const parsedExternalJournal=parseExternalJournal(externalJournal),externalState=replayExternal(parsedExternalJournal);
if(parsedExternalJournal.source?.repo!==externalRepo||parsedExternalJournal.source?.ref!=='R1')throw Error('External management authority mismatch');
const observed={at:new Date().toISOString(),managementSha:externalSha,indexPath:externalProject.index,index:'',status:'',issues:[],engines:[],receipts:[],errors:[],projectView:validatedExternalView,viewObservation:'available',structureObservation:'available',structure:validatedExternalTree};
const externalData={schema:1,projectId:externalProject.id,description:'',archived:false,items:[],projectView:{origin:'remote',value:validatedExternalView},structure:{sha:externalSha,observedAt:observed.at,value:validatedExternalTree}};
const externalResult=externalPicture(externalProject,externalData,externalState,observed);
const externalSummary=externalContext(externalResult,'MGR',true,undefined,true);
const {recoveryText:externalRecovery}=await import(pathToFileURL(path.join(root,'desktop','src','shared','recovery-text.ts')).href);
const chosenExternal=externalState.works.find(w=>w.id==='r1-c3');
if(!chosenExternal?.responsible)throw Error('External real role assignment not found');
const externalFocused=externalRecovery(externalState,{project:externalProject.name,entry:'https://github.com/'+externalRepo+'/blob/'+externalSha+'/'+externalDir+'PROJECT_MANAGEMENT.json',observedSha:externalSha,observation:'available',role:chosenExternal.responsible,manager:false,workId:chosenExternal.id,compact:true})+'\\n'+externalContext(externalResult,chosenExternal.responsible,false,chosenExternal.id,true);
if(!externalFocused.includes(chosenExternal.requirements)||!externalFocused.includes(chosenExternal.completion))throw Error('Independent professional work continuation lost the actual contract');
const unrelated=externalState.works.find(w=>w.id==='r1-c1');
if(unrelated&&externalFocused.includes(unrelated.requirements))throw Error('Focused professional contract leaks unrelated full task');

const domainsWithRealWork=externalResult.domains.filter(d=>d.works.length>0),externalFull=externalContext(externalResult,'MGR',true,undefined,false);
if(externalResult.domains.length!==8||domainsWithRealWork.length!==8||externalResult.view?.value.outputs?.length!==4||externalState.works.length!==8||!externalSummary.includes('项目内容认识')||!externalSummary.includes('主要产出')||externalSummary.length>=externalFull.length)throw Error('Independent engineering project did not recover domain-work relations, outputs and compact context');
console.log('PAIS_REAL_EXTERNAL_CONTINUATION '+JSON.stringify({fixedCommit:externalSha,readOnly:true,domainCount:externalResult.domains.length,workCount:externalState.works.length,outputCount:externalResult.view.value.outputs.length,sourceCount:externalResult.view.value.sources.length,managedDomains:domainsWithRealWork.length,fullCharacters:externalFull.length,compactCharacters:externalSummary.length,focusedCharacters:externalFocused.length,focusedWork:chosenExternal.id,verifiedOriginals:externalReads}));
// An actual public NON-CODE project uses native AGENTS/HTML history, without forcing an M2 ledger.
// Scope was reviewed separately: only already-published material, never the author's reserved position.
const studyRepo='ch3758134-prog/aca',studySha='b94dd06e595de705db9e5e5e50dbdf475b6d3021';
const studyRulePath='research/indonesia-1965/AGENTS.md';
const studyDocPath='research/indonesia-1965/briefs/readable-history/indonesia-left-history-continuous-1830-2026.html';
const studyReader=new AssetReader(path.join(profile,'isolated-public-study-cache'),ownGitHubRead);
const studyRule=await studyReader.remote(studyRepo,studySha,studyRulePath);
const published=await studyReader.remote(studyRepo,studySha,studyDocPath);
if(studyRule.proof!=='verified'||!('source' in studyRule)||!studyRule.source.text.includes('项目工作规则')||published.proof!=='verified'||published.kind!=='html'||!('source' in published))throw Error('Actual public non-code knowledge and HTML originals cannot be verified');
const {fixedAssetRoute}=await import(pathToFileURL(path.join(root,'desktop/src/shared/asset-format.ts')).href);
const {emptyObserved,observeText,searchObserved}=await import(pathToFileURL(path.join(root,'desktop/src/shared/observed-text.ts')).href);
const {researchReferences,researchContext,researchDraft,fixedResearchSource}=await import(pathToFileURL(path.join(root,'desktop/src/shared/knowledge-search.ts')).href);
const {Workspaces:StudyWorkspaces}=await import(pathToFileURL(path.join(root,'desktop/src/main/workspace.ts')).href);
const {newItem:studyNewItem}=await import(pathToFileURL(path.join(root,'desktop/src/shared/workspace.ts')).href);
const studyScope={repo:studyRepo,engines:[],repositories:[]};
const studyRoute=fixedAssetRoute({repo:studyRepo,sha:studySha,path:studyDocPath},studyRepo);
const observedStudy=observeText(emptyObserved,{route:studyRoute,revision:studySha,title:'公开发表的连续历史正文',path:studyDocPath,text:published.source.text,kind:'html'});
const studyHit=searchObserved(observedStudy,'苏加诺1926年').hits.find(hit=>hit.reference&&hit.location?.startsWith('#'));
if(!studyHit)throw Error('Actual non-code research original lost published narrative or existing chapter anchor');
const studyRefs=researchReferences([studyHit]),studyLink=fixedResearchSource(studyRoute,studySha,studyScope);
const unselectedStudy=researchContext('隔离的公开历史阅读','原件有哪些尚未索引的部分',[],{repository:studyRepo+'@'+studySha,scope:studyScope,reading:{route:studyRoute,revision:studySha,repo:studyRepo,title:'已发表固定HTML原文'},coverage:['当前原文索引不完整，零命中不能证明原件不存在']});
if(!unselectedStudy.includes(studyLink)||!unselectedStudy.includes('当前确已阅读的固定原件调查入口')||researchReferences([]).length||unselectedStudy.includes('摘录原件固定链接'))throw Error('Real fixed no-hit research inquiry lost original identity or fabricated citation');
console.log('PAIS_REAL_ZERO_HIT_SOURCE '+JSON.stringify({fixedCommit:studySha,registeredRepository:studyRepo,sourceAvailable:true,quotations:0}));
const studyContext=researchContext('隔离的公开历史阅读','确定原文与版本，不对作者政治判断作代言',[studyHit],{repository:studyRepo+'@'+studySha,knowledge:'https://github.com/'+studyRepo+'/blob/'+studySha+'/research/indonesia-1965/README.md',scope:studyScope});
if(studyRefs.length!==1||studyRefs[0].revision!==studySha||!published.source.text.includes(studyRefs[0].quote)||!studyLink||!studyContext.includes(studyLink)||!studyContext.includes(studyRefs[0].location))throw Error('Actual public historical citation lost fixed source or raw original quote');
const studyStorage=path.join(profile,'isolated-public-study-workspace'),studyWs=new StudyWorkspaces(studyStorage);
await studyWs.put('published-only',{...studyNewItem('knowledge'),...researchDraft('仅复核公开已发表正文的来源位置',studyContext,'本次只完成原文与固定版本定位；历史事实、未读档案与作者最终政治判断仍待原项目核对。'),references:studyRefs});
const savedStudy=await new StudyWorkspaces(studyStorage).load('published-only');
const studyNote=savedStudy.items.find(item=>item.kind==='knowledge'&&item.status==='草稿');
if(!studyNote||studyNote.references?.length!==1||studyNote.references[0].route!==studyRoute||studyNote.references[0].location!==studyRefs[0].location||!studyNote.body.includes(studyLink))throw Error('Actual public non-code research reference was not durable after a fresh workspace reload');
const studyOffline=await new AssetReader(path.join(profile,'isolated-public-study-cache'),async()=>{throw Error('verified study must be readable offline');}).remote(studyRepo,studySha,studyDocPath);
if(studyOffline.proof!=='verified'||!('source' in studyOffline)||studyOffline.source.text!==published.source.text)throw Error('Actual non-code published original cannot be reused offline');
console.log('PAIS_REAL_PUBLIC_RESEARCH_USE '+JSON.stringify({fixedCommit:studySha,readOnly:true,publicProject:true,requiredM2:false,sourceKind:'published HTML',fixedOriginals:2,originalBytes:Buffer.byteLength(published.source.text),anchor:studyRefs[0].location,quoteInOriginal:true,isolatedDraftPersisted:true,offlineVerified:true}));

const project={id:'runtime',name:'Project-AI-Sys 实际版本验证',repo,managementRef:'main',index:'project/INDEX.md',engines:[{id:'candidate',name:'候选源代码',root,entry:'',candidateBranch:'',repo}],remoteEngines:[],receipts:[]};
const researchRoot=await fs.mkdtemp(path.join(os.tmpdir(),'pais-research-'));
const researchGit=(...args)=>execFileSync('git',args,{cwd:researchRoot,encoding:'utf8',windowsHide:true}).trim();
researchGit('init','-b','main');researchGit('config','user.name','Isolated verification');researchGit('config','user.email','verification@example.invalid');
await fs.copyFile(path.join(root,'project','design','GIT_FIRST_PRODUCT_DECISIONS.md'),path.join(researchRoot,'研究文稿.md'));
// Small format fixtures are generated solely for the isolated reader test.
const csvRows=git('log','-6','--format=%h,%ad','--date=short');
await fs.writeFile(path.join(researchRoot,'版本记录.csv'),'Commit,Date\n'+csvRows+'\n');
const pdfText=['BT /F1 18 Tf 40 740 Td (Project workbench - isolated reader check) Tj ET','BT /F1 16 Tf 40 740 Td (Second page - panel resizing check) Tj ET'];
const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',...pdfText.map(t=>'<< /Length '+Buffer.byteLength(t)+' >>\nstream\n'+t+'\nendstream')];
let pdf='%PDF-1.4\n',offsets=[0];for(let i=0;i<objs.length;i++){offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+' 0 obj\n'+objs[i]+'\nendobj\n';}const xref=Buffer.byteLength(pdf);pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
await fs.writeFile(path.join(researchRoot,'阅读验证.pdf'),pdf);
// A committed, unanchored HTML source exercises actual fallback citation navigation.
const unanchoredHtml='<!doctype html>\n<html lang="zh-CN"><body>\n<p>UNANCHORED_HTML_2026 appears at physical source line three.</p>\n</body></html>\n';
await fs.writeFile(path.join(researchRoot,'无锚点阅读.html'),unanchoredHtml);
// Full original is real, but the bounded search index cannot cover this original's tail.
const partialHtml='<html lang="zh-CN"><body><p>VISIBLE_RESEARCH_2026</p><!--'+'x'.repeat(260000)+'--><p>UNSEEN_AFTER_INDEX_2026</p></body></html>';
await fs.writeFile(path.join(researchRoot,'不完整原文.html'),partialHtml);
researchGit('add','--','研究文稿.md','版本记录.csv','阅读验证.pdf','无锚点阅读.html','不完整原文.html');researchGit('commit','-m','Import actual design text and isolated format fixtures');
const researchHead=researchGit('rev-parse','HEAD');
const research={id:'research',name:'独立研究项目验证',repo:'',managementRef:'',index:'',engines:[{id:'documents',name:'研究文稿仓库',root:researchRoot,entry:'',candidateBranch:'',repo:''}],remoteEngines:[],receipts:[]};
const ordinary={id:'ordinary',name:'普通研究项目验证',repo:'',managementRef:'',index:'',engines:[],remoteEngines:[],receipts:[]};
const legacy={...project,id:'legacy-entry',name:'既有项目旧入口验证',index:'docs/INDEX.md',engines:[]};
await fs.writeFile(path.join(profile,'workspace','projects.json'),JSON.stringify([project,research,ordinary,legacy]));
// The software project uses its actual checked-in management journal; the disposable research
// project uses explicit test records referencing the real manuscript copied above.
const shared=JSON.parse(await fs.readFile(path.join(root,'project','PROJECT_MANAGEMENT.json'),'utf8'));
if(shared.source?.repo!==repo||shared.source?.ref!==project.managementRef)throw Error('Actual self-management source does not match main');
const {parseProjectView}=await import(pathToFileURL(path.join(root,'desktop','src','shared','project-view.ts')).href);
const {parseStructure}=await import(pathToFileURL(path.join(root,'desktop','src','shared','project-structure.ts')).href);
const ownView=parseProjectView(JSON.parse(await fs.readFile(path.join(root,'project','PROJECT_VIEW.json'),'utf8')),project);
const ownStructure=parseStructure(JSON.parse(await fs.readFile(path.join(root,'project','PROJECT_STRUCTURE.json'),'utf8')),repo,project.managementRef);
if(!ownView.topics.length||!ownView.outputs?.length||!ownStructure.nodes.length)throw Error('Actual self-project content missing');
console.log('PASS actual main project sources agree: '+ownView.topics.length+' topics, '+ownView.outputs.length+' outputs, '+shared.entries.length+' events');
// Import the actual checked-out main knowledge through the production workspace store.
// This is an isolated source observation, not a claim of live GitHub access.
const {Workspaces}=await import(pathToFileURL(path.join(root,'desktop','src','main','workspace.ts')).href);
const snapshot={at:new Date().toISOString(),managementSha:expected,indexPath:project.index,index:await fs.readFile(path.join(root,'project','INDEX.md'),'utf8'),status:await fs.readFile(path.join(root,'project','STATUS.md'),'utf8'),statusPath:'project/STATUS.md',issues:[],engines:[],receipts:[],errors:[],projectView:ownView,structure:ownStructure,viewObservation:'available',structureObservation:'available',issueCoverage:'unknown'};
await new Workspaces(path.join(profile,'workspace')).importSnapshot(project.id,repo,snapshot,project.index,project.managementRef);
await fs.writeFile(path.join(profile,'workspace','runtime.snapshot.json'),JSON.stringify(snapshot));
const tracked=git('ls-tree','-r','--name-only','HEAD').split(/\r?\n/);if(!tracked.includes('project/PROJECT_MANAGEMENT.json')||!tracked.includes(project.index))throw Error('Actual entry originals missing');
const {formalEntryChoices}=await import(pathToFileURL(path.join(root,'desktop','src','shared','project-assets.ts')).href);
const alternatives=formalEntryChoices(tracked.map(path=>({path}))).filter(path=>path!==legacy.index);
if(!alternatives.includes(project.index))throw Error('Actual formal candidate missing');
await fs.writeFile(path.join(profile,'workspace','legacy-entry.snapshot.json'),JSON.stringify({...snapshot,indexPath:legacy.index,index:'',status:'',statusPath:'docs/STATUS.md',projectView:undefined,structure:undefined,viewObservation:'absent',structureObservation:'absent',entryAlternatives:alternatives,entryAlternativesKind:'formal',errors:['隔离验证：旧登记不包含实际管理入口']}));
await fs.writeFile(path.join(profile,'workspace','legacy-entry.management.json'),JSON.stringify({state:'failed',error:'隔离验证：登记位置无管理记录，实际仓库存在正式记录'}));

await fs.writeFile(path.join(profile,'workspace','runtime.management.json'),JSON.stringify({state:'available',journal:shared,token:git('rev-parse','HEAD:project/PROJECT_MANAGEMENT.json'),observedAt:new Date().toISOString()}));
const loadShared=name=>import(pathToFileURL(path.join(root,'desktop','src','shared',name+'.ts')).href);
const {startLocalJournal,appendLocalCompound}=await loadShared('local-batch'),{append,replay}=await loadShared('management');
let eventId=0;const at=new Date().toISOString(),event=command=>({id:'layout-fixture-'+(++eventId),at,actor:{name:'隔离测试负责人',role:'owner'},command});
let journal=startLocalJournal(research,{definition:{kind:'define',purpose:'验证真实研究文稿的管理与阅读',scope:'仅隔离研究目录',success:'能够阅读并比较原件',owner:'隔离测试负责人',constraints:'不写入业务仓库'},goal:{kind:'goal',title:'研究文稿整理',expected:'真实文稿',conditions:['阅读原件并检查版本'],dependsOn:[]}},event);
const e=event({kind:'work',title:'整理实际研究文稿',goalId:replay(journal).goals[0].id,requirements:'阅读实际设计原文',expected:'研究文稿原件',completion:'确认文稿内容可读',dependsOn:[]});
journal=appendLocalCompound(journal,journal.entries.length,e,'start',event);
journal=append(journal,journal.entries.length,event({kind:'transition',id:e.id,action:'submit',note:'隔离验证提交原件，不代表正式接受',reference:'研究文稿.md',version:researchHead}));
journal=append(journal,journal.entries.length,event({kind:'decision',title:'研究稿件的待核对问题',note:'隔离测试记录，不是业务决定'}));
await fs.writeFile(path.join(profile,'workspace','research.management.json'),JSON.stringify({state:'available',journal,token:journal.entries.at(-1).id,observedAt:at}));
const text=await fs.readFile(path.join(researchRoot,'研究文稿.md'),'utf8');
const source={id:'manuscript',kind:'knowledge',title:'实际研究文稿',body:text,status:'已记录',areaId:'',milestoneId:'',links:[],version:researchHead,next:'',updated:at};
const value={schema:'project-ai-sys/project-view/1',project:research.name,repo:'',managementRef:'',asOf:at,goal:'验证研究稿件的阅读与版本管理',summary:'仅供隔离验证，来源为实际仓库文稿。',basis:[],sources:[{id:'manuscript',title:source.title,itemId:source.id}],topics:[],actions:[],changes:[],outputs:[{id:'draft',title:'研究文稿',description:'实际文稿原件',sources:['manuscript']},{id:'reference',title:'设计依据',description:'同一实际原件的第二个登记用途',sources:['manuscript']}]};
await fs.writeFile(path.join(profile,'workspace','research.workspace.json'),JSON.stringify({schema:1,projectId:research.id,description:'隔离研究验证',archived:false,items:[source],projectView:{value,origin:'local'}}));
const ordinaryView={...value,project:ordinary.name,outputs:[{id:'ordinary-output',title:'实际设计文稿成果',description:'原有设计研究文稿',sources:['manuscript']}]};
const ordinaryWork={...source,id:'ordinary-work',kind:'work',title:'查证真实设计文稿',body:'从既有实际设计文稿查证方案',status:'进行中',next:'核对原件',assignee:'本人'};
await fs.writeFile(path.join(profile,'workspace','ordinary.workspace.json'),JSON.stringify({schema:1,projectId:ordinary.id,description:'不采用正式管理的实际文稿项目',archived:false,items:[source,ordinaryWork],projectView:{value:ordinaryView,origin:'local'}}));
const listener=net.createServer();listener.listen(0,'127.0.0.1');await once(listener,'listening');const port=listener.address().port;await new Promise(resolve=>listener.close(resolve));
const desktop=path.join(root,'desktop');
const packagedExe=process.argv[5]?path.resolve(process.argv[5]):undefined;
const electronPath=packagedExe||createRequire(path.join(desktop,'package.json'))('electron');
if(typeof electronPath!=='string'||!(await fs.stat(electronPath)).isFile())throw Error('Electron runtime unavailable: '+electronPath);
// Real detached checkout -> isolated complete local branch, without changing the runner's checkout.
const sample=path.join(await fs.realpath(profile),'desktop-source');
execFileSync('git',['clone','--quiet','--no-hardlinks','--no-checkout',root,sample],{windowsHide:true});
const localGit=(...args)=>execFileSync('git',args,{cwd:sample,windowsHide:true,encoding:'utf8'}).trim();
localGit('switch','-C','main',expected);
localGit('update-ref','refs/remotes/origin/main',expected);
localGit('remote','set-url','origin','https://github.com/'+repo+'.git');
const {inspectLocal}=await import(pathToFileURL(path.join(root,'core/continuity/desktop.mjs')).href);
const localView=inspectLocal(sample);
console.log('DESKTOP_NODE',JSON.stringify({limited:localView.limited,head:localView.oid,registered:localView.accepted?.contractAt}));
if(localView.oid!==expected||localView.repo!==repo||localView.branch!=='main')throw Error('Preflight failed on independent source');
if(localGit('status','--porcelain')!==''||localView.changes.modified!==0)throw Error('Clean checkout count mismatch '+JSON.stringify({changes:localView.changes,mode:localView.lineEndings}));
const pinId='df1563d0-ba12-4311-b939-e0569d4e49a7';
await fs.writeFile(path.join(profile,'desktop-read-v1.json'),JSON.stringify([{id:pinId,choice:{kind:'local',path:sample},repo,branch:'main'}]));
const child=spawn(electronPath,[...(packagedExe?[]:['.']),'--pais-data-dir='+profile,'--remote-debugging-port='+port,'--remote-debugging-address=127.0.0.1'],{cwd:desktop,env:{...process.env,ELECTRON_ENABLE_LOGGING:'1'},windowsHide:false,stdio:['ignore','pipe','pipe']});
let launchError;child.on('error',e=>{launchError=e;});
const log=await fs.open(path.join(out,'electron.log'),'w');
for(const stream of [child.stdout,child.stderr])stream.on('data',b=>{void log.write(b).catch(()=>{});});
const checks=[],exceptions=[];let socket;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(label,run,ms=60000){
 const deadline=Date.now()+ms;let error;
 while(Date.now()<deadline){if(launchError)throw launchError;if(child.exitCode!==null)throw Error('Electron exited '+child.exitCode+' during '+label);try{const v=await run();if(v)return v;}catch(e){error=e;}await delay(350);}
 throw Error(label+' timeout '+(error||''));
}
try{
 const target=await until('desktop debug target',async()=>{
  const r=await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(2000)}),rows=await r.json();
  return rows.find(t=>t.type==='page'&&String(t.url).startsWith('pais://workbench/'));
 });
 const wsUrl=new URL(target.webSocketDebuggerUrl);
 socket=new WebSocket('ws://127.0.0.1:'+port+wsUrl.pathname);
 await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',()=>reject(Error('CDP connection failed')),{once:true});setTimeout(()=>reject(Error('CDP open timeout')),10000).unref();});
 let seq=0;const pending=new Map();
 socket.addEventListener('message',e=>{const m=JSON.parse(String(e.data));if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text||'exception');});
 function call(method,params={}){return new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>{pending.delete(id);reject(Error(method+' timeout'));},20000);pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));});}
 await call('Runtime.enable');await call('Page.enable');
 async function evaluate(expression){const v=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description||v.exceptionDetails.text);return v.result.value;}
 const helper="const visible=e=>!!e&&e.getClientRects().length>0&&!e.disabled;const byText=(selector,label)=>Array.from(document.querySelectorAll(selector)).find(e=>visible(e)&&e.textContent.trim()===label);";
 async function act(label,selector='button'){await until('button '+label,()=>evaluate('(()=>{'+helper+'const e=byText('+JSON.stringify(selector)+','+JSON.stringify(label)+');if(!e)return false;e.click();return true;})()'));}
 async function check(label,expr){await until(label,()=>evaluate(expr));checks.push(label);console.log('PASS '+label);}
 async function capture(name){await delay(300);const r=await call('Page.captureScreenshot',{format:'png',fromSurface:true});await fs.writeFile(path.join(out,name+'.png'),Buffer.from(r.data,'base64'));}
 async function input(selector,value){await until('input '+selector,()=>evaluate('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');if(!e||!e.getClientRects().length)return false;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(value)+');e.dispatchEvent(new Event("input",{bubbles:true}));return true;})()'));}
 await check('read-only startup without editing bridge','location.pathname==="/read.html"&&!!window.intake&&!window.pais&&!!document.querySelector("[data-pin]")');
 const readStart=Date.now();
 await evaluate('document.querySelector("[data-pin]").click();true');
 await until('read result or visible diagnostic',()=>evaluate('!!document.querySelector(".trace,[role=alert]")'));
 if(await evaluate('!!document.querySelector("[role=alert]")'))throw Error('Read rejected: '+await evaluate('document.querySelector("[role=alert]").textContent'));
 await check('actual selected branch and pinned candidate','document.body.innerText.includes('+JSON.stringify(expected.slice(0,12))+')&&!!document.querySelector(".trace")');
 await check('clean checkout has zero visible changes under Windows Git settings','Array.from(document.querySelectorAll(".stats strong"),e=>e.textContent).join(",")==="0,0,0,0"');
 const trace=await evaluate('Array.from(document.querySelectorAll(".trace code"),e=>e.title)');
 console.log('DESKTOP_READ',JSON.stringify({expected,trace,elapsedMs:Date.now()-readStart}));
 if(trace[1]==='034026be02a4e64948a8f4e5880680d2cd7f8e55'&&trace.join(',')!=='32d61f977e55f97f1c5714185461602b19589276,034026be02a4e64948a8f4e5880680d2cd7f8e55,bb4f9f63ffc6732add56ab1ae57c37718d8bc00c,7259422d799e6822fa742750159f856d1118ccba')throw Error('Wrong acceptance lineage');
 if(localGit('rev-parse','HEAD')!==expected||localGit('status','--porcelain'))throw Error('Read changed sample');
 await check('handover available without credentials or workstation path','(()=>{const e=document.querySelector(".handover textarea");return !!e&&e.readOnly&&e.value.includes('+JSON.stringify(expected)+')&&!e.value.includes('+JSON.stringify(sample)+');})()');
 await capture('00-desktop-read');
 await check('D5.4 read-only continuity in the existing handover','!!document.querySelector(".resume54")&&document.querySelector(".handover textarea")?.value.includes("接续依据")');
 await evaluate('document.querySelector(".resume54 summary").click();document.querySelector(".resume54").scrollIntoView();true');
 await capture('00d-resume');
 await evaluate('document.querySelector(".resume54 summary").click();true');
 await check('pinned status text and cache caveat available in packaged UI','document.querySelector(".reader pre")?.textContent.includes("当前研发状态")&&document.querySelector(".handover textarea").value.includes("实时远端未核实")');
 await evaluate('document.querySelector(".reader select").value=[...document.querySelector(".reader select").options].find(o=>o.text==="project/design/DESKTOP_DAILY.md").value;document.querySelector(".reader select").dispatchEvent(new Event("change",{bubbles:true}));true');
 await check('read a second fixed document without opening the editor','document.querySelector(".reader pre")?.textContent.includes("日常接手整改合同")&&document.querySelector(".handover textarea").value.includes("/project/design/DESKTOP_DAILY.md")');
 await evaluate('document.querySelector(".reader").scrollIntoView();true');
 await capture('00b-read-document');
 await evaluate('document.querySelector(".handover summary").click();document.querySelector(".handover").scrollIntoView();true');
 await capture('00c-read-handover');
 // D5.3: use the current work if there is one, otherwise exercise the
 // document-only handover. Neither path grants access to the write channel.
 const chosen=await evaluate('(()=>{const e=document.querySelector(".pick select");if(!e)return "";const o=[...e.options].find(x=>x.value==="desktop-d53-20261229")||[...e.options].find(x=>x.value==="@doc");if(!o)return "";e.value=o.value;e.dispatchEvent(new Event("change",{bubbles:true}));return e.value})()');
 await act('准备交付');
 await check('D5.3 local evidence without implicit write','document.querySelector(".delivery h3")?.innerText.includes("暂缓")');
 const handoverBytes=await evaluate('document.querySelector(".delivery textarea[readonly]").value');
 const entry=JSON.parse(handoverBytes);
 if(entry.writeAuthorized!==false||entry.formalSyncAuthorized!==false||entry.decision!=='hold'||entry.remote!==null)throw Error('unexpected authority');
 if(chosen==='desktop-d53-20261229'&&(entry.work!==chosen||entry.automatic?.matched!==3||entry.checks.length!==5))throw Error('missing design originals');
 await evaluate('document.querySelector(".delivery summary").click();document.querySelector(".delivery").scrollIntoView();true');
 async function pasteReview(value){
  await evaluate('(()=>{const t=document.querySelector(".delivery textarea:not([readonly])");Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(t,'+JSON.stringify(value)+');t.dispatchEvent(new Event("input",{bubbles:true}));return true;})()');
  await act('独立复核');
 }
 await pasteReview(JSON.stringify({...entry,writeAuthorized:true}));
 await check('D5.3 rejected changed material','!!document.querySelector(".delivery [role=alert]")');
 await pasteReview(handoverBytes);
 await check('D5.3 rechecked exact material, still held','document.querySelector(".delivery h3")?.innerText.includes("重读一致")&&!document.querySelector(".delivery [role=alert]")');
 await capture('00c2-independent-review');
 if(chosen)await evaluate('(()=>{const e=document.querySelector(".pick select");e.value="";e.dispatchEvent(new Event("change",{bubbles:true}));return true;})()');

 await evaluate('window.scrollTo(0,0);true');
 await evaluate('document.querySelector(".pin button+button").click();true');
 await check('forget only unpins the local shortcut','!document.querySelector("[data-pin]")&&!!document.querySelector(".trace")');
 if(localGit('rev-parse','HEAD')!==expected)throw Error('Lost original after removing shortcut');
 await act('记住此工程');
 await check('one action to remember the inspected copy','!!document.querySelector("[data-pin]")');
 // The following writes are test-fixture operations on the disposable clone only.
 await act('记录停点');
 await evaluate('(()=>{const t=document.querySelector(".mark textarea");Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(t,"D3-local-only");t.dispatchEvent(new Event("input",{bubbles:true}));return true;})()');
 await act('保存本机停点');
 await check('checkpoint persisted only in application profile','document.querySelector(".local").innerText.includes("已记录停点")&&!document.querySelector(".handover textarea").value.includes("D3-local-only")');
 await act('暂停跟踪');
 await check('local pause without a workflow transition','document.querySelector(".local").innerText.includes("已暂停")');
 await act('关闭预览');
 await evaluate('document.querySelector("[data-pin]").click();true');
 await check('checkpoint restored on explicit reopen','document.querySelector(".mark textarea")?.value==="D3-local-only"&&document.querySelector(".local").innerText.includes("已暂停")');
 await act('继续跟踪');
 await check('explicit return to local tracking','document.querySelector(".local").innerText.includes("已记录停点")');
 const trialFile=path.join(sample,'desktop','d3-trial.txt');
 await fs.writeFile(trialFile,'staged');
 localGit('add','desktop/d3-trial.txt');
 await fs.writeFile(trialFile,'second change');
 await fs.writeFile(path.join(sample,'desktop','d3-new.txt'),'new');
 const indexFile=path.join(sample,'.git','index'),indexBefore=await fs.readFile(indexFile);
 await act('保存预检');
 await check('mixed edits stay local with distinct remaining paths','document.querySelector("[data-preflight=equal]")?.innerText.includes("2 个路径")&&Array.from(document.querySelectorAll(".stats strong"),e=>e.textContent).join(",")==="1,1,1,0"');
 if(!(await fs.readFile(indexFile)).equals(indexBefore)||await fs.readFile(trialFile,'utf8')!=='second change')throw Error('Preflight altered worktree or index');
 localGit('add','desktop/d3-trial.txt','desktop/d3-new.txt');
 localGit('-c','user.name=Isolated','-c','user.email=sample@example.invalid','commit','-qm','Direct commit for local preview');
 await evaluate('(()=>{const t=document.querySelector(".mark textarea");Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(t,"draft after edits");t.dispatchEvent(new Event("input",{bubbles:true}));return true;})()');
 const candidateHead=localGit('rev-parse','HEAD');
 await act('保存预检');
 await check('clean commit ahead has no send or permission','document.querySelector("[data-preflight=ahead]")?.innerText.includes("领先 1 个提交")&&document.querySelector(".handover textarea").value.includes('+JSON.stringify(candidateHead)+')&&document.querySelector(".outcome").innerText.includes("未推送")');
 await check('local draft survives a new HEAD without entering handover','document.querySelector(".mark textarea").value==="draft after edits"&&!document.querySelector(".handover textarea").value.includes("draft after edits")');
 if(localGit('rev-parse','HEAD')!==candidateHead||localGit('rev-parse','origin/main')!==expected||localGit('status','--porcelain'))throw Error('Local preview changed clone');
 await evaluate('document.querySelector(".local").scrollIntoView({block:"center"});true');
 await capture('00d-local-preflight');
 await act('解除跟踪');await act('确认删除本机停点');
 await check('remove only checkpoint','document.querySelector(".local").innerText.includes("未启用")&&!!document.querySelector("[data-pin]")');
 await act('查看 GitHub 分支');
 await check('manual remote request initially empty without network dispatch','document.querySelectorAll("form input").length===3&&[...document.querySelectorAll("form input")].every(e=>!e.value)&&!document.querySelector(".trace")');
 await act('受管同步');
 await check('D4 isolated managed bridge','location.pathname==="/sync.html"&&!!window.managed&&!window.intake&&!window.pais');
 await act('运行隔离演练');
 await until('D4 experiment outcome',()=>evaluate('!!document.querySelector("[data-lab=ok],section[role=status] code,[role=alert]")'));
 const managedFailure=await evaluate('document.querySelector("section[role=status] code")?.innerText||""');
 if(managedFailure)throw Error('D4 experiment failure '+managedFailure);
 await check('D4 real Git rehearsal','document.querySelector("[data-lab=ok]")?.innerText.includes("演练通过")');
 await capture('00e-managed');
 await act('返回只读接手');
 await check('D4 return to read-only','location.pathname==="/read.html"&&!!window.intake&&!window.managed');
 await act('进入原工作台（可编辑） →');
 await check('legacy workspace has its own bridge','location.pathname==="/index.html"&&!!window.pais&&!window.intake');
 await until('select real candidate project',()=>evaluate('(()=>{const e=Array.from(document.querySelectorAll(".project-row")).find(e=>e.querySelector("strong")?.textContent==="Project-AI-Sys 实际版本验证");if(!e)return false;e.click();return true;})()'));
 await check('real isolated workspace opens','!!document.querySelector(".workspace-shell[data-active=true]")&&document.body.innerText.includes("Project-AI-Sys 实际版本验证")');
 await check('desktop starts maximized in available screen','outerWidth>=screen.availWidth-18&&outerHeight>=screen.availHeight-18');
 await check('actual self project overview exposes fixed candidate comparison','(()=>{const a=[...document.querySelectorAll(".workspace-shell[data-active=true] .picture-outputs article")].find(x=>x.textContent.includes("Desktop V0.15 实际软件候选"));return !!a&&[...a.querySelectorAll("button")].some(x=>x.textContent.includes("比较固定版本"));})()');
 await act('项目管理');
 await act('主要产出');
 await until('select actual self candidate output',()=>evaluate('(()=>{const e=[...document.querySelectorAll(".workspace-shell[data-active=true] .output-index-row")].find(x=>x.textContent.includes("Desktop V0.15 实际软件候选"));if(!e)return false;e.click();return true;})()'));
 await check('actual self output detail preserves its fixed comparison action','[...document.querySelectorAll(".workspace-shell[data-active=true] .output-detail button")].some(e=>e.textContent.includes("比较固定版本"))');
 await capture('01-self-fixed-output-compare');
 await act('Git');
 await check('actual Git history and selected revision','!!document.querySelector(".repo-history-layout .repo-selected-commit strong")&&!!document.querySelector(".repo-history-layout .repo-diff-files button.chosen")');
 const reviewHead=git('log','-2','--format=%H','--','desktop/src/renderer/RepositoryWorkspace.tsx').split(/\r?\n/).at(-1);
 if(!/^[a-f0-9]{40}$/.test(reviewHead||''))throw Error('Actual source change not found');
 await input('input.repo-history-search',reviewHead);
 await until('locate actual source change by exact SHA',()=>evaluate('(()=>{const e=document.querySelector("input.repo-history-search");if(!e||e.value!=='+JSON.stringify(reviewHead)+')return false;e.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true,cancelable:true}));return true;})()'));
 await check('locating an old commit does not switch actual working HEAD','document.querySelector(".repo-status span[title]")?.title==='+JSON.stringify(git('rev-parse','HEAD')));
 await check('selected actual source change','document.querySelector(".repo-selected-commit small")?.title==='+JSON.stringify(reviewHead));
 await until('choose modified repository UI source',()=>evaluate('(()=>{const e=Array.from(document.querySelectorAll(".repo-diff-files button")).find(e=>e.title==="desktop/src/renderer/RepositoryWorkspace.tsx");if(!e)return false;e.click();return true;})()'));
 await check('unified patch rows are rendered vertically with real line numbers','(()=>{const r=[...document.querySelectorAll(".repo-patch .git-patch-row")];return r.length>5&&r[1].getBoundingClientRect().top>r[0].getBoundingClientRect().top&&r.some(e=>e.classList.contains("repo-hunk"))&&r.some(e=>e.querySelector(".git-patch-gutter")?.textContent.trim());})()');
 const before=await evaluate('JSON.stringify([document.querySelector(".repo-selected-commit small")?.title,document.querySelector(".repo-diff-files button.chosen")?.title])');
 if(!before.includes(reviewHead))throw Error('Selected history revision is not the candidate');
 await check('Git toolbar fits available width','(()=>{const e=document.querySelector(".repo-main-toolbar");return !!e&&e.scrollWidth<=e.clientWidth+2;})()');
 await check('changed file names show their basename','!!document.querySelector(".repo-diff-files button.chosen .repo-file-name strong")?.textContent&&!document.querySelector(".repo-diff-files button.chosen .repo-file-name strong").textContent.includes("/")');
 await capture('01-git-review');
 await act('本版本原件','.repo-patch button');
 await check('actual committed source reader opens','!!Array.from(document.querySelectorAll(".asset-reader,.monaco-editor")).find(e=>e.getClientRects().length>0)');
 await check('exact revision reader has visible contents','!!Array.from(document.querySelectorAll(".monaco-editor,.reader-content,.asset-reader .reader")).find(e=>e.getClientRects().length>0)&&!Array.from(document.querySelectorAll(".asset-read-notice")).some(e=>e.getClientRects().length>0&&e.innerText.includes("无法读取原件"))');
 await check('fixed source directory appears in explorer','!!document.querySelector(".resource-breadcrumb")&&document.querySelector(".resource-breadcrumb").innerText.includes("desktop/src/renderer")&&Array.from(document.querySelectorAll(".explorer-tree button")).some(e=>e.getClientRects().length&&e.textContent.includes("RepositoryWorkspace.tsx"))');
 await check('TypeScript outline loads actual symbols','!!document.querySelector(".code-outline-list button strong")&&!document.querySelector(".code-outline>small").textContent.includes("失败")');
 await capture('02-fixed-source');
 await check('current fixed source has verified Git bytes before handoff','!![...document.querySelectorAll(".workspace-shell[data-active=true] .asset-revision")].find(e=>e.textContent.includes("固定Git字节已核验"))');
 // The current reader must have actually loaded and verified this fixed Git original in this session.
 await evaluate('window.dispatchEvent(new KeyboardEvent("keydown",{key:"k",ctrlKey:true,bubbles:true}));true');
 await input('.workspace-shell[data-active=true] .knowledge-search input[placeholder="搜索名称、认识、摘录、工作要求"]','NONEXISTENT_EVIDENCE_2026_6431');
 await act('组织 AI 研究上下文','.workspace-shell[data-active=true] .knowledge-search button');
 console.log('PAIS_RESEARCH_HANDOFF_DOM',JSON.stringify(await evaluate('(()=>{const w=document.querySelector(".workspace-shell[data-active=true] .knowledge-context"),t=w?.querySelector("textarea[aria-label=待复制上下文]")?.value||"";return {found:!!w,reading:!!t.includes("当前确已阅读的固定原件调查入口"),selected:w?.querySelectorAll(".context-selection>*").length||0,excerpt:t.includes("摘录原件固定链接"),prefix:t.slice(0,550)};})()')));
 await check('actual fixed Git reader passes repository and revision into no-hit AI inquiry, not a citation','(()=>{const w=document.querySelector(".workspace-shell[data-active=true] .knowledge-context"),t=w?.querySelector("textarea[aria-label=待复制上下文]")?.value||"";return t.includes("当前确已阅读的固定原件调查入口")&&t.includes('+JSON.stringify('https://github.com/'+repo.toLowerCase()+'/blob/'+reviewHead+'/desktop/src/renderer/RepositoryWorkspace.tsx')+')&&t.includes("不是本次命中、摘录")&&!t.includes("摘录原件固定链接")&&!w?.querySelector(".context-selection>*");})()');
 await act('×','.workspace-shell[data-active=true] .knowledge-search .v6-heading button');
 await check('closing evidence inquiry retains current fixed code source and reading selection','!!document.querySelector(".workspace-shell[data-active=true] .asset-reader .monaco-editor")&&!document.querySelector(".workspace-shell[data-active=true] .knowledge-search")');
 const firstVersion=await evaluate('document.querySelector(".workspace-shell[data-active=true] select[aria-label=仓库及版本]")?.value');
 if(!firstVersion?.endsWith(reviewHead))throw Error('Current source tree identity mismatch');
 await until('navigation back',()=>evaluate('(()=>{const e=document.querySelector(".v6-top button[title=返回]");if(!e||e.disabled)return false;e.click();return true;})()'));
 await check('return preserves commit and selected file','!!document.querySelector(".repo-history-layout")?.getClientRects().length&&JSON.stringify([document.querySelector(".repo-selected-commit small")?.title,document.querySelector(".repo-diff-files button.chosen")?.title])==='+JSON.stringify(before));
 await act('父 / 基准原件','.repo-patch button');
 const parent=git('rev-parse',reviewHead+'^');
 await check('parent source uses exact parent tree','document.querySelector(".workspace-shell[data-active=true] select[aria-label=\\"仓库及版本\\"]")?.value.endsWith('+JSON.stringify(parent)+')');
 await check('parent source file is selected in tree','!!document.querySelector(".workspace-shell[data-active=true] .explorer-tree button.selected-file")');
 await until('switch to other fixed reading tab',()=>evaluate('(()=>{const e=document.querySelector(".workspace-shell[data-active=true] .v6-tabs>div:not(.active)>button:first-child");if(!e||!e.getClientRects().length)return false;e.click();return true;})()'));
 await check('switching fixed tabs restores exact source tree','document.querySelector(".workspace-shell[data-active=true] select[aria-label=\\"仓库及版本\\"]")?.value.endsWith('+JSON.stringify(reviewHead)+')');
 await act('项目管理','.sidebar-modes button');
 await act('主要产出','.v6-sidebar button');
 await act('产出维护','.output-maintenance summary');
 await act('＋ 登记产出','.output-maintenance button');
 await check('ordinary Git project can start output registration','!!document.querySelector(".output-edit-modal")');
 await input('.output-edit-modal label input[required]','候选软件');
 await act('＋ 从仓库选择原件');
 await until('choose local Git version',()=>evaluate('(()=>{const e=Array.from(document.querySelectorAll(".output-pick-panel select")).find(s=>Array.from(s.options).some(o=>o.value==="candidate"));if(!e)return false;Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(e,"candidate");e.dispatchEvent(new Event("change",{bubbles:true}));return true;})()'));
 await check('actual local Git directory at exact SHA','document.querySelector(".output-pick-panel")?.innerText.includes("'+expected.slice(0,12)+'")');
 await input('.output-pick-panel input[placeholder="搜索文件或目录"]','desktop/src/shared/output-edit.ts');
 await act('desktop/src/shared/output-edit.ts','.output-source-picker button');
 await check('selected real output source is pinned and submit is available without publishing','Array.from(document.querySelectorAll(".output-new-source input")).some(e=>e.value.includes("'+expected+'/desktop/src/shared/output-edit.ts"))&&Array.from(document.querySelectorAll(".output-edit-modal button")).some(e=>!e.disabled&&e.textContent.trim()==="提交到 GitHub")');
 await check('output footer remains fully visible','(()=>{const r=document.querySelector(".output-edit-footer").getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;})()');
 await capture('03-output-registration');
 // Respond only to the explicit discard confirmation in this disposable profile.
 const discard=event=>{const m=JSON.parse(String(event.data));if(m.method==='Page.javascriptDialogOpening'&&m.params.type==='confirm'&&m.params.message==='放弃尚未保存的产出编辑？')void call('Page.handleJavaScriptDialog',{accept:true});};
 socket.addEventListener('message',discard);
 await act('取消','.output-edit-modal button');
 socket.removeEventListener('message',discard);
 await check('cancel returns without output mutation','!document.querySelector(".output-edit-modal")');
 await act('Git','.sidebar-modes button');
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await check('large viewport Git layout has no toolbar overflow','(()=>{const e=document.querySelector(".repo-main-toolbar");return innerWidth===1440&&!!e&&e.scrollWidth<=e.clientWidth+2;})()');
 await capture('04-git-wide');
 await call('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 await check('medium viewport Git layout has no toolbar overflow','(()=>{const e=document.querySelector(".repo-main-toolbar");return innerWidth===1280&&!!e&&e.scrollWidth<=e.clientWidth+2;})()');
 await capture('05-git-medium');
 await call('Emulation.clearDeviceMetricsOverride');
 const active='.workspace-shell[data-active=true] ';
 async function selectProject(id){await until('switch '+id,()=>evaluate('(()=>{const e=document.querySelector("select[aria-label=\\"切换项目\\"]");if(!e)return false;Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(e,'+JSON.stringify(id)+');e.dispatchEvent(new Event("change",{bubbles:true}));return true;})()'));}
 await selectProject('research');
 await check('separate research project opens','document.querySelector(".workspace-shell[data-active=true] .v6-side-head")?.textContent.includes("独立研究项目验证")');
 await act('Git','.workspace-shell[data-active=true] .sidebar-modes button');
 await check('research repository shows its own real commit','document.querySelector(".workspace-shell[data-active=true] .repo-selected-commit small")?.title==='+JSON.stringify(researchHead));
 await act('文件','.workspace-shell[data-active=true] .sidebar-modes button');
 await until('open actual research markdown',()=>evaluate('(()=>{const e=document.querySelector(".workspace-shell[data-active=true] button.tree-row[title=\\"研究文稿.md\\"]");if(!e||e.disabled)return false;e.click();return true;})()'));
 await check('research file opens without engineering-specific requirements','!!Array.from(document.querySelectorAll(".workspace-shell[data-active=true] .asset-reader,.workspace-shell[data-active=true] .monaco-editor,.workspace-shell[data-active=true] .reader")).find(e=>e.getClientRects().length>0)');
 await capture('06-research-project');
 // Genuine UI path: committed HTML -> verified local original -> indexed raw quote
 // -> clickable result -> the exact original source line in Monaco.
 await until('open committed unanchored HTML original',()=>evaluate('(()=>{const e=[...document.querySelectorAll(".workspace-shell[data-active=true] button.tree-row")].find(x=>x.title==="无锚点阅读.html");if(!e||e.disabled)return false;e.click();return true;})()'));
 await check('unanchored HTML is actually rendered as a verified source','(()=>{const a=[...document.querySelectorAll(".workspace-shell[data-active=true] .asset-version")].find(e=>e.getClientRects().length);const body=[...document.querySelectorAll(".workspace-shell[data-active=true] .reader-scroll article")].find(e=>e.getClientRects().length);return !!a&&a.textContent.includes("HTML")&&body?.textContent.includes("UNANCHORED_HTML_2026");})()');
 await evaluate('window.dispatchEvent(new KeyboardEvent("keydown",{key:"k",ctrlKey:true,bubbles:true}));true');
 await input('.workspace-shell[data-active=true] .knowledge-search input[placeholder="搜索名称、认识、摘录、工作要求"]','UNANCHORED_HTML_2026');
 await until('observed HTML original has real source line instead of a fabricated anchor',()=>evaluate('Array.from(document.querySelectorAll(".workspace-shell[data-active=true] .knowledge-hit")).some(e=>e.querySelector("strong")?.textContent==="无锚点阅读.html"&&e.querySelector("small")?.textContent.includes("HTML 原文")&&e.textContent.includes("无锚点阅读.html : 3"))'));
 await until('follow actual HTML original citation',()=>evaluate('(()=>{const e=[...document.querySelectorAll(".workspace-shell[data-active=true] .knowledge-hit")].find(x=>x.querySelector("strong")?.textContent==="无锚点阅读.html"&&x.textContent.includes("无锚点阅读.html : 3"));if(!e)return false;e.querySelector("button").click();return true;})()'));
 await check('unanchored HTML citation opens read-only raw original at exact line 3','(()=>{const reader=[...document.querySelectorAll(".workspace-shell[data-active=true] .reader")].find(e=>e.getClientRects().length);if(!reader)return false;const selected=[...reader.querySelectorAll(".reader-modes button")].find(e=>e.classList.contains("chosen"));const status=reader.querySelector(".reader-raw .code-status span")?.textContent||"";return selected?.textContent.trim()==="原文"&&status.includes("Ln 3, Col 1")&&!!reader.querySelector(".reader-raw .monaco-editor");})()');

 await capture('06b-unanchored-html-citation-line');
 await until('open actual long original with bounded index',()=>evaluate('(()=>{const e=[...document.querySelectorAll(".workspace-shell[data-active=true] button.tree-row")].find(x=>x.title==="不完整原文.html");if(!e)return false;e.click();return true;})()'));
 await check('long original is actually rendered as verified HTML','!![...document.querySelectorAll(".workspace-shell[data-active=true] .reader-scroll article")].find(e=>e.getClientRects().length&&e.textContent.includes("VISIBLE_RESEARCH_2026"))');
 await evaluate('window.dispatchEvent(new KeyboardEvent("keydown",{key:"k",ctrlKey:true,bubbles:true}));true');
 await input(active+'.knowledge-search input[placeholder="搜索名称、认识、摘录、工作要求"]','UNSEEN_AFTER_INDEX_2026');
 await check('truncated original cannot claim an exhaustive negative result','(()=>{const w=document.querySelector(".workspace-shell[data-active=true] .knowledge-search");return !!w&&!w.querySelector(".knowledge-hit")&&w.querySelector("[role=status]")?.textContent.includes("不能证明原件不存在")&&w.textContent.includes("有截断或淘汰");})()');
 await act('组织 AI 研究上下文',active+'.knowledge-search button');
 await check('no-hit research can ask for missing originals without invented citation','(()=>{const w=document.querySelector(".workspace-shell[data-active=true] .knowledge-context");const t=w?.querySelector("textarea[aria-label=待复制上下文]")?.value||"";return w?.textContent.includes("尚未选取原件")&&t.includes("未选择任何命中原件")&&t.includes("检索空结果不是原件不存在的证明")&&t.includes("检索覆盖缺口")&&t.includes("未执行工程正文扫描")&&!t.includes("摘录原件固定链接")&&![...w.querySelectorAll(".context-selection>*")].length;})()');
 await act('返回结果',active+'.knowledge-search button');
 await input(active+'.knowledge-search input[placeholder="搜索名称、认识、摘录、工作要求"]','VISIBLE_RESEARCH_2026');
 await until('select original excerpt with incomplete observed index',()=>evaluate('(()=>{const w=document.querySelector(".workspace-shell[data-active=true] .knowledge-search");const e=[...w.querySelectorAll(".knowledge-hit")].find(x=>x.querySelector("strong")?.textContent==="不完整原文.html"&&x.textContent.includes("VISIBLE_RESEARCH_2026"));if(!e)return false;e.querySelector("input").click();return true;})()'));
 await act('组织 AI 研究上下文',active+'.knowledge-search button');
 await check('AI research handoff includes actual missing coverage','(()=>{const w=document.querySelector(".workspace-shell[data-active=true] .knowledge-context");const t=w?.querySelector("textarea[aria-label=待复制上下文]")?.value||"";return t.includes("不完整原文.html")&&t.includes("检索覆盖缺口")&&t.includes("零命中不能证明原始资料不存在")&&t.includes("工程正文扫描");})()');
 await capture('06c-partial-original-coverage-context');
 await act('×',active+'.knowledge-search .v6-heading button');
 await selectProject('runtime');
 await check('returning to candidate keeps its Git review','document.querySelector(".workspace-shell[data-active=true] .repo-selected-commit small")?.title==='+JSON.stringify(reviewHead));
 if(researchGit('status','--porcelain'))throw Error('Research fixture worktree changed');checks.push('research Git worktree unchanged');console.log('PASS research Git worktree unchanged');


 await selectProject('research');
 await fs.appendFile(path.join(researchRoot,'研究文稿.md'),'\n\n## 独立验证新增段落\n\n版本对比验证。\n');
 await fs.writeFile(path.join(researchRoot,'证据 [1].md'),'# 实际证据\n');
 const nested=path.join(researchRoot,'.git-sync-temp');await fs.mkdir(nested);
 const ng=(...args)=>execFileSync('git',args,{cwd:nested,encoding:'utf8',windowsHide:true}).trim();
 ng('init','-b','main');ng('config','user.name','Isolated verification');ng('config','user.email','verify@example.invalid');
 await fs.writeFile(path.join(nested,'note.md'),'nested');ng('add','--','note.md');ng('commit','-m','Independent nested repo');
 await act('Git','.workspace-shell[data-active=true] .sidebar-modes button');
 await act('刷新','.workspace-shell[data-active=true] .repo-main-toolbar button');
 await act('工作区与暂存','.workspace-shell[data-active=true] .repo-workspace button');
 await check('working layout uses one list and one review surface','(()=>{const e=document.querySelector(".workspace-shell[data-active=true] .repo-working-layout");return !!e&&!e.querySelector(".repo-refs")&&!e.querySelector(".repo-diff-files")&&e.querySelectorAll(".repo-change-row").length===3;})()');
 await check('new file automatically previews without leaving Git','document.querySelector(".workspace-shell[data-active=true] .repo-working-layout .git-patch-lines")?.textContent.includes("实际证据")||document.querySelector(".workspace-shell[data-active=true] .repo-working-layout .git-patch-lines")?.textContent.includes("独立验证新增段落")');
 async function chooseChange(name){await until('select '+name,()=>evaluate('(()=>{const e=[...document.querySelectorAll(".workspace-shell[data-active=true] .repo-change-row>button")].find(e=>e.title==='+JSON.stringify(name)+');if(!e)return false;e.click();return true;})()'));}
 await chooseChange('.git-sync-temp/');
 await check('nested directory explains itself instead of invalid path error','document.querySelector(".workspace-shell[data-active=true] .repo-empty-detail")?.textContent.includes("不会随普通文件批量暂存")&&!document.querySelector(".workspace-shell[data-active=true] .repo-error")');
 await check('nested directory has no stage action','(()=>{const e=[...document.querySelectorAll(".workspace-shell[data-active=true] .repo-change-row")].find(e=>e.querySelector("button")?.title===".git-sync-temp/");return !!e&&!e.querySelector(".repo-change-actions");})()');
 await chooseChange('证据 [1].md');
 await check('untracked text shown inline with full review width','(()=>{const e=document.querySelector(".workspace-shell[data-active=true] .repo-working-layout"),p=e?.querySelector(".repo-patch");return !!p&&p.textContent.includes("实际证据")&&p.clientWidth>e.clientWidth*.55;})()');
 await capture('07-working-tree');
 await act('版本比较','.workspace-shell[data-active=true] .repo-workspace button');
 await check('comparison settings do not occupy a permanent sidebar','(()=>{const e=document.querySelector(".workspace-shell[data-active=true] .repo-compare-layout");return !!e&&!e.querySelector(".repo-refs")&&e.querySelector(".repo-detail").clientWidth>=e.clientWidth-2;})()');
 await capture('08-version-compare');
 if(researchGit('diff','--cached','--name-only'))throw Error('Unexpected index modification');

 await selectProject('runtime');
 await act('项目管理','.workspace-shell[data-active=true] .sidebar-modes button');
 await until('collapse project navigation',()=>evaluate('(()=>{const e=document.querySelector(".workspace-shell[data-active=true] button[title=收起导航]");if(!e)return false;e.click();return true;})()'));
 await check('collapsed navigation keeps workspaces reachable','!!document.querySelector(".workspace-shell[data-active=true] select[aria-label=切换工作区]")&&!document.querySelector(".workspace-shell[data-active=true] .v6-sidebar")');
 await act('☰','.workspace-shell[data-active=true] .v6-top button');
 await check('navigation can be restored','!!document.querySelector(".workspace-shell[data-active=true] .v6-sidebar")');
 await capture('09-global-navigation');

 
 async function navigation(label){if(['目标与计划','工作','研发组织','成果与决定'].includes(label))await evaluate('(()=>{const d=[...document.querySelectorAll(".workspace-shell[data-active=true] .v6-sidebar details")].find(x=>x.querySelector("summary")?.textContent==="研发推进与管理");if(d)d.open=true;return true;})()');await act(label,active+'.v6-sidebar button');}
 async function adjust(label,key='ArrowRight'){await until('resize '+label,()=>evaluate('(()=>{const e=[...document.querySelectorAll(".workspace-shell[data-active=true] [role=separator]")].find(x=>x.getAttribute("aria-label")==='+JSON.stringify(label)+');if(!e)return false;e.dispatchEvent(new KeyboardEvent("keydown",{key:'+JSON.stringify(key)+',bubbles:true}));return true;})()'));}
 async function paneWidth(label){return evaluate('Number([...document.querySelectorAll(".workspace-shell[data-active=true] [role=separator]")].find(x=>x.getAttribute("aria-label")==='+JSON.stringify(label)+')?.getAttribute("aria-valuenow"))');}
 await navigation('项目总览');
 await check('actual checked-out main knowledge appears in human overview','document.querySelector(".workspace-shell[data-active=true] .picture-summary")?.textContent.includes('+JSON.stringify(ownView.summary.slice(0,30))+')&&document.querySelectorAll(".workspace-shell[data-active=true] .picture-output-grid article").length==='+ownView.outputs.length+'&&document.querySelectorAll(".workspace-shell[data-active=true] .picture-table tbody tr").length>='+ownView.topics.length);
 await check('actual assigned or active work is visible without creating planning events','!!document.querySelector(".workspace-shell[data-active=true] .picture-focus")&&document.querySelector(".workspace-shell[data-active=true] .picture-focus")?.textContent.includes("已分配与进行中的工作")');
 await capture('20-actual-self-overview');
 // A direct single click from the actual overview must open the exact registered output.
 await until('open self output in one click',()=>evaluate('(()=>{const e=document.querySelector(".workspace-shell[data-active=true] .picture-output-grid article .picture-link");if(!e||!e.getClientRects().length)return false;e.click();return true;})()'));
 await check('one click reaches exact professional output','document.querySelector(".workspace-shell[data-active=true] .output-detail h2")?.textContent==='+JSON.stringify(ownView.outputs[0].title));
 await navigation('项目总览');
 await navigation('目标与计划');
 await check('actual project management goals and conditions render','document.querySelector(".workspace-shell[data-active=true] .plan-target-list")?.children.length>=2&&!!document.querySelector(".workspace-shell[data-active=true] .plan-target-detail .m2-condition")');
 const goalWidth=await paneWidth('调整目标列表宽度');
 await adjust('调整目标列表宽度','ArrowLeft');
 await check('goal pane can be resized independently','Number([...document.querySelectorAll(".workspace-shell[data-active=true] [role=separator]")].find(x=>x.getAttribute("aria-label")==="调整目标列表宽度")?.getAttribute("aria-valuenow"))<'+goalWidth);
 const remembered=await paneWidth('调整目标列表宽度');
 await check('goal list has no horizontal overflow','(()=>{const e=document.querySelector(".workspace-shell[data-active=true] .plan-target-list");return !!e&&e.scrollWidth<=e.clientWidth+2;})()');
 await capture('10-goals');
 await navigation('工作');
 await check('actual work list has selected work detail','document.querySelector(".workspace-shell[data-active=true] .work-queue-list")?.querySelectorAll(".v6-line").length>0&&!!document.querySelector(".workspace-shell[data-active=true] .work-queue-detail .work-detail")');
 await check('work list has no horizontal overflow','(()=>{const e=document.querySelector(".workspace-shell[data-active=true] .work-queue-list");return !!e&&e.scrollWidth<=e.clientWidth+2;})()');
 await check('management controls are not duplicated in the page header','!document.querySelector(".workspace-shell[data-active=true] .m2-page>.v6-heading .v6-links button")&&!!document.querySelector(".workspace-shell[data-active=true] .v6-side-foot button")');
 // Exercise the real project's current assignment without registering or contacting any AI.
 const workForHandoff=replay(shared).works.find(w=>w.id==='v1-w09');
 if(!workForHandoff)throw Error('Missing actual engineering work');
 await until('open own engineering work',()=>evaluate('(()=>{const e=Array.from(document.querySelectorAll(".workspace-shell[data-active=true] .work-queue-list .v6-line")).find(b=>b.textContent.includes('+JSON.stringify(workForHandoff.title)+'));if(!e)return false;e.click();return true;})()'));
 const detailSelector='.workspace-shell[data-active=true] .work-queue-detail .work-detail';
 await check('W09 displays the actual assignment and decision links', '(()=>{const d=document.querySelector('+JSON.stringify(detailSelector)+');return d?.querySelector("h2")?.textContent==='+JSON.stringify(workForHandoff.title)+'&&d.textContent.includes('+JSON.stringify(workForHandoff.boundary)+')&&d.textContent.includes("核对项目决定和定义原文")&&d.querySelectorAll(".chat-work-actions button").length===1})()');
 await act('复制给任意 AI',detailSelector+' .chat-work-actions button');
 await check('W09 copies without binding and stays on the selected work','document.querySelector(".notice")?.textContent.includes("已复制工作接续信息")&&document.querySelector('+JSON.stringify(detailSelector+' h2')+')?.textContent==='+JSON.stringify(workForHandoff.title));
 // Validate the isolated Windows runner's newly written clipboard, never log its text.
 if(process.platform==='win32'&&process.env.GITHUB_ACTIONS==='true'){
  const focusedTopic=ownView.topics.find(t=>t.id===ownStructure.nodes.find(n=>n.workIds?.includes(workForHandoff.id))?.id);
  const evidence=ownView.sources.find(s=>s.id===focusedTopic?.evidence[0])?.url;
  if(!focusedTopic||!evidence)throw Error('Actual focused shared evidence is missing');
  const code='$t=Get-Clipboard -Raw; if(!$t -or !$t.Contains($env:PAIS_WORK_ID) -or !$t.Contains($env:PAIS_SCOPE) -or !$t.Contains($env:PAIS_REF) -or !$t.Contains($env:PAIS_EVIDENCE) -or !$t.Contains($env:PAIS_TOPIC) -or $t.Contains("session ID")){exit 1}';
  execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-STA','-Command',code],{windowsHide:true,timeout:15000,env:{...process.env,PAIS_WORK_ID:workForHandoff.id,PAIS_SCOPE:workForHandoff.boundary,PAIS_REF:expected,PAIS_EVIDENCE:evidence,PAIS_TOPIC:'共享领域：'+focusedTopic.title},stdio:'ignore'});
  checks.push('W09 clipboard carries actual scope, checked-out revision and shared evidence');
  console.log('PASS W09 clipboard carries actual scope, checked-out revision and shared evidence');
 }
 await capture('11-work');
 // Real Windows pixels at 125%/150% correspond to smaller CSS viewports.
 // Exercise source and packaged EXE at both scale factors; do not treat CI emulation as the operator's monitor.
 for(const factor of [{width:1024,height:576,deviceScaleFactor:1.25,label:'125'},{width:853,height:480,deviceScaleFactor:1.5,label:'150'}]){
  await call('Emulation.setDeviceMetricsOverride',{width:factor.width,height:factor.height,deviceScaleFactor:factor.deviceScaleFactor,mobile:false});
  await check('work remains selectable at '+factor.label+' percent scaling','(()=>{const w=document.querySelector(".workspace-shell[data-active=true] .work-queue-layout"),l=w?.querySelector(".work-queue-list"),d=w?.querySelector(".work-queue-detail");return innerWidth==='+factor.width+'&&!!l&&!!d&&l.clientWidth>=140&&d.clientWidth>=180&&l.querySelectorAll(".v6-line").length>0&&!!d.querySelector(".work-detail")})()');
  await check('work list does not require horizontal scrolling at '+factor.label+' percent scaling','(()=>{const e=document.querySelector(".workspace-shell[data-active=true] .work-queue-list");return !!e&&e.scrollWidth<=e.clientWidth+2})()');
  await capture('11-work-scale-'+factor.label);
 }
 await call('Emulation.clearDeviceMetricsOverride');
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await check('wide work queue keeps a bounded list and large detail','(()=>{const p=document.querySelector(".workspace-shell[data-active=true] .work-queue-layout"),l=p?.querySelector(".work-queue-list"),d=p?.querySelector(".work-queue-detail");return !!l&&!!d&&l.clientWidth<=480&&d.clientWidth>p.clientWidth*.5;})()');
 await capture('11-work-wide');
 await call('Emulation.clearDeviceMetricsOverride');
 await navigation('目标与计划');
 await check('goal pane remembers width after leaving scene','Number([...document.querySelectorAll(".workspace-shell[data-active=true] [role=separator]")].find(x=>x.getAttribute("aria-label")==="调整目标列表宽度")?.getAttribute("aria-valuenow"))==='+remembered);
 await navigation('研发组织');
 await check('actual observed role displayed with isolated detail','!!document.querySelector(".workspace-shell[data-active=true] .organization-index .chosen")&&!!document.querySelector(".workspace-shell[data-active=true] .organization-detail .chat-role")');
 await capture('12-organization');
 await selectProject('research');
 await act('项目管理',active+'.sidebar-modes button');
 await navigation('成果与决定');
 await check('submitted research version appears with details','document.querySelector(".workspace-shell[data-active=true] .result-detail")?.textContent.includes("整理实际研究文稿")');
 await act('记录此版本验证',active+'.result-detail button');
 await check('validation draft preserves declared version but leaves actual tested version empty','(()=>{const e=document.querySelector(".workspace-shell[data-active=true] .record-editor");return !!e&&e.querySelector(".record-body-input")?.value.includes("申报候选版本：'+researchHead+'")&&e.querySelector("input[placeholder=\\"与验证或交付的实际版本一致\\"]")?.value===""&&[...e.querySelectorAll("select")].some(s=>s.value==="未执行");})()');
 await until('select actual local project for observation',()=>evaluate('(()=>{const e=document.querySelector(".workspace-shell[data-active=true] .validation-observation select");if(!e)return false;Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(e,"documents");e.dispatchEvent(new Event("change",{bubbles:true}));return true;})()'));
 await act('追加本地版本观测',active+'.validation-observation button');
 await check('dirty observed checkout is reported separately from actual tested version','(()=>{const e=document.querySelector(".workspace-shell[data-active=true] .record-editor");const body=e?.querySelector(".record-body-input")?.value||"";return body.includes("本地观测 HEAD：'+researchHead+'")&&body.includes("存在未提交修改")&&e.querySelector("input[placeholder=\\"与验证或交付的实际版本一致\\"]")?.value==="";})()');
 await capture('18-validation-observation');
 await act('保存',active+'.record-editor .editor-footer button');
 await check('validation editor closes after save','!document.querySelector(".workspace-shell[data-active=true] .record-editor")');
 await until('actual validation and original work relationship persisted',async()=>{const data=JSON.parse(await fs.readFile(path.join(profile,'workspace','research.workspace.json'),'utf8'));const record=data.items.find(i=>i.kind==='validation'&&i.body.includes('本地观测 HEAD：'+researchHead));return !!record&&record.status==='未执行'&&record.version===''&&data.workLinks?.some(l=>l.workId===e.id&&l.route==='item:'+record.id);});
 checks.push('actual unexecuted validation and work link persisted');console.log('PASS actual unexecuted validation and work link persisted');
 await until('select decisions',()=>evaluate('(()=>{const e=[...document.querySelectorAll(".workspace-shell[data-active=true] .results-toolbar button")].find(x=>x.textContent.startsWith("问题与决定"));if(!e)return false;e.click();return true;})()'));
 await check('actual pending decision has focused detail','document.querySelector(".workspace-shell[data-active=true] .result-detail")?.textContent.includes("研究稿件的待核对问题")');
 await capture('13-result-decision');
 await navigation('主要产出');
 await check('registered research outputs have adjustable list and detail','document.querySelector(".workspace-shell[data-active=true] .output-index")?.querySelectorAll(".output-index-row").length===2&&!!document.querySelector(".workspace-shell[data-active=true] .output-detail .output-asset")');
 await until('select second actual output',()=>evaluate('(()=>{const e=[...document.querySelectorAll(".workspace-shell[data-active=true] .output-index-row")].find(x=>x.textContent.includes("设计依据"));if(!e)return false;e.click();return true;})()'));
 await check('selecting an output changes actual detail','document.querySelector(".workspace-shell[data-active=true] .output-detail h2")?.textContent==="设计依据"');
 await capture('14-output');


 await until('open layout menu',()=>evaluate('(()=>{const e=document.querySelector(".app-layout-menu summary");if(!e)return false;e.click();return true;})()'));
 await act('标准布局','.app-layout-menu button');
 await check('density changes without changing project selection','document.querySelector(".app")?.dataset.density==="standard"&&document.querySelector(".workspace-shell[data-active=true] .output-detail h2")?.textContent==="设计依据"');
 await act('紧凑布局','.app-layout-menu button');
 await check('compact density can be restored','document.querySelector(".app")?.dataset.density==="compact"');
 await adjust('调整产出列表宽度','ArrowRight');
 const customized=await paneWidth('调整产出列表宽度');
 await act('恢复当前项目及阅读面板尺寸','.app-layout-menu button');
 await check('reset restores pane dimensions without closing selected output','document.querySelector(".workspace-shell[data-active=true] .output-detail h2")?.textContent==="设计依据"&&Number([...document.querySelectorAll(".workspace-shell[data-active=true] [role=separator]")].find(x=>x.getAttribute("aria-label")==="调整产出列表宽度")?.getAttribute("aria-valuenow"))<'+customized);
 await capture('15-layout-settings');

 await act('文件',active+'.sidebar-modes button');
 async function openFile(name){await until('open '+name,()=>evaluate('(()=>{const e=[...document.querySelectorAll(".workspace-shell[data-active=true] button.tree-row")].find(x=>x.title==='+JSON.stringify(name)+');if(!e||e.disabled)return false;e.click();return true;})()'));}
 await openFile('版本记录.csv');
 await check('real Git-derived CSV appears as a table','document.querySelector(".workspace-shell[data-active=true] .csv-scroll table tbody")?.children.length>=2');
 await capture('16-csv');
 await openFile('阅读验证.pdf');
 await check('PDF renders actual page canvas','!!document.querySelector(".workspace-shell[data-active=true] .pdf-sheet canvas")');
 await act('目录',active+'.pdf-reader button');
 await act('本页文字',active+'.pdf-reader button');
 await check('PDF both auxiliary panels preserve center page space','(()=>{const p=document.querySelector(".workspace-shell[data-active=true] .asset-pdf-body"),c=p?.querySelector(".asset-pdf-scroll");return !!p&&!!c&&!!p.querySelector(".asset-outline")&&!!p.querySelector(".asset-page-text")&&c.clientWidth>=220;})()');
 await adjust('调整 PDF 文字面板宽度','ArrowRight');
 await check('PDF extracted actual page text remains available','document.querySelector(".workspace-shell[data-active=true] .asset-page-text pre")?.textContent.includes("isolated reader check")');
 await capture('17-pdf');
 // Same real reader and editor across a large and narrow actual viewport; no project mutation.
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:900,deviceScaleFactor:1,mobile:false});
 await act('＋ 笔记',active+'.desk-read-actions button');
 await check('wide reading note docks beside the same original','!!document.querySelector(".workspace-shell[data-active=true] .reading-note-dock .record-editor")&&!!document.querySelector(".workspace-shell[data-active=true] .pdf-sheet canvas")');
 await input(active+'.record-editor input[required]','隔离窗口草稿验证');
 const draftText='未保存草稿：宽窄切换与取消确认';
 await until('write actual note draft',()=>evaluate('(()=>{const e=document.querySelector(".workspace-shell[data-active=true] .record-body-input");if(!e)return false;Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(e,'+JSON.stringify(draftText)+');e.dispatchEvent(new Event("input",{bubbles:true}));return true;})()'));
 await check('note draft accepts actual edited text','document.querySelector(".workspace-shell[data-active=true] .record-body-input")?.value==='+JSON.stringify(draftText));
 await call('Emulation.setDeviceMetricsOverride',{width:720,height:720,deviceScaleFactor:1,mobile:false});
 await check('narrow reader uses overlay without losing actual draft','!!document.querySelector(".workspace-shell[data-active=true] .overlay .record-editor")&&document.querySelector(".workspace-shell[data-active=true] .record-body-input")?.value==='+JSON.stringify(draftText));
 const headerGeometry=await evaluate('(()=>{const h=document.querySelector(".app-header"),r=h?.getBoundingClientRect();return {innerWidth,clientWidth:h?.clientWidth,scrollWidth:h?.scrollWidth,height:r?.height,controls:[...h.children].filter(e=>e.getClientRects().length&&["BUTTON","SELECT","DETAILS"].includes(e.tagName)).map(e=>e.tagName==="DETAILS"?e.querySelector("summary"):e).filter(Boolean).map(e=>({label:e.textContent.trim(),top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom,right:e.getBoundingClientRect().right}))};})()');
 console.log('PAIS_NARROW_HEADER_GEOMETRY '+JSON.stringify(headerGeometry));
 await check('narrow global project actions stay on one visible line','(()=>{const h=document.querySelector(".app-header"),r=h?.getBoundingClientRect();if(!h||!r||innerWidth!==720)return false;const controls=[...h.children].filter(e=>e.getClientRects().length&&["BUTTON","SELECT","DETAILS"].includes(e.tagName)).map(e=>e.tagName==="DETAILS"?e.querySelector("summary"):e).filter(Boolean);return controls.length>=6&&controls.every(e=>{const b=e.getBoundingClientRect();return b.top>=r.top-1&&b.bottom<=r.bottom+2&&b.right<=r.right+2;});})()');
 await capture('19-narrow-reading-draft');
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:900,deviceScaleFactor:1,mobile:false});
 await check('return to wide reader keeps same title and body','!!document.querySelector(".workspace-shell[data-active=true] .reading-note-dock .record-editor")&&document.querySelector(".workspace-shell[data-active=true] .record-editor input[required]")?.value==="隔离窗口草稿验证"&&document.querySelector(".workspace-shell[data-active=true] .record-body-input")?.value==='+JSON.stringify(draftText));
 const respondDraft=accept=>event=>{const m=JSON.parse(String(event.data));if(m.method==='Page.javascriptDialogOpening'&&m.params.type==='confirm'&&m.params.message==='放弃尚未保存的修改？')void call('Page.handleJavaScriptDialog',{accept});};
 let answer=respondDraft(false);socket.addEventListener('message',answer);
 await act('取消',active+'.record-editor .editor-footer button');socket.removeEventListener('message',answer);
 await check('declining actual discard preserves draft','document.querySelector(".workspace-shell[data-active=true] .record-body-input")?.value==='+JSON.stringify(draftText));
 answer=respondDraft(true);socket.addEventListener('message',answer);
 await act('取消',active+'.record-editor .editor-footer button');socket.removeEventListener('message',answer);
 await check('explicit discard returns to original reader','!document.querySelector(".workspace-shell[data-active=true] .record-editor")&&!!document.querySelector(".workspace-shell[data-active=true] .pdf-sheet canvas")');
 const afterDraft=JSON.parse(await fs.readFile(path.join(profile,'workspace','research.workspace.json'),'utf8'));
 if(afterDraft.items.some(i=>i.title==='隔离窗口草稿验证'))throw Error('Cancelled draft was persisted');
 checks.push('cancelled reading draft did not mutate records');console.log('PASS cancelled reading draft did not mutate records');
 // Actual registered manuscript -> exact search hit -> reader -> selected evidence -> saved research record.
 // No network conversation, role creation, or production write is involved.
 await call('Emulation.clearDeviceMetricsOverride');
 await act('项目管理',active+'.sidebar-modes button');
 await navigation('项目总览');
 async function searchManuscript(){
  await evaluate('window.dispatchEvent(new KeyboardEvent("keydown",{key:"k",ctrlKey:true,bubbles:true}));true');
  await input(active+'.knowledge-search input[placeholder="搜索名称、认识、摘录、工作要求"]','Git');
  await until('actual registered manuscript hit',()=>evaluate('Array.from(document.querySelectorAll(".workspace-shell[data-active=true] .knowledge-hit")).some(e=>e.querySelector("strong")?.textContent==="实际研究文稿"&&e.textContent.includes("正文"))'));
 }
 await searchManuscript();
 await until('open exact stored manuscript search hit',()=>evaluate('(()=>{const e=[...document.querySelectorAll(".workspace-shell[data-active=true] .knowledge-hit")].find(x=>x.querySelector("strong")?.textContent==="实际研究文稿"&&x.textContent.includes("正文"));if(!e)return false;e.querySelector("button").click();return true;})()'));
 await check('search opens the exact observed record rather than a different current version','!document.querySelector(".workspace-shell[data-active=true] .knowledge-search")&&!!document.querySelector(".workspace-shell[data-active=true] .asset-version button")&&document.querySelector(".workspace-shell[data-active=true] .asset-version")?.textContent.includes("实际研究文稿")');
 await searchManuscript();
 await until('select actual original text for research',()=>evaluate('(()=>{const e=[...document.querySelectorAll(".workspace-shell[data-active=true] .knowledge-hit")].find(x=>x.querySelector("strong")?.textContent==="实际研究文稿"&&x.textContent.includes("正文"));if(!e)return false;e.querySelector("input").click();return true;})()'));
 await act('组织 AI 研究上下文',active+'.knowledge-search button');
 await check('research context has original exact record identity and no required role binding','(()=>{const d=document.querySelector(".workspace-shell[data-active=true] .knowledge-context"),t=d?.querySelector("textarea[aria-label=待复制上下文]")?.value||"";return t.includes("item:manuscript")&&t.includes('+JSON.stringify(source.updated)+')&&t.includes("正文 :")&&[...d.querySelectorAll("select")].find(e=>e.getAttribute("aria-label")==="已绑定 AI 对话")?.value==="";})()');
 await input(active+'.knowledge-context label input','隔离研究引用验证');
 const actualResearch='隔离验证：从实际原文选取的研究判断，不是独立专业结论。';
 await until('enter actual isolated research record',()=>evaluate('(()=>{const e=document.querySelector(".workspace-shell[data-active=true] textarea[aria-label=实际返回内容]");if(!e)return false;Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(e,'+JSON.stringify(actualResearch)+');e.dispatchEvent(new Event("input",{bubbles:true}));return true;})()'));
 await capture('21-research-evidence-context');
 await act('整理研究成果',active+'.knowledge-search button');
 await check('research editor preserves returned text and selected original','!!document.querySelector(".workspace-shell[data-active=true] .record-editor")&&document.querySelector(".workspace-shell[data-active=true] .record-body-input")?.value.includes('+JSON.stringify(actualResearch)+')');
 await act('保存',active+'.record-editor .editor-footer button');
 await until('real research record and citation persisted',async()=>{const d=JSON.parse(await fs.readFile(path.join(profile,'workspace','research.workspace.json'),'utf8'));const note=d.items.find(i=>i.title==='研究：隔离研究引用验证');return !!note&&note.status==='草稿'&&note.body.includes(actualResearch)&&note.references?.some(r=>r.route==='item:manuscript'&&r.revision===source.updated&&text.includes(r.quote))&&d.items.find(i=>i.id==='manuscript')?.body===text;});
 checks.push('actual research draft and exact source persisted without rewriting original');console.log('PASS actual research draft and exact source persisted without rewriting original');
 await check('saved research record can explicitly continue research without mandatory binding','Array.from(document.querySelectorAll(".workspace-shell[data-active=true] button")).some(e=>e.getClientRects().length&&e.textContent.includes("接续研究"))');
 const finalResearchJournal=JSON.parse(await fs.readFile(path.join(profile,'workspace','research.management.json'),'utf8')).journal;
 if(JSON.stringify(finalResearchJournal)!==JSON.stringify(journal))throw Error('Independent research changed formal management');
 checks.push('independent research preserved formal management history');console.log('PASS independent research preserved formal management history');
 await capture('22-saved-research');
 await selectProject('ordinary');
 await act('项目管理',active+'.sidebar-modes button');
 await navigation('项目总览');
 await check('ordinary project shows real existing work and registered output without management initialization','document.querySelector(".workspace-shell[data-active=true] .picture-focus")?.textContent.includes("查证真实设计文稿")&&document.querySelector(".workspace-shell[data-active=true] .picture-output-grid")?.textContent.includes("实际设计文稿成果")');
 await navigation('工作');
 await check('ordinary project work page directly opens actual work list','document.querySelector(".workspace-shell[data-active=true] .v6-table")?.textContent.includes("查证真实设计文稿")&&!document.querySelector(".workspace-shell[data-active=true] .m2-page")');
 await act('查证真实设计文稿',active+'.v6-name');
 await check('ordinary work directly exposes its continuation action','document.querySelector(".workspace-shell[data-active=true] .v6-object-head h1")?.textContent==="查证真实设计文稿"&&[...document.querySelectorAll(".workspace-shell[data-active=true] .v6-object-head button")].some(e=>e.textContent==="接续工作 ↗")');
 await act('接续工作 ↗',active+'.v6-object-head button');
 await check('ordinary selected work continuation copies without opening mandatory organization','document.querySelector(".notice")?.textContent.includes("选定工作的实际正文与来源已复制")&&document.querySelector(".workspace-shell[data-active=true] .v6-object-head h1")?.textContent==="查证真实设计文稿"');
 await navigation('成果与决定');
 await check('ordinary project results open without mandatory formal management','!document.querySelector(".workspace-shell[data-active=true] .m2-page")&&document.querySelector(".workspace-shell[data-active=true] .v6-heading h1")?.textContent==="成果与决定"');
 await navigation('项目总览');
 await evaluate('window.dispatchEvent(new KeyboardEvent("keydown",{key:"k",ctrlKey:true,bubbles:true}));true');
 await input(active+'.knowledge-search input[placeholder="搜索名称、认识、摘录、工作要求"]','实际设计文稿成果');
 await until('open actual output from project search',()=>evaluate('(()=>{const e=[...document.querySelectorAll(".workspace-shell[data-active=true] .knowledge-hit")].find(x=>x.querySelector("strong")?.textContent==="实际设计文稿成果");if(!e)return false;e.querySelector("button").click();return true;})()'));
 await check('project search goes directly to the exact registered output','document.querySelector(".workspace-shell[data-active=true] .output-detail h2")?.textContent==="实际设计文稿成果"&&!document.querySelector(".workspace-shell[data-active=true] .knowledge-search")');
 await capture('23-ordinary-output');
 await navigation('工作');
 await act('工作台','.app-header button');
 await act('全局搜索','.app-header button');
 await input('.search-dialog input','实际设计文稿成果');
 await until('global search selects exact ordinary output',()=>evaluate('(()=>{const e=[...document.querySelectorAll(".search-dialog .search-results button")].find(x=>x.textContent.startsWith("实际设计文稿成果"));if(!e)return false;e.click();return true;})()'));
 await check('global result enters the correct project and exact output','document.querySelector("select[aria-label=切换项目]")?.value==="ordinary"&&document.querySelector(".workspace-shell[data-active=true] .output-detail h2")?.textContent==="实际设计文稿成果"&&!document.querySelector(".search-dialog")');
 await capture('24-global-output');
 const ordinaryAfter=JSON.parse(await fs.readFile(path.join(profile,'workspace','ordinary.workspace.json'),'utf8'));
 if(ordinaryAfter.items.length!==2||ordinaryAfter.items.find(i=>i.id==='manuscript')?.body!==text)throw Error('Ordinary reading changed original');
 try{const v=JSON.parse(await fs.readFile(path.join(profile,'workspace','ordinary.management.json'),'utf8'));if(v.journal)throw Error('Ordinary reading created formal management');}catch(e){if(e.code!=='ENOENT')throw e;}
 checks.push('ordinary project reads actual work and output without creating formal management');console.log('PASS ordinary project reads actual work and output without creating formal management');
 await selectProject('legacy-entry');
 await act('项目管理',active+'.sidebar-modes button');
 await navigation('项目总览');
 await check('old registration reveals actual formal entry instead of encouraging project recreation','document.querySelector(".workspace-shell[data-active=true] .picture-overview")?.textContent.includes("实际项目入口需要核对")&&document.querySelector(".workspace-shell[data-active=true] .picture-overview")?.textContent.includes("project/INDEX.md")');
 await act('核对并修正登记',active+'.picture-overview button');
 await check('existing project entry correction retains project identity and proposes exact real entry','document.querySelector(".workspace-shell[data-active=true] .modal")?.textContent.includes("当前知识入口：docs/INDEX.md")&&document.querySelector(".workspace-shell[data-active=true] .modal")?.textContent.includes("核对并修正：project/INDEX.md")');
 const repairActionVisible='(()=>{const dialog=[...document.querySelectorAll(".workspace-shell[data-active=true] .project-settings-modal")].find(e=>e.getClientRects().length);if(!dialog)return false;const body=dialog.querySelector(".project-settings-body"),footer=dialog.querySelector(":scope>.actions"),save=[...(footer?.querySelectorAll("button")||[])].find(b=>b.textContent.trim()==="保存");if(!body||!footer||!save)return false;const m=dialog.getBoundingClientRect(),b=body.getBoundingClientRect(),f=footer.getBoundingClientRect(),s=save.getBoundingClientRect();return f.bottom<=innerHeight-8&&s.bottom<=innerHeight-8&&s.top>=f.top&&b.bottom<=f.top+2&&m.bottom<=innerHeight-8&&body.scrollHeight>body.clientHeight+10&&getComputedStyle(body).overflowY==="auto";})()';
 await check('project source-repair save remains visible at standard Windows size',repairActionVisible);
 await call('Emulation.setDeviceMetricsOverride',{width:720,height:650,deviceScaleFactor:1,mobile:false});
 await check('entry correction retains visible save and independent scroll at narrow window',repairActionVisible);
 await capture('25b-entry-repair-visible-footer-720');
 await call('Emulation.clearDeviceMetricsOverride');
 await capture('25-existing-entry-recovery');
 // Existing already-correct registration must be recognized before any attempted mutation.
 await act('核对并修正：project/INDEX.md',active+'.modal button');
 await check('existing duplicate is visible in the real settings dialog without mutation','(()=>{const e=Array.from(document.querySelectorAll(".modal")).find(x=>x.textContent.includes("项目设置"));return !!e&&e.getClientRects().length>0&&!!e.querySelector("[role=alert].inline-error")?.textContent.includes("禁止自动合并")&&e.querySelector("[role=alert].inline-error")?.textContent.includes("已有项目登记")})()');
 await capture('25-duplicate-source-repair-blocked');
 const duplicateProfile=JSON.parse(await fs.readFile(path.join(profile,'workspace','projects.json'),'utf8'));
 if(duplicateProfile.find(p=>p.id===legacy.id)?.index!==legacy.index||duplicateProfile.length!==4)throw Error('UI duplicate preflight mutated the original profile');
 await act('取消',active+'.modal button');
 const legacyAfter=JSON.parse(await fs.readFile(path.join(profile,'workspace','projects.json'),'utf8')).find(p=>p.id===legacy.id);
 if(legacyAfter.index!==legacy.index)throw Error('Cancel changed actual registered entry');
 // Actual imported old-registration profile in a separate disposable directory.
 // Verify correction completes without creating a second project or losing local original records.
 const repairDir=await fs.mkdtemp(path.join(os.tmpdir(),'pais-entry-repair-'));
 try{
  await fs.copyFile(path.join(profile,'workspace','projects.json'),path.join(repairDir,'projects.json'));
  const {Projects}=await import(pathToFileURL(path.join(root,'desktop','src','main','projects.ts')).href);
  const {newItem}=await import(pathToFileURL(path.join(root,'desktop','src','shared','workspace.ts')).href);
  const actual=new Projects(repairDir,async p=>{if(p.id!==legacy.id||p.index!==project.index)throw Error('Unknown profile source');return snapshot;});
  await actual.load();
  // The CI profile deliberately has a second, already-correct registration for the same repo/ref.
  // Reject an unsafe duplicate; never merge, replace or delete the operator's other project.
  let conflictBlocked=false;
  try{await actual.setIndex(legacy.id,project.index,legacy.index);}catch(e){conflictBlocked=String(e).includes('已有其他项目登记');if(!conflictBlocked)throw e;}
  if(!conflictBlocked||actual.project(legacy.id).index!==legacy.index||actual.list().length!==4)throw Error('Duplicate original registration was not safely rejected');
  checks.push('duplicate registered source cannot be overwritten by automatic entry correction');console.log('PASS duplicate registered source cannot be overwritten by automatic entry correction');
  const originals=JSON.parse(await fs.readFile(path.join(repairDir,'projects.json'),'utf8'));
  await fs.writeFile(path.join(repairDir,'projects.json'),JSON.stringify(originals.filter(p=>p.id!==project.id)));
  await actual.load(); // Separate profile in which only the legacy registration exists.
  const original=await new Workspaces(repairDir).put(legacy.id,{...newItem('knowledge'),title:'原用户本地知识模拟副本',body:'本机私有资料不可删除'});
  const record=original.items.find(x=>x.title==='原用户本地知识模拟副本');
  if(!record)throw Error('Local original not persisted');
  const oldId=actual.project(legacy.id).id;
  await actual.setIndex(legacy.id,project.index,legacy.index);
  const corrected=await actual.sync(legacy.id);
  const imported=await new Workspaces(repairDir).importSnapshot(legacy.id,repo,corrected,project.index,project.managementRef);
  const v=imported.projectView?.value;
  if(actual.project(legacy.id).id!==oldId||actual.list().length!==3||actual.project(legacy.id).index!==project.index||v?.topics.length!==ownView.topics.length||v?.outputs?.length!==ownView.outputs.length||imported.items.find(x=>x.id===record.id)?.body!==record.body)throw Error('Actual isolated registration repair lost project or original data');
  const restored=await new Projects(repairDir,async()=>snapshot);await restored.load();
  if(restored.project(legacy.id).id!==oldId)throw Error('Repaired registration did not persist after restart');
  checks.push('existing old entry repaired in a disposable real profile without recreating project or losing local knowledge');console.log('PASS existing old entry repaired in a disposable real profile without recreating project or losing local knowledge');
 }finally{await fs.rm(repairDir,{recursive:true,force:true});}
 checks.push('existing project entry recovery is visible and cancelling preserves identity');console.log('PASS existing project entry recovery is visible and cancelling preserves identity');
 if(exceptions.length)throw Error('Renderer exceptions: '+exceptions.join('\n').slice(0,5000));
} catch(e){console.error(e);process.exitCode=1;try{if(socket?.readyState===WebSocket.OPEN){const shot=await new Promise((resolve,reject)=>{const id=999999;const listener=e=>{const m=JSON.parse(String(e.data));if(m.id===id){socket.removeEventListener('message',listener);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result);}};socket.addEventListener('message',listener);socket.send(JSON.stringify({id,method:'Page.captureScreenshot',params:{format:'png',fromSurface:true}}));setTimeout(()=>reject(Error('failure screenshot timeout')),4000).unref();});if(shot?.data)await fs.writeFile(path.join(out,'failure.png'),Buffer.from(shot.data,'base64'));}}catch{};try{
  // This runner always uses an isolated disposable profile. A failure should
  // preserve actionable visible evidence, not only a generic timeout string.
  if(socket?.readyState===WebSocket.OPEN){
   const info=await new Promise((resolve,reject)=>{
    const id=999998,listener=e=>{const m=JSON.parse(String(e.data));if(m.id!==id)return;socket.removeEventListener('message',listener);clearTimeout(timer);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result?.result?.value);};
    const timer=setTimeout(()=>{socket.removeEventListener('message',listener);reject(Error('failure UI observation timeout'));},3500);
    socket.addEventListener('message',listener);
    socket.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression:'(()=>({modals:[...document.querySelectorAll(".modal")].filter(e=>e.getClientRects().length).map(e=>({title:e.querySelector("h2")?.textContent,alerts:[...e.querySelectorAll("[role=alert]")].map(x=>x.textContent.slice(0,600)),text:e.innerText.slice(0,1200)})),activeProject:document.querySelector(".workspace-shell[data-active=true] .v6-side-head strong")?.textContent,alerts:[...document.querySelectorAll("[role=alert]")].filter(e=>e.getClientRects().length).map(e=>e.textContent.slice(0,600))}))()',returnByValue:true}}));
   });
   if(info){await fs.writeFile(path.join(out,'failure-ui.json'),JSON.stringify(info,null,2));console.error('PAIS_RUNTIME_FAILURE_UI '+JSON.stringify(info).slice(0,2400));}
  }
 }catch(error){console.error('PAIS_RUNTIME_FAILURE_UI_UNAVAILABLE '+String(error));}
 await fs.writeFile(path.join(out,'failure.txt'),String(e));}
finally{
 await fs.writeFile(path.join(out,'summary.json'),JSON.stringify({candidate:expected,checks,exceptions,passed:process.exitCode!==1},null,2));
 socket?.close();
 try{execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});}catch{}
 await log.close();
}
