/** An OVH-only first-party facade; never redirects an API write or retries a request. */
import http from 'node:http';
import {readFileSync,statSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const hop=new Set(['connection','keep-alive','proxy-authenticate','proxy-authorization','proxy-connection','te','trailer','transfer-encoding','upgrade']);
const hidden=new Set(['host','forwarded','x-forwarded-host','x-forwarded-proto','x-forwarded-for','x-real-ip','x-hassoun-origin-auth','cf-connecting-ip','true-client-ip','expect']);
const host='api.hassoun.app';
const auth='x-hassoun-origin-auth';
const allowed=new Set(['GET','HEAD','OPTIONS','POST','PUT','PATCH','DELETE']);
const webOrigins=new Set(['https://hassoun.app','https://admin.hassoun.app','https://api.hassoun.app']);
function no(res,status){if(!res.headersSent)res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({ok:false}));}
export function privateFacade({upstream,originKey,max=16*1024*1024,timeout=120000}){
 if(!/^[a-f0-9]{64}$/.test(originKey))throw Error('Invalid protected-origin key');
 const dest=new URL(upstream);
 if(dest.protocol!=='http:'||dest.username||dest.password||dest.pathname!=='/'||dest.search||dest.hash)throw Error('Invalid private HTTPS edge backend configuration');
 const server=http.createServer({headersTimeout:8000,requestTimeout:35000,maxHeaderSize:16*1024},(req,res)=>{
  if(!allowed.has(req.method))return no(res,405);
  if(req.headers.host!==host||!req.url?.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\'))return no(res,404);
  const url=new URL(req.url,'https://'+host);
  if(url.hostname!==host||/^\/_hassoun_/i.test(url.pathname))return no(res,404);
  const origin=req.headers.origin;
  if(origin!==undefined&&!webOrigins.has(origin))return no(res,403);
  const length=req.headers['content-length'];
  if(length!==undefined&&(!/^\d+$/.test(length)||Number(length)>max))return no(res,413);
  const extra=new Set(String(req.headers.connection??'').toLowerCase().split(',').map(s=>s.trim()).filter(Boolean));
  const heads={};
  for(const [k,v] of Object.entries(req.headers))if(!hidden.has(k)&&!hop.has(k)&&!extra.has(k))heads[k]=v;
  heads[auth]=originKey;
  const p=http.request(dest,{method:req.method,path:url.pathname+url.search,headers:heads},prox=>{
   const connection=new Set(String(prox.headers.connection??'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean));
   const responseHeaders=Object.fromEntries(Object.entries(prox.headers).filter(([k])=>!hop.has(k)&&!connection.has(k)&&k!==auth));
   delete responseHeaders['access-control-allow-origin'];
   const vary=String(responseHeaders.vary??'').split(',').map(x=>x.trim()).filter(Boolean);
   if(!vary.some(x=>x==='*'||x.toLowerCase()==='origin'))vary.push('Origin');
   responseHeaders.vary=vary.join(', ');
   if(origin!==undefined)responseHeaders['access-control-allow-origin']=origin;
   res.writeHead(prox.statusCode??502,responseHeaders);
   prox.pipe(res);
  });
  p.setTimeout(timeout,()=>p.destroy(new Error('Protected origin timeout')));
  p.on('error',()=>{if(!res.headersSent)no(res,502);else res.destroy();});
  req.on('aborted',()=>p.destroy());
  res.on('close',()=>{if(!res.writableEnded)p.destroy();});
  // No retry on upstream interruption: a request could already have committed.
  let lengthSeen=0,rejected=false;
  req.on('data',chunk=>{
   if(rejected)return;
   lengthSeen+=chunk.length;
   if(lengthSeen>max){rejected=true;no(res,413);p.destroy();return;}
   if(!p.write(chunk))req.pause();
  });
  p.on('drain',()=>req.resume());
  req.on('end',()=>{if(!p.destroyed)p.end();});
  req.on('error',()=>p.destroy());
 });
 server.on('checkContinue',(_req,res)=>no(res,417));
 return server;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const keyFile='/origin.key';
 if((statSync(keyFile).mode&0o077)!==0)throw Error('Key must be private');
 const gateway=privateFacade({upstream:'http://hassoun-final-writable:8765',originKey:readFileSync(keyFile,'utf8').trim()});
 gateway.listen(8080,'0.0.0.0',()=>console.log('First-party gateway ready'));
}
