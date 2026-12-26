import {dispatch,diagnostic} from '../../../core/continuity/d4-entry.mjs';
process.parentPort.once('message',async({data})=>{
  process.noAsar=true;
  let result;
  try{
    result=await dispatch(data.action,data.root,data.expected,data.parent);
    if(data.action==='exercise'&&(!result.cleaned||result.head!==result.received||!result.blocked))
      result={state:'failed',code:'lab-not-complete'};
  }catch(e){
    result=diagnostic(e);
    if(data.action==='exercise'&&result.code==='unavailable'){
      const name=String(e?.name||'error').toLowerCase().replace(/[^a-z]/g,'').slice(0,24);
      const line=String(e?.stack||'').match(/sync-worker\.cjs:(\d+):/);
      result.code='worker-'+name+(line?'-'+line[1]:'');
    }
  }
  try{process.parentPort.postMessage(result);}
  catch{process.parentPort.postMessage({state:'failed',code:'worker-result'});}
});
