import http from 'node:http';
import {readFile} from 'node:fs/promises';

const upstream=new URL(process.env.SMW_BEW_URL||'http://127.0.0.1:4318');
if(!['http:','https:'].includes(upstream.protocol)||upstream.username||upstream.password)throw Error('SMW_BEW_URL không hợp lệ');
const files=new Map([['/','manager.html'],['/index.html','manager.html'],...['manager-v08.js','client.js','admin.css','live.css','manager.css','IMG/pegasus.svg'].map(f=>['/'+f,f])]);
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'};
export const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
  try{
    const path=new URL(req.url,'http://localhost').pathname;
    if(files.has(path)&&req.method==='GET'){
      const f=files.get(path);
      res.setHeader('Content-Type',types[f.split('.').pop()]+'; charset=utf-8');
      return res.end(await readFile(new URL('../BEW/'+f,import.meta.url)));
    }
    if(path.startsWith('/api/')){
      if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host){res.writeHead(403);return res.end(JSON.stringify({error:'Nguồn yêu cầu không hợp lệ'}));}
      const chunks=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>102400){res.writeHead(413);return res.end();}chunks.push(chunk);}
      const response=await fetch(new URL(req.url,upstream),{method:req.method,redirect:'manual',signal:AbortSignal.timeout(15000),
        headers:{'Content-Type':'application/json','X-Session-Scope':'manager',...(req.headers.cookie?{Cookie:req.headers.cookie}:{})},
        body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)});
      res.writeHead(response.status,{'Content-Type':response.headers.get('content-type')||'application/json',
        ...(response.headers.getSetCookie().length?{'Set-Cookie':response.headers.getSetCookie()}:{})});
      return res.end(Buffer.from(await response.arrayBuffer()));
    }
    res.writeHead(404);res.end('Không tìm thấy trang');
  }catch{res.writeHead(502,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify({error:'Không kết nối được backend dùng chung. Hãy khởi động BEW trước.'}));}
});
server.listen(Number(process.env.SMW_PORT||4317),'127.0.0.1',()=>console.log('SMW: http://127.0.0.1:'+(process.env.SMW_PORT||4317)));
