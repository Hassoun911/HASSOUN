import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,writeFile,rm,readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createRuntime,openBindings,runTick} from './runtime.mjs';
import {aiBinding} from './ai.mjs';
import {openLocalDatabase} from './sqlite-d1.mjs';
import app from './worker.compiled.mjs';

const model='@cf/meta/llama-3.1-8b-instruct';
test('Workers AI adapter uses the fixed provider and unwraps model responses',async()=>{
  const account='a'.repeat(32),input={messages:[{role:'user',content:'Fixture timetable only'}]};
  let calls=0;
  const ai=aiBinding(account,'fake-key',async(u,o)=>{
    calls++;assert.equal(u.href,'https://api.cloudflare.com/client/v4/accounts/'+account+'/ai/run/'+model);
    assert.equal(o.redirect,'error');assert.equal(o.headers.Authorization,'Bearer fake-key');
    assert.deepEqual(JSON.parse(o.body),input);
    return Response.json({success:true,result:{response:'fixture'}});
  });
  assert.deepEqual(await ai.run(model,input),{response:'fixture'});
  await assert.rejects(ai.run('@cf/other/model',input),/Unsupported/);
  assert.equal(calls,1);
  const failing=aiBinding(account,'fake-key',async()=>new Response('never surface this body',{status:429}));
  await assert.rejects(failing.run(model,input),{message:'Workers AI request failed (HTTP 429)'});
});
test('real Worker serves staged smoke routes and rejects sends; live-mode gate fails closed',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'hassoun-runtime-')),path=join(dir,'config.json');
  try{
    const state=openLocalDatabase(join(dir,'app.db'));
    for(const name of (await readdir('migrations')).sort())if(name.endsWith('.sql'))state.db.exec(await readFile('migrations/'+name,'utf8'));
    state.db.close();
    await writeFile(path,JSON.stringify({PUBLIC_API_URL:'https://fixture.example.invalid',ALLOWED_WEB_ORIGIN:'https://hassoun.app',RESEND_API_KEY:'fake-key',EMAIL_FROM:'sender@example.invalid'}),{mode:0o600});
    const {db,env}=openBindings(dir,path);
    assert.equal(env.RESEND_API_KEY,undefined);
    const svc=createRuntime({app,env,publicApi:env.PUBLIC_API_URL});
    svc.server.listen(0,'127.0.0.1');
    await once(svc.server,'listening');
    const endpoint='http://127.0.0.1:'+svc.server.address().port;
    try{
      for(const [route,status] of [['/health',200],['/app/runtime',200],['/admin/me',401],['/email/subscribers/verify',405]]) assert.equal((await fetch(endpoint+route)).status,status,route);
      assert.equal((await fetch(endpoint+'/support/contact',{method:'POST',body:'{}'})).status,405);
      assert.equal((await (await fetch(endpoint+'/config')).json()).emailDeliveryConfigured,false);
    }finally{await svc.drain();db.close();}
    process.env.HASSOUN_LIVE='1';
    try {assert.throws(()=>openBindings(dir,path),/Live mode blocked; missing:.*ALEXA_ACCOUNT_LINK_CLIENT_SECRET.*GITHUB_SCHEDULE_TOKEN.*CF_AI_TOKEN/);}
    finally{delete process.env.HASSOUN_LIVE;}
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('tick waits for the Worker’s background jobs and reports failures',async()=>{
  let settled=false;
  await runTick({scheduled(c,e,ctx){ctx.waitUntil(Promise.resolve().then(()=>{settled=true;}));}},{},10);
  assert.equal(settled,true);
  await assert.rejects(runTick({scheduled(c,e,ctx){ctx.waitUntil(Promise.reject(Error('fixture')));}},{},10),/scheduled job failed/);
});
test('OVH validates the edge credential before accessing the app and strips it',async()=>{
  const secret='b'.repeat(64);
  let handled=0;
  const svc=createRuntime({app:{fetch(req){handled++;assert.equal(req.headers.has('x-hassoun-origin-auth'),false);return Response.json({ok:true});}},env:{},publicApi:'https://fixture.example.invalid',originKey:secret});
  svc.server.listen(0,'127.0.0.1');
  await once(svc.server,'listening');
  const target='http://127.0.0.1:'+svc.server.address().port;
  try{
    assert.equal((await fetch(target+'/health')).status,404);
    assert.equal((await fetch(target+'/health',{headers:{'x-hassoun-origin-auth':'c'.repeat(64)}})).status,404);
    assert.equal((await fetch(target+'/health',{headers:{'x-hassoun-origin-auth':secret,cookie:'sid=fixture'}})).status,405);
    assert.equal(handled,0);
    assert.equal((await fetch(target+'/health',{headers:{'x-hassoun-origin-auth':secret}})).status,200);
    assert.equal(handled,1);
  }finally{await svc.drain();}
});
