import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {makeCanary,originGate} from './edge-canary.mjs';
const env={CANARY_ACCESS_KEY:'a'.repeat(64),CANARY_ORIGIN_KEY:'b'.repeat(64),CANARY_HTTPS_ORIGIN:'https://origin.example'};
const req=(path,opts={})=>new Request('https://canary.example'+path,{...opts,headers:{'x-hassoun-canary-auth':env.CANARY_ACCESS_KEY,...opts.headers}});
test('cutover canary passes only selected read routes and never forwards client credentials',async()=>{
 const gate=originGate(r=>{
  a.equal(r.headers.has('x-hassoun-origin-auth'),false);
  a.equal(r.headers.has('x-hassoun-canary-auth'),false);
  a.equal(new URL(r.url).search,'?v=a%2Fb');
  return new Response('synthetic',{status:new URL(r.url).pathname==='/admin/me'?401:200});
 },env.CANARY_ORIGIN_KEY);
 let calls=0;
 const edge=makeCanary((u,o)=>{calls++;a.equal(u.origin,env.CANARY_HTTPS_ORIGIN);a.equal(o.redirect,'manual');a.equal(o.cache,'no-store');return gate(new Request(u,o));});
 for(const path of ['/health','/app/runtime','/admin/me'])a.equal((await edge.fetch(req(path+'?v=a%2Fb'),env)).status,path==='/admin/me'?401:200);
 for(const request of [req('/admin/login',{method:'POST'}),req('/verify'),req('/health',{headers:{cookie:'no'}}),req('/health',{headers:{authorization:'no'}}),new Request('https://canary.example/health')])a.equal((await edge.fetch(request,env)).status,404);
 a.equal((await gate(new Request('https://origin.example/health'))).status,404);
 a.equal((await gate(new Request('https://origin.example/verify',{headers:{'x-hassoun-origin-auth':env.CANARY_ORIGIN_KEY}}))).status,405);
 a.equal(calls,3);
});
test('invalid origin, transport failure, and redirects fail closed',async()=>{
 const edge=makeCanary(()=>new Response(null,{status:307,headers:{location:'https://elsewhere.example'}}));
 a.equal((await edge.fetch(req('/health'),env)).status,502);
 a.equal((await edge.fetch(req('/health'),{...env,CANARY_HTTPS_ORIGIN:'http://origin.example'})).status,503);
 a.equal((await edge.fetch(req('/health'),{...env,CANARY_ORIGIN_KEY:env.CANARY_ACCESS_KEY})).status,503);
 a.equal((await makeCanary(()=>{throw Error('network');}).fetch(req('/health'),env)).status,502);
});
