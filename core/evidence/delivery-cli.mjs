import {prepare} from './delivery.mjs';
import {reader} from './attempt.mjs';
import {check} from '../continuity/repository.mjs';

// Verify reads only the exported packet on stdin. It is never a source of options.
try{
  const [op,root,work='',login,...extra]=process.argv.slice(2);
  check(['prepare','verify'].includes(op)&&root&&!extra.length,'usage');
  let prior;
  if(op==='verify'){
    const chunks=[];let total=0;
    for await(const chunk of process.stdin){
      total+=chunk.length;check(total<=524288,'limit');chunks.push(chunk);
    }
    prior=Buffer.concat(chunks).toString('utf8');
  }
  const doc=work.startsWith('file:')?work.slice(5):undefined;
  const result=await prepare(root,{work:doc!==undefined?'@doc':work,doc,login,transport:reader,prior});
  console.log(JSON.stringify(op==='prepare'?result.packet:result));
}catch(e){
  console.error(e.reason==='usage'?'prepare|verify <root> [work|file:relative-name] [login]':e.reason==='mismatch'?'材料与重新读取的事实不一致':'无法核对。请检查副本、工作、版本与输入。');
  process.exitCode=2;
}
