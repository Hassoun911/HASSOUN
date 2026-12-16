/** Source operations are inert unless a separately verified maintenance lease is supplied. */
export const ORIGINAL='cdf60824-88ab-4484-8aa6-8ad5c574eb4d';
export const FREEZE='0c422962-14d9-4233-a35f-169fff31edf5';
export const EXPECTED_CRON='* * * * *';
const minute=60000;
const mandatoryDrain=30*minute; // 15m documented max propagation plus 15m max cron invocation.
const assert=(check,error)=>{if(!check)throw Error(error);};
const isOriginal=x=>x?.versions?.length===1&&x.versions[0].version_id===ORIGINAL&&x.versions[0].percentage===100;
async function checkBase(api,healthy){
  const [dep,sched,sub]=await Promise.all([api('GET','deployments'),api('GET','schedules'),api('GET','subdomain')]);
  assert(isOriginal(dep.deployments?.[0]),'Source is not the exact original version');
  assert(sub.enabled===true&&sub.previews_enabled===false,'Unexpected public Worker entry points');
  assert(await healthy(),'Original public API is not healthy');
  const s=Array.isArray(sched)?sched:sched.schedules;
  assert(Array.isArray(s),'Unexpected scheduler format');
  return s;
}
export async function execute({api,healthy,verifyRollback,verifyDrain,safePublicGate,mode,lease,now=Date.now()}){
  assert(mode==='pause-cron'||mode==='freeze-source','Unknown source operation');
  assert(lease?.ownerWindowConfirmed===true&&Number.isFinite(lease?.approvedAfter)&&Number.isFinite(lease?.deadline)&&
    now>=lease.approvedAfter&&now<lease.deadline-3*minute,'No confirmed live window');
  assert(await verifyRollback(lease),'Independent rollback watchdog is not armed');
  const s=await checkBase(api,healthy);
  if(mode==='pause-cron'){
    assert(now<=lease.deadline-mandatoryDrain-9*minute,'Not enough time for drain plus bounded transfer');
    assert(s.length===1&&s[0].cron===EXPECTED_CRON,'Source scheduler differs from expected');
    await api('PUT','schedules',[]);
    const after=await api('GET','schedules');
    assert((Array.isArray(after)?after:after.schedules)?.length===0,'Cloudflare did not confirm cron removal');
    assert(await healthy(),'Public API stopped responding during cron-only pause');
    return {outcome:'CRON_PAUSE_VERIFIED',newPublicOutage:false};
  }
  assert(s.length===0,'Source scheduler is still active');
  assert(Number.isFinite(lease.verifiedCronPauseAt)&&lease.verifiedCronPauseAt>=lease.approvedAfter&&
    now>=lease.verifiedCronPauseAt+mandatoryDrain,'Source grace period has not fully elapsed');
  assert(await verifyDrain(lease),'Provider or source claims are not reconciled');
  assert(await safePublicGate(lease),'Encrypted receipt target or recovery is not ready');
  const rs=await api('POST','deployments',{strategy:'percentage',versions:[{version_id:FREEZE,percentage:100}],
    annotations:{'workers/message':'Hassoun guarded final data copy'}});
  assert(rs?.versions?.length===1&&rs.versions[0]?.version_id===FREEZE&&rs.versions[0]?.percentage===100,'Freeze not confirmed by Cloudflare');
  return {outcome:'FREEZE_DEPLOYED',verifyAtCanonicalBeforeExport:true};
}
