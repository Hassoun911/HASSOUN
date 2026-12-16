import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
const [file,mode,worker]=process.argv.slice(2);
const key=readFileSync(0,'utf8').trim();
assert.match(key,/^[a-f0-9]{64}$/);
const original='https://wopt-prayer-push.wopt-windsor.workers.dev';
const realFetch=globalThis.fetch;
const runtime=readFileSync(file,'utf8').replace(/^import Constants from .*;$/m,'const Constants={expoConfig:{extra:{}}};')
.replace(/^import \{ Platform \} from .*;$/m,'const Platform={OS:__PLATFORM__};');
for(const platform of ['android','ios']){
  let calls=0,leg;
  globalThis.fetch=async(input,options)=>{
    const u=new URL(String(input));
    assert.equal(u.origin,original);
    assert.equal(u.pathname,'/app/runtime');
    assert.equal(new Headers(options.headers).get('accept'),'application/json');
    const headers=new Headers(options.headers);
    headers.set(mode==='edge'?'x-hassoun-canary-auth':'x-hassoun-origin-auth',key);
    const result=await realFetch(new URL(u.pathname+u.search,worker),{...options,headers});
    calls++;leg={status:result.status,marker:result.headers.get('x-hassoun-client-fixture')};
    return result;
  };
  const src=stripTypeScriptTypes(runtime.replace('__PLATFORM__',JSON.stringify(platform)));
  const m=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
  const result=await m.loadHassounRuntimeConfig();
  assert.equal(calls,1);
  assert.deepEqual(leg,{status:200,marker:'ovh-native-contract-928a49b'});
  assert.equal(result.minimumVersion,platform==='android'?'1.0.41':'1.0.42');
  assert.equal(result.quranEnabled,false);
  assert.equal(result.systemBanner.title,'Hassoun staging only');
  console.log('PASS '+platform+' native source parsed marked OVH data over '+mode+' HTTPS without fallback');
}
globalThis.fetch=realFetch;
const headers={'x-hassoun-canary-auth':key};
if(mode==='edge'){
  assert.equal((await realFetch(worker+'/app/runtime')).status,404);
  assert.equal((await realFetch(worker+'/admin/me',{headers})).status,401);
  assert.equal((await realFetch(worker+'/subscriptions/expo',{method:'POST',headers,body:'{}'})).status,404);
  console.log('PASS staging edge denies unsigned calls and subscription writes');
}
