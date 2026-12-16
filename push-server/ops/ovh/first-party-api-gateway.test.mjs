import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer,request} from 'node:http';
import {once} from 'node:events';
import {privateFacade} from './first-party-api-gateway.mjs';
const key='a'.repeat(64);
async function run(fn){
 const calls=[];
 const dest=createServer(async(req,res)=>{
  const pieces=[];
  for await(const x of req)pieces.push(x);
  calls.push({url:req.url,method:req.method,headers:req.headers,body:Buffer.concat(pieces).toString()});
  res.writeHead(req.method==='OPTIONS'?204:201,{'access-control-allow-origin':'https://hassoun.app','set-cookie':['proof=a; Secure; HttpOnly','proof2=b; Secure; HttpOnly']});
  res.end(req.method==='OPTIONS'?'':'ok');
 });
 dest.listen(0,'127.0.0.1');await once(dest,'listening');
 const api=privateFacade({upstream:'http://127.0.0.1:'+dest.address().port,originKey:key,max:80});
 api.listen(0,'127.0.0.1');await once(api,'listening');
 const go=(method,path,headers={},body)=>new Promise((resolve,reject)=>{
  const r=request({host:'127.0.0.1',port:api.address().port,path,method,headers:{host:'api.hassoun.app',...headers}},res=>{
    const c=[];res.on('data',x=>c.push(x));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(c).toString()}));
  });
  r.on('error',reject);r.end(body);
 });
 try{await fn(go,calls);}finally{api.close();dest.close();}
}
test('POST carries bytes and auth exactly once; preserves status and both cookies',()=>run(async(go,calls)=>{
 const v=await go('POST','/oauth/alexa/token?mode=refresh',{authorization:'Bearer test-fixture','content-type':'application/x-www-form-urlencoded','x-hassoun-origin-auth':'test-fixture'},'grant_type=refresh_token&sample=x');
 assert.equal(v.status,201);assert.equal(v.headers['set-cookie'].length,2);
 assert.equal(calls.length,1);assert.equal(calls[0].url,'/oauth/alexa/token?mode=refresh');
 assert.equal(calls[0].body,'grant_type=refresh_token&sample=x');assert.equal(calls[0].headers.authorization,'Bearer test-fixture');assert.equal(calls[0].headers['x-hassoun-origin-auth'],key);
}));
test('keeps the public web preflight contract',()=>run(async(go,calls)=>{
 const v=await go('OPTIONS','/app/runtime',{origin:'https://hassoun.app','access-control-request-method':'POST'});
 assert.equal(v.status,204);assert.equal(v.headers['access-control-allow-origin'],'https://hassoun.app');
 assert.equal(calls[0].headers['access-control-request-method'],'POST');
}));
test('allows exact CRM and first-party browser origins on both preflight and response',()=>run(async(go,calls)=>{
 for(const origin of ['https://admin.hassoun.app','https://api.hassoun.app']){
  for(const method of ['OPTIONS','GET']){
   const v=await go(method,'/app/runtime',{origin});
   assert.equal(v.headers['access-control-allow-origin'],origin);
   assert.equal(v.headers.vary,'Origin');
  }
 }
 assert.equal(calls.length,4);
}));
test('blocks foreign and opaque origins before forwarding; no-origin clients get no CORS grant',()=>run(async(go,calls)=>{
 for(const origin of ['null','https://hassoun.app.invalid','http://admin.hassoun.app','https://www.hassoun.app']){
  const v=await go('POST','/oauth/alexa/token',{origin},'bad');
  assert.equal(v.status,403);
  assert.equal(v.headers['access-control-allow-origin'],undefined);
 }
 const v=await go('POST','/oauth/alexa/token',{},'client');
 assert.equal(v.status,201);
 assert.equal(v.headers['access-control-allow-origin'],undefined);
 assert.equal(calls.length,1);
}));
test('rejects wrong public host, migration-only routes, and oversized uploads without calling upstream',()=>run(async(go,calls)=>{
 assert.equal((await go('GET','/health',{host:'example.org'})).status,404);
 assert.equal((await go('HEAD','/_hassoun_d1_transfer_final')).status,404);
 assert.equal((await go('POST','/upload',{'content-length':'81'},'x'.repeat(81))).status,413);
 assert.equal(calls.length,0);
}));
