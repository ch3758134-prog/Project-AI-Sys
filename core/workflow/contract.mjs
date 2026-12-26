import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { append, parseJournal, replay, workValid, sameHistory } from '../../desktop/src/shared/management.ts';
import { sha, strictJson, requireThat, keys, hash, fullSha, stamp, id, json, canonical, read, exists } from './state.mjs';
import { JOURNAL, REF, journalBytes, executable } from './git.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(here,'../..');
const fixed = {
  'R1_WORKFLOW_LAB_CONTRACT.md':'294c12ffcbead10d547a3f7e5c91315d939acd6907190ee606ebf38f5ea6922c',
  'DESIGN_HANDOFF_GATE.md':'0cd06f3d587d65b1bc469910f01c91f6b7bb002a709503e97d42736d47921eda'
};
export const TASKS=['lab-decode-1','lab-invalid-2'];
export const DESIGN='lab-frozen-design';
export const DESIGN_SHA=fixed['R1_WORKFLOW_LAB_CONTRACT.md'];
export const profileFile=path.join(here,'lab','profile.json');
export const profileSha=()=>sha(fs.readFileSync(profileFile));
const verifierFiles=['lab/profile.json','lab/verify.mjs','runner/Pais.Lab.Runner.csproj','runner/Program.cs'];
export const verifierSha=()=>sha(verifierFiles.map(f=>f+':'+sha(fs.readFileSync(path.join(here,f)))).join('\n'));
export function copyVerifier(root){
  const directory=path.join(root,'authority','verifier');fs.mkdirSync(directory);
  for(const f of verifierFiles){const dest=path.join(directory,...f.split('/'));fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(here,f),dest);}
}
function copiedVerifierSha(root){return sha(verifierFiles.map(f=>{const p=path.join(root,'authority','verifier',...f.split('/'));canonical(p);return f+':'+sha(fs.readFileSync(p));}).join('\n'));}

export function checkFrozenDesign() {
  for(const [name,expected] of Object.entries(fixed)) requireThat(sha(fs.readFileSync(path.join(project,'project','design',name)))===expected,'Frozen design hash mismatch: '+name,4);
}
export function event(command, role='manager', eventId='e-'+id()) {
  return {id:eventId,at:stamp(),actor:{name:'CAN-Lab simulated '+role,role},command};
}
export function extend(j, evt) {
  const next=append(j,j.entries.length,evt); requireThat(sameHistory(j,next),'Journal history lost',4); return next;
}
export function initialJournal() {
  let j={schema:'project-ai-sys/management/1',projectId:'can-lab',name:'CAN-Lab (isolated experiment)',entries:[]};
  const add=(eventId,role,command)=>{j=extend(j,event(command,role,eventId));};
  add('definition','owner',{kind:'define',purpose:'Exercise real CAN frame decoding development',scope:'Isolated local CAN-Lab only',success:'Two independently verified and explicitly accepted tasks',owner:'CAN-Lab simulated owner',constraints:'No real project or GitHub remote'});
  add('goal','manager',{kind:'goal',title:'CAN frame decode',expected:'Two tasks',conditions:['Valid little-endian decode','Invalid frame handling'],dependsOn:[]});
  add('lifecycle','owner',{kind:'lifecycle',target:'active',note:'Explicit isolated experiment only'});
  add(DESIGN,'manager',{kind:'decision',title:'Fixed CAN-Lab design',note:'R1='+DESIGN_SHA+'; profile='+profileSha()});
  add('lab-design-accepted','owner',{kind:'resolve',id:DESIGN,approved:true,note:'Simulated experiment owner, fixed contract. Not actual product acceptance.'});
  add(TASKS[0],'manager',{kind:'work',goalId:'goal',title:'Decode valid little-endian data',requirements:'Only CanLab/Program.cs; three frozen vectors; reject invalid normal decode.',expected:'Two unsigned 16-bit channels',completion:'Independent actual build and frozen vectors',dependsOn:[]});
  add(TASKS[1],'manager',{kind:'work',goalId:'goal',title:'Add deterministic invalid frame handling',requirements:'Only CanLab/Program.cs; LAB-1 regression and exact exit 2 JSON',expected:'Correct invalid-frame result',completion:'Independent actual build and all frozen vectors',dependsOn:[TASKS[0]]});
  add('lab1-assigned','manager',{kind:'assign',id:TASKS[0],responsible:'CAN-Lab simulated manager',boundary:'Only fixed LAB-1; 20 minute task window; explicit begin',start:false});
  return j;
}
export function verifyAuthority(root) {
  checkFrozenDesign();
  const file=path.join(root,'state','lab.json'); const cfg=keys(read(file),['schema','id','root','ref','designSha','profileSha','verifierSha','git'],'lab');
  requireThat(cfg.schema==='pais/r1-lab-config/1' && typeof cfg.id==='string' && /^[a-f0-9-]{36}$/.test(cfg.id) && cfg.root===root && cfg.ref===REF && cfg.designSha===DESIGN_SHA && cfg.profileSha===profileSha() && cfg.verifierSha===verifierSha() && cfg.verifierSha===copiedVerifierSha(root) && cfg.git===executable('git'),'Lab authority mismatch',4);
  for(const item of ['profile.json','empty.gitconfig','empty-hooks']) canonical(path.join(root,'authority',item));
  const profile=fs.readFileSync(path.join(root,'authority','profile.json'));
  requireThat(sha(profile)===cfg.profileSha && fs.statSync(path.join(root,'authority','empty.gitconfig')).size===0 && fs.readdirSync(path.join(root,'authority','empty-hooks')).length===0,'Authority profile/config modified',4);
  return {cfg,profile:strictJson(profile.toString('utf8'))};
}
export function readJournal(root,repo,commit,expectedSha) {
  const raw=journalBytes(root,repo,commit);
  requireThat(!expectedSha||sha(raw)===expectedSha,'M2 bytes changed outside managed operation',4);
  const j=parseJournal(strictJson(raw.toString('utf8')));
  requireThat(j.projectId==='can-lab'&&!j.source,'Wrong journal identity',4);
  const state=replay(j), decision=state.decisions.find(d=>d.id===DESIGN);
  requireThat(decision?.state==='approved'&&decision.note==='R1='+DESIGN_SHA+'; profile='+profileSha(),'Frozen lab decision not approved',4);
  return {j,state,raw,digest:sha(raw)};
}
export function task(state,workId,stateWanted) {
  requireThat(TASKS.includes(workId),'Unknown work',2);
  const w=state.works.find(x=>x.id===workId);
  requireThat(w&&w.state===stateWanted,'Work must be '+stateWanted);
  requireThat(w.dependsOn.every(d=>{const p=state.works.find(x=>x.id===d);return p&&workValid(state,p);}), 'Prerequisite not effectively accepted');
  return w;
}
