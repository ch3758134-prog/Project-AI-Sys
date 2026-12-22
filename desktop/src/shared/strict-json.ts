/** Reject duplicate decoded member names before schema consumers lose that information.
 * JSON.parse validates grammar; the iterative scan only checks object member identity. */
export function parseUniqueJson(text:string):unknown{
 const value:unknown=JSON.parse(text);
 const scopes:(Set<string>|null)[]=[];
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(c==='{'||c==='[')scopes.push(c==='{'?new Set<string>():null);
  else if(c==='}'||c===']')scopes.pop();
  else if(c==='"'){
   const start=i++;
   while(i<text.length&&text[i]!=='"'){i+=text[i]==='\\'?2:1;}
   let next=i+1;
   while(next<text.length&&' \t\r\n'.includes(text[next]))next++;
   if(text[next]!==':')continue;
   const scope=scopes.at(-1),name:string=JSON.parse(text.slice(start,i+1));
   if(!scope||scope.has(name))throw Error('JSON 对象成员名称重复（字符位置 '+start+'）');
   scope.add(name);
  }
 }
 return value;
}
