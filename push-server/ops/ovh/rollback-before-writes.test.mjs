import {test} from 'node:test';
import {deepEqual,rejects} from 'node:assert/strict';
import {rollback} from './rollback-before-writes.mjs';
const old='cdf60824-88ab-4484-8aa6-8ad5c574eb4d', fr='0c422962-14d9-4233-a35f-169fff31edf5', ro='53b8528e-4356-40d7-8e22-3d40f08336ec', wr='410e08bd-c2d6-4d78-9563-dc9c76962f00';
const startedAt=1786000000000,deadline=startedAt+20000, lease={beforeAnyOvhWrite:true,startedAt,deadline}, now=deadline+500;
function fixture(ids=[ro,fr],cron=[],healthy=true) {
 const dp=(id,time,annotations)=>({created_on:new Date(time).toISOString(),versions:[{version_id:id,percentage:100}],annotations});
 const d=[...ids.map((id,i)=>dp(id,startedAt+10-i)),dp(old,startedAt-500)];
 const calls=[];
 const api=async(method,path,v)=>{
   if(method==='GET')return path==='deployments'?{deployments:d}:cron;
   calls.push(method+' '+path);
   if(method==='POST'){deepEqual(v.versions,[{version_id:old,percentage:100}]);d.unshift(dp(old,now,v.annotations));}
   if(method==='PUT'){deepEqual(v,[{cron:'* * * * *'}]);cron=v;}
 };
 return {api,calls,h:async()=>healthy};
}
test('read-only lease recovers deployment and cron, then verifies',async()=>{const a=fixture();await rollback(a.api,a.h,lease,now);deepEqual(a.calls,['POST deployments','PUT schedules']);});
test('no mutations for recent writable release even when newest release is read-only',async()=>{const a=fixture([ro,wr,fr]);await rejects(rollback(a.api,a.h,lease,now));deepEqual(a.calls,[]);});
test('no mutations for lease before deadline, after rollback window, or after writes',async()=>{const a=fixture();for(const [l,t] of [[lease,startedAt],[lease,deadline+300000],[{...lease,beforeAnyOvhWrite:false},now]])await rejects(rollback(a.api,a.h,l,t));deepEqual(a.calls,[]);});
test('never turn cron back on until original release is healthy',async()=>{const a=fixture([fr],[],false);await rejects(rollback(a.api,a.h,lease,now));deepEqual(a.calls,['POST deployments']);});
test('reject unexpected cron without touching anything',async()=>{const a=fixture([fr],[{cron:'0 * * * *'}]);await rejects(rollback(a.api,a.h,lease,now));deepEqual(a.calls,[]);});
test('retry after already-restored rollback is a no-op',async()=>{const a=fixture();await rollback(a.api,a.h,lease,now);await rollback(a.api,a.h,lease,now);deepEqual(a.calls,['POST deployments','PUT schedules']);});
