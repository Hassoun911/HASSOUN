import {test} from 'node:test';
import {deepEqual,rejects,equal} from 'node:assert/strict';
import {execute,ORIGINAL,FREEZE} from './source-handoff.mjs';
const now=1786000000000, m=60000;
function f(mode='pause-cron'){
 let sched=mode==='pause-cron'?[{cron:'* * * * *'}]:[];
 const mut=[];
 const lease={ownerWindowConfirmed:true,approvedAfter:mode==='pause-cron'?now-m:now-31*m,deadline:mode==='pause-cron'?now+45*m:now+10*m,verifiedCronPauseAt:now-30*m};
 const api=async(method,path,args)=>{
   if(method!=='GET')mut.push([method,path,args]);
   if(method==='PUT'){sched=args;return[];}
   if(method==='POST')return args;
   if(path==='deployments')return {deployments:[{versions:[{version_id:ORIGINAL,percentage:100}]}]};
   if(path==='subdomain')return {enabled:true,previews_enabled:false};
   return sched;
 };
 return {mut,options:{api,lease,now,mode,healthy:async()=>true,verifyRollback:async()=>true,verifyDrain:async()=>true,safePublicGate:async()=>true}};
}
test('armed cron-only pause does not change public routing',async()=>{const a=f();equal((await execute(a.options)).outcome,'CRON_PAUSE_VERIFIED');deepEqual(a.mut,[['PUT','schedules',[]]]);});
test('refuse unconfirmed window or unarmed fallback',async()=>{const a=f();await rejects(execute({...a.options,lease:{...a.options.lease,ownerWindowConfirmed:false}}));await rejects(execute({...a.options,verifyRollback:async()=>false}));deepEqual(a.mut,[]);});
test('freeze only if 30-minute grace, independent drain, and receipt guard all pass',async()=>{const a=f('freeze-source');await rejects(execute({...a.options,lease:{...a.options.lease,verifiedCronPauseAt:now-29*m}}));await rejects(execute({...a.options,verifyDrain:async()=>false}));await rejects(execute({...a.options,safePublicGate:async()=>false}));deepEqual(a.mut,[]);equal((await execute(a.options)).outcome,'FREEZE_DEPLOYED');equal(a.mut[0][2].versions[0].version_id,FREEZE);});
