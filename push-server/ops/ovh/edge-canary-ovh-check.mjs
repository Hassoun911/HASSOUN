import {randomBytes} from 'node:crypto';
import {strict as a} from 'node:assert';
import {makeCanary,originGate} from './edge-canary.mjs';
const port=Number(process.argv[2]||8765);
const env={CANARY_ACCESS_KEY:randomBytes(32).toString('hex'),CANARY_ORIGIN_KEY:randomBytes(32).toString('hex'),CANARY_HTTPS_ORIGIN:'https://origin.example'};
const gate=originGate(req=>{
  const url=new URL(req.url);
  return fetch('http://127.0.0.1:'+port+url.pathname+url.search,{method:req.method,headers:req.headers,redirect:'manual'});
},env.CANARY_ORIGIN_KEY);
const edge=makeCanary((u,o)=>gate(new Request(u,o)));
const call=(path,options={})=>edge.fetch(new Request('https://canary.example'+path,{...options,headers:{'x-hassoun-canary-auth':env.CANARY_ACCESS_KEY,...options.headers}}),env);
for(const [path,status] of [['/health?source=canary%2Fovh',200],['/app/runtime',200],['/admin/me',401]]){
 const r=await call(path);a.equal(r.status,status,path);a.equal(r.headers.get('cache-control'),'no-store');a.match(r.headers.get('content-type')||'',/application\/json/);
}
a.equal((await call('/support/contact',{method:'POST'})).status,404);
a.equal((await gate(new Request('https://origin.example/health'))).status,404);
console.log('PASS: OVH synthetic preview, protected bridge, signed-out CRM, no writes');
