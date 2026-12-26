// Installation owner data only. Never load a permit from the working tree, renderer or argv.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
export const controlHome=()=>path.join(os.homedir(),'.project-ai-sys','d4');
type Target={repo:string,ref:string,root:string};
export function registry():{targets:Target[],qualification?:unknown}{
 const dir=controlHome(),file=path.join(dir,'approved.json');
 for(const item of [path.dirname(dir),dir,file]){
   const st=fs.lstatSync(item,{throwIfNoEntry:false});
   if(!st)return {targets:[]};
   if(st.isSymbolicLink()||(item===file?(!st.isFile()||st.nlink!==1||st.size>262144):!st.isDirectory()))
     throw Error('受管同步登记损坏，已停止写入');
 }
 const data=JSON.parse(fs.readFileSync(file,'utf8'));
 if(data?.schema!=='pais/managed-targets/1'||!Array.isArray(data.targets)||
    !data.targets.every((p:Target)=>typeof p?.repo==='string'&&p.ref==='refs/heads/main'&&
      typeof p.root==='string'&&path.isAbsolute(p.root)))throw Error('请核对受管同步登记。');
 return data;
}
export function refuseLegacy(repo:string,ref:string,root?:string,targets=registry().targets){
 const branch=ref.startsWith('refs/heads/')?ref:'refs/heads/'+ref;
 const marker=root&&fs.lstatSync(path.join(root,'.git','pais-d4.json'),{throwIfNoEntry:false});
 if(marker||targets.some(p=>(root&&path.relative(p.root,root)==='')||
    (p.repo.toLowerCase()===repo.toLowerCase()&&p.ref===branch)))
   throw Error('此目标由受管同步保护，请使用“保存已提交进度”。正式管理写入未开放。');
}
