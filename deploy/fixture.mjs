import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {files} from './release.mjs';
import {repository} from '../core/methods/release.mjs';
export function source(){
  return Object.fromEntries(files.concat('methods/catalog.json').map(p=>[p,fs.readFileSync(new URL('../'+p,import.meta.url),'utf8')]));
}
export function blob(text){
  const b=Buffer.from(text),sha=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
  return {sha,content:b.toString('base64'),size:b.length,encoding:'base64'};
}
export function tree(map,name,h,docs){
  const base='/repos/'+name+'/git/',tree=[];
  for(const [path,text] of Object.entries(docs)){
    const b=blob(text);
    tree.push({path,mode:'100644',type:'blob',sha:b.sha,size:b.size});
    map[base+'blobs/'+b.sha]=b;
  }
  map[base+'trees/'+h+'?recursive=1']={tree,truncated:false};
}
export function fixture(me,upstream){
  const map={'/user':me,['/repos/'+repository]:{full_name:repository,id:1478730581,private:false}};
  const name=me.login+'/Project-AI-Sys-Private',root='/repos/'+name;
  const state={map,files:{},writes:[],timedOut:false};
  function miss(){throw Object.assign(Error('not found'),{status:404});}
  state.add=(h,docs)=>tree(map,repository,h,docs);
  state.api=async(p,method='GET',body)=>{
    if(method!=='GET')state.writes.push([p,method]);
    if(p==='/user/repos'&&method==='POST'){
      if(map[root]||!body.private||!body.auto_init||name!==me.login+'/'+body.name)throw Error('unsafe create');
      return map[root]={id:919,owner:me,full_name:name,private:true,default_branch:'main'};
    }
    if(p===root)return map[root]??miss();
    if(p.startsWith(root+'/contents/')){
      const key=p.slice(root.length+10).split('?')[0];
      if(method==='PUT'){
        if((state.files[key]?.sha)!==body.sha)throw Error('conflict');
        state.files[key]={type:'file',path:key,...blob(Buffer.from(body.content,'base64').toString())};
        if(state.timedOut)throw Error('request timeout');
      }
      return state.files[key]??miss();
    }
    if(method!=='GET')throw Error('unexpected write');
    return map[p]??(upstream?upstream(p):miss());
  };
  return state;
}
