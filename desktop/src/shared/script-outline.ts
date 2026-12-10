import ts from 'typescript';
import type {OutlineResult,FileSymbol} from './file-outline.ts';

/** File-local syntax outline: no project loading, module resolution or language-service worker. */
export function scriptOutline(text:string,file:string,limit=1000):OutlineResult{
 const kind=/\.tsx$/i.test(file)?ts.ScriptKind.TSX:/\.jsx$/i.test(file)?ts.ScriptKind.JSX:/\.(js|mjs|cjs)$/i.test(file)?ts.ScriptKind.JS:ts.ScriptKind.TS;
 const source=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,kind);
 const symbols:FileSymbol[]=[],seen=new Set<string>();let limited=false;
 function emit(node:ts.Node,name:string,kind:string){
  if(!name||limited)return;
  const line=source.getLineAndCharacterOfPosition(node.getStart(source)).line+1,key=name+':'+line;
  if(seen.has(key))return;
  if(symbols.length>=limit){limited=true;return;}
  seen.add(key);symbols.push({name,kind,line});
 }
 function binding(node:ts.BindingName,kind:string){
  if(ts.isIdentifier(node))emit(node,node.text,kind);
  else for(const e of node.elements)if(ts.isBindingElement(e))binding(e.name,kind);
 }
 function name(n:ts.DeclarationName|undefined){return n?n.getText(source).slice(0,160):'';}
 function members(nodes:readonly ts.Node[],depth:number){
  if(depth>30){if(nodes.length)limited=true;return;}
  for(const n of nodes){
   if(limited)return;
   if(ts.isConstructorDeclaration(n)){emit(n,'constructor','构造函数');continue;}
   if(ts.isMethodDeclaration(n)||ts.isMethodSignature(n)){emit(n,name(n.name),'方法');continue;}
   if(ts.isGetAccessorDeclaration(n)||ts.isSetAccessorDeclaration(n)){emit(n,name(n.name),ts.isGetAccessorDeclaration(n)?'读取属性':'设置属性');continue;}
   if(ts.isPropertyDeclaration(n)||ts.isPropertySignature(n)){emit(n,name(n.name),'属性');continue;}
   if(ts.isEnumMember(n)){emit(n,name(n.name),'枚举项');continue;}
   if(ts.isFunctionDeclaration(n)){emit(n.name||n,name(n.name)||'default','函数');continue;}
   if(ts.isClassDeclaration(n)){emit(n.name||n,name(n.name)||'default','类');members(n.members,depth+1);continue;}
   if(ts.isInterfaceDeclaration(n)){emit(n.name,n.name.text,'接口');members(n.members,depth+1);continue;}
   if(ts.isEnumDeclaration(n)){emit(n.name,n.name.text,'枚举');members(n.members,depth+1);continue;}
   if(ts.isTypeAliasDeclaration(n)){emit(n.name,n.name.text,'类型');continue;}
   if(ts.isVariableStatement(n)){
    for(const d of n.declarationList.declarations)binding(d.name,d.initializer&&(ts.isArrowFunction(d.initializer)||ts.isFunctionExpression(d.initializer))?'函数':n.declarationList.flags&ts.NodeFlags.Const?'常量':'变量');
    continue;
   }
   if(ts.isModuleDeclaration(n)){
    emit(n.name,name(n.name),'命名空间');
    if(n.body){if(ts.isModuleBlock(n.body))members(n.body.statements,depth+1);else if(ts.isModuleDeclaration(n.body))members([n.body],depth+1);}
   }
  }
 }
 members(source.statements,0);
 return {symbols,limited};
}
