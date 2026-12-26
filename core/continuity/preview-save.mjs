import {preflight} from './preflight.mjs';
const [root,work,...rest]=process.argv.slice(2);
if(!root||rest.length){
  console.error('usage: node core/continuity/preview-save.mjs ROOT [WORK_ID]');
  process.exitCode=2;
}else try{
  const {repo,branch,changes,plan}=await preflight(root,{work});
  console.log(JSON.stringify({repo,branch,changes,plan,writeAuthorized:false,formalSyncAuthorized:false}));
  if(plan.issueCount||!plan.complete)process.exitCode=3;
}catch{
  console.log(JSON.stringify({error:'inspection-unavailable',writeAuthorized:false,formalSyncAuthorized:false}));
  process.exitCode=4;
}
