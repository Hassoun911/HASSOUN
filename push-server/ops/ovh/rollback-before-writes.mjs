import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const original='cdf60824-88ab-4484-8aa6-8ad5c574eb4d';
const freeze='0c422962-14d9-4233-a35f-169fff31edf5';
const ro='53b8528e-4356-40d7-8e22-3d40f08336ec';
const cron='* * * * *';
const eligible=new Set([freeze,ro]);
const check=(v,m)=>{if(!v)throw Error(m);};
export async function rollback(api,checkHealth,lease,now=Date.now()){
  check(lease?.beforeAnyOvhWrite===true,'No automatic rollback after any OVH write');
  check(Number.isFinite(lease?.startedAt)&&Number.isFinite(lease?.deadline)&&
    lease.deadline>lease.startedAt&&lease.deadline-lease.startedAt<=45*60*1000&&now>=lease.deadline&&now<lease.deadline+5*60*1000,'Expired or invalid rollback lease');
  async function state(){
    const d=(await api('GET','deployments')).deployments;
    check(Array.isArray(d)&&d.length>0,'No deployment data');
    const since=d.filter(x=>Date.parse(x.created_on)>=lease.startedAt);
    check(d.some(x=>Date.parse(x.created_on)<lease.startedAt),'Could not verify the full deployment history of this cutover');
    if(since.length===0)check(d[0].versions?.[0]?.version_id===original,'Unexpected pre-lease source');
    check(since.every(x=>x.versions?.length===1&&x.versions[0].percentage===100
      &&(eligible.has(x.versions[0].version_id)||(x.versions[0].version_id===original
      && x.annotations?.['workers/message']==='hassoun guarded before-write recovery'))),'Unrecognized deployment during guard; do not rollback automatically');
    check(d[0].versions.length===1&&d[0].versions[0].percentage===100,'Traffic split detected');
    return d[0].versions[0].version_id;
  }
  const initial=await state();
  check(initial===original||eligible.has(initial),'Not a guarded Hassoun version');
  const c=await api('GET','schedules');
  const s=Array.isArray(c)?c:c?.schedules;
  check(Array.isArray(s)&&(s.length===0||(s.length===1&&s[0].cron===cron)),'Foreign scheduler state');
  if(initial!==original)await api('POST','deployments',{strategy:'percentage',versions:[{version_id:original,percentage:100}],annotations:{'workers/message':'hassoun guarded before-write recovery'}});
  check(await state()===original,'Original release not verified; do not enable scheduling');
  check(await checkHealth(),'Original release unhealthy; do not enable scheduling');
  if(s.length===0)await api('PUT','schedules',[{cron}]);
  const finished=await api('GET','schedules');
  const final=Array.isArray(finished)?finished:finished?.schedules;
  check(final?.length===1&&final[0].cron===cron,'Original cron not verified');
  return 'PASS original Cloudflare version, API health, and single cron restored';
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
  console.error('Import only: requires a separately verified cutover lease and authenticated API driver.');
  process.exitCode=2;
}
