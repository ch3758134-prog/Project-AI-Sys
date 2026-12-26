// Child process for isolated tests only. Listen on loopback with disposable, generated credentials.
import http from 'node:http';
import {spawnSync} from 'node:child_process';
import {executable} from '../workflow/git.mjs';
import path from 'node:path';
import fs from 'node:fs';
import {check} from './repository.mjs';
process.once('message',({root,identities})=>{
  check(path.basename(root).startsWith('D4 lab ')&&fs.existsSync(path.join(root,'private.git','HEAD')),'wrong-test-directory');
  const server=http.createServer(async(req,res)=>{
    const u=new URL(req.url,'http://localhost');
    const user=identities.find(v=>v.auth===req.headers.authorization);
    if(!user){res.writeHead(401,{'WWW-Authenticate':'Basic realm="lab"'});res.end();return;}
    if(!/^\/private\.git\/(info\/refs|git-(receive|upload)-pack)$/.test(u.pathname)){
      res.writeHead(404);res.end();return;
    }
    if(!user.push&&req.url.includes('receive-pack')){res.writeHead(403);res.end();return;}
    const chunks=[];let count=0;
    for await(const data of req){count+=data.length;if(count>8388608){res.destroy();return;}chunks.push(data);}
    const env={GIT_PROJECT_ROOT:root,GIT_HTTP_EXPORT_ALL:'1',REMOTE_USER:user.login,REMOTE_ADDR:'127.0.0.1',
      PATH_INFO:u.pathname,QUERY_STRING:u.search.slice(1),REQUEST_METHOD:req.method,CONTENT_LENGTH:String(count),
      CONTENT_TYPE:req.headers['content-type']||'',GIT_CONFIG_NOSYSTEM:'1',
      GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null'};
    for(const k of ['PATH','Path','SystemRoot','TEMP','TMPDIR','TMP','WINDIR'])if(process.env[k])env[k]=process.env[k];
    const result=spawnSync(executable('git'),['http-backend'],{cwd:root,env,input:Buffer.concat(chunks),
      windowsHide:true,timeout:15000,maxBuffer:16777216});
    const bytes=result.stdout||Buffer.alloc(0),pos=bytes.indexOf('\r\n\r\n');
    if(pos<0){res.writeHead(500);res.end();return;}
    for(const line of bytes.subarray(0,pos).toString().split('\r\n')){
      const i=line.indexOf(':'),name=line.slice(0,i),value=line.slice(i+1).trim();
      if(name==='Status')res.statusCode=Number(value.split(' ')[0]);else res.setHeader(name,value);
    }
    if(req.method==='POST'&&u.pathname.endsWith('receive-pack'))fs.appendFileSync(path.join(root,'received.log'),user.login+'\n');
    res.end(bytes.subarray(pos+4));
  });
  server.listen(0,'127.0.0.1',()=>process.send({port:server.address().port}));
  process.on('disconnect',()=>server.close());
});
