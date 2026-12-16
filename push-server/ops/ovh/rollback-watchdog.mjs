/** Time-bounded cutover fallback. Import is inert; never runs without a dated OVH no-write lease. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {rollback} from './rollback-before-writes.mjs';

const root='https://api.cloudflare.com/client/v4/accounts/f883431754898c8aaf1d551a33e7641d/workers/scripts/wopt-prayer-push';
const legacy='https://wopt-prayer-push.wopt-windsor.workers.dev/health';
const methods={deployments:new Set(['GET','POST']),schedules:new Set(['GET','PUT'])};
export function cloudflareClient(token,send=fetch){
  assert(typeof token==='string'&&token.length&&token.length<4096,'Missing credential');
  return async(method,path,payload)=>{
    assert(methods[path]?.has(method),'Operation not in guarded rollback allowlist');
    const r=await send(root+'/'+path,{method,redirect:'error',signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:payload===undefined?undefined:JSON.stringify(payload)});
    if(!r.ok)throw Error('Cloudflare rollback '+method+' '+path+' HTTP '+r.status);
    const j=await r.json();if(j.success!==true||!j.result)throw Error('Cloudflare did not confirm '+path);
    return j.result;
  };
}
export function guardedLease(v,now=Date.now()){
  assert.equal(v.schema,1);assert.equal(v.target,'hassoun');
  assert.match(v.ticket,/^[a-f0-9]{32}$/);
  assert.equal(v.ovhWriteInterlock,'no-destination-writes-until-watchdog-ended');
  assert.match(v.startedAt,/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  assert.match(v.deadline,/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  const startedAt=Date.parse(v.startedAt),deadline=Date.parse(v.deadline);
  assert(Number.isFinite(startedAt)&&Number.isFinite(deadline));
  assert(deadline-startedAt>=2*60*1000&&deadline-startedAt<=45*60*1000,'Invalid rollback lease duration');
  assert(startedAt-now<=120000&&deadline-now>0&&deadline-now<=47*60*1000,'Stale or unschedulable rollback lease');
  return {beforeAnyOvhWrite:true,startedAt,deadline,ticket:v.ticket};
}
export function isDisarm(v,lease,now){
  const ts=Date.parse(v?.verifiedAt);
  return v?.schema===1&&v.ticket===lease.ticket&&v.target==='hassoun'&&
    v.status==='ovh-verified-readonly-no-writes'&&Number.isFinite(ts)&&
    ts>=lease.startedAt&&ts<=now&&now<lease.deadline;
}
async function disarm(lease){
  try{
    const r=await fetch('https://api.github.com/repos/Hassoun911/HASSOUN/contents/push-server/ops/ovh/source-rollback.disarm.json?ref=ovh-d1-final-export',{
      headers:{Authorization:'Bearer '+process.env.GITHUB_TOKEN,Accept:'application/vnd.github.raw+json','Cache-Control':'no-cache'},
      signal:AbortSignal.timeout(6000),redirect:'error',
    });
    return r.ok&&isDisarm(await r.json(),lease,Date.now());
  }catch{return false;}
}
async function checkHealth(){
  for(let n=0;n<6;n++){
    try{
      const h=await fetch(legacy,{redirect:'error',signal:AbortSignal.timeout(8000)});
      if(h.status===200&&!h.headers.has('X-Hassoun-Cutover')&&(await h.json()).service==='wopt-prayer-push')return true;
    }catch{}
    await sleep(2000);
  }
  return false;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    if(process.argv.length!==3||process.argv[2]!=='ops/ovh/source-rollback.lease.json')throw Error('No rollback lease');
    if(process.env.GITHUB_REPOSITORY!=='Hassoun911/HASSOUN'||process.env.GITHUB_REF!=='refs/heads/ovh-d1-final-export'||process.env.GITHUB_RUN_ATTEMPT!=='1')throw Error('Wrong rollback workflow context');
    const lease=guardedLease(JSON.parse(readFileSync(process.argv[2],'utf8')));
    const api=cloudflareClient(process.env.CLOUDFLARE_API_TOKEN);
    const before=(await api('GET','deployments')).deployments?.[0]?.versions;
    if(before?.length!==1||before[0].version_id!=='cdf60824-88ab-4484-8aa6-8ad5c574eb4d'||before[0].percentage!==100)throw Error('Could not arm while the exact original deployment is running');
    console.log('PASS rollback watchdog armed with a bounded lease');
    let stopped=false;
    while(Date.now()<lease.deadline){
      if(await disarm(lease)){stopped=true;break;}
      await sleep(Math.min(8000,Math.max(0,lease.deadline-Date.now())));
    }
    if(stopped)console.log('PASS watchdog disarmed before any OVH writes');
    else console.log(await rollback(api,checkHealth,lease));
  }catch(error){console.error(error.message);process.exitCode=1;}
}
