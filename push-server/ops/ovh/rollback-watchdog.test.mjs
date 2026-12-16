import {test} from 'node:test';
import {equal,rejects,throws} from 'node:assert/strict';
import {cloudflareClient,guardedLease,isDisarm} from './rollback-watchdog.mjs';
const startedAt='2026-12-16T19:48:00Z',deadline='2026-12-16T20:30:00Z', now=Date.parse('2026-12-16T19:49:00Z');
const valid={target:'hassoun',schema:1,startedAt,deadline,ticket:'a'.repeat(32),ovhWriteInterlock:'no-destination-writes-until-watchdog-ended'};
test('reject stale, wrong interlock or long lease',()=>{
 for(const x of [{...valid,deadline:startedAt},{...valid,deadline:'2026-12-16T20:35:00Z'},{...valid,ovhWriteInterlock:''},{...valid,ticket:'no'}])throws(()=>guardedLease(x,now));
 equal(guardedLease(valid,now).ticket,valid.ticket);
});
test('disarm only in the exact quiet lease and before deadline',()=>{
 const lease=guardedLease(valid,now),msg={schema:1,target:'hassoun',ticket:lease.ticket,status:'ovh-verified-readonly-no-writes',verifiedAt:startedAt};
 equal(isDisarm(msg,lease,now),true);
 equal(isDisarm({...msg,ticket:'b'.repeat(32)},lease,now),false);
 equal(isDisarm(msg,lease,Date.parse(deadline)),false);
 equal(isDisarm({...msg,verifiedAt:deadline},lease,now),false);
});
test('only known Cloudflare restore operations are callable',async()=>{
 let called=0;
 const request=cloudflareClient('fake-test-credential',async (url,opts)=>{called++;equal(new URL(url).pathname.endsWith('/deployments'),true);equal(opts.method,'GET');return Response.json({success:true,result:{deployments:[]}})});
 await rejects(request('PUT','deployments'));await rejects(request('GET','secrets'));
 await request('GET','deployments');equal(called,1);
});
