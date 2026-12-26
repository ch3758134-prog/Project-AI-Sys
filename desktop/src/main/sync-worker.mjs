import {dispatch,diagnostic} from '../../../core/continuity/d4-entry.mjs';
process.parentPort.once('message',async({data})=>{
  process.noAsar=true;
  try{process.parentPort.postMessage(await dispatch(data.action,data.root,data.expected,data.parent));}
  catch(e){process.parentPort.postMessage(diagnostic(e));}
});
