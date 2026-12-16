import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {originGate} from './edge-canary.mjs';
const prefix='/__hassoun-api-rehearsal-29fc78d3';
const protectedFixture=originGate(req=> {
 const url=new URL(req.url);
 const headers={'cache-control':'no-store','x-hassoun-rehearsal':'ovh-29fc78d3'};
 if(req.method==='OPTIONS'){
   if(req.headers.get('origin')!=='https://admin.hassoun.app')return new Response(null,{status:403,headers});
   return new Response(null,{status:204,headers:{...headers,'access-control-allow-origin':'https://admin.hassoun.app','access-control-allow-methods':'GET, OPTIONS','access-control-allow-headers':'content-type','vary':'Origin'}});
 }
 const status=url.pathname==='/admin/me'?401:200;
 return Response.json({synthetic:true,ok:status===200,check:url.searchParams.get('check')},{status,headers});
},readFileSync('/canary/key','utf8').trim());
const server=createServer(async(req,res)=>{
 try{
  if(!req.url?.startsWith(prefix+'/')){res.writeHead(404).end();return;}
  const target='http://fixture.invalid'+req.url.slice(prefix.length);
  const resp=await protectedFixture(new Request(target,{method:req.method,headers:req.headers}));
  res.writeHead(resp.status,Object.fromEntries(resp.headers));
  res.end(Buffer.from(await resp.arrayBuffer()));
 }catch{res.writeHead(500).end();}
});
server.requestTimeout=15000;
server.headersTimeout=10000;
server.listen(8766,'0.0.0.0');
setTimeout(()=>{server.closeAllConnections();server.close();},1200000).unref();
