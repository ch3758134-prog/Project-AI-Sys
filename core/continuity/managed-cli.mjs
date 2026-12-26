import {dispatch,diagnostic} from './d4-entry.mjs';
const [action,root,selected,parent]=process.argv.slice(2);
try{
  let expected=selected;
  const channel=process.stdin.isTTY&&process.stdout.isTTY?'terminal':'batch';
  if(channel==='terminal'&&['enable','resume','save','receive'].includes(action)&&!selected)expected=(await dispatch('inspect',root)).head;
  const result=await dispatch(action,root,expected,parent,channel);
  console.log(JSON.stringify(result));
  if(['pending','blocked','unknown','conflict','unchanged'].includes(result.state))process.exitCode=3;
}catch(e){console.log(JSON.stringify(diagnostic(e)));process.exitCode=4;}
