#!/usr/bin/env node
import { init, authorize, begin, status, submit, stop, recover, accept } from './workflow.mjs';
import { LabError, requireThat } from './state.mjs';
const ops={init,authorize,begin,status,submit,stop,recover,accept};
try{
  const [op,...args]=process.argv.slice(2);requireThat(Object.hasOwn(ops,op),'Expected init/authorize/begin/status/submit/stop/recover/accept',2);
  const opts={};
  for(let i=0;i<args.length;i++){const k=args[i];requireThat(['--root','--work','--candidate','--run','--retry','--json'].includes(k)&&!Object.hasOwn(opts,k),'Unknown/duplicate option',2);if(k==='--json'){opts[k]=true;continue;}const v=args[++i];requireThat(v&&!v.startsWith('--'),'Missing option value',2);opts[k]=v;}
  const required={init:[],status:[],recover:opts['--retry']?['--retry']:[],authorize:['--work'],begin:['--work'],accept:['--work','--candidate'],submit:['--candidate'],stop:['--run']}[op];
  requireThat(opts['--root']&&required.every(k=>opts[k])&&Object.keys(opts).every(k=>k==='--root'||k==='--json'||required.includes(k)),'Wrong options',2);
  const result=await ops[op](opts['--root'],...required.map(k=>opts[k]));
  console.log(JSON.stringify({ok:true,op,result},null,2));
}catch(e){const code=e instanceof LabError?e.code:4;console.log(JSON.stringify({ok:false,code,message:String(e.message).slice(0,1200)},null,2));process.exitCode=code;}
