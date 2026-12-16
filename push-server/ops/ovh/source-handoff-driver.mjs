// github-only live driver for an explicitly verified maintenance-window phase.
import {readFileSync} from 'node:fs';
import {execute} from './source-handoff.mjs';
const root='https://api.cloudflare.com/client/v4/accounts/f883431754898c8aaf1d551a33e7641d';
const apiPath='/workers/scripts/wopt-prayer-push';
const dbPath='/d1/database/332361c8-4df0-4f65-8863-552ce8d50fab/query';
const canonical='https://wopt-prayer-push.wopt-windsor.workers.dev';
const project='https://api.github.com/repos/Hassoun911/HASSOUN';
const must=(x,msg)=>{if(!x)throw Error(msg);};
const req=(url,opts={})=>fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(12000)});
function validSha(x){return typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);}
function validRun(x){return Number.isSafeInteger(x)&&x>0;}
async function gh(path){
 const r=await req(project+path,{headers:{Authorization:'Bearer '+process.env.GITHUB_TOKEN,Accept:'application/vnd.github+json'}});
 if(!r.ok)throw Error('GitHub readiness HTTP '+r.status);
 return r.json();
}
async function cf(method,path,payload){
 const r=await req(root+path,{method,headers:{Authorization:'Bearer '+process.env.CLOUDFLARE_API_TOKEN,'content-type':'application/json'},body:payload===undefined?undefined:JSON.stringify(payload)});
 if(!r.ok)throw Error('Cloudflare verification HTTP '+r.status);
 const j=await r.json();if(!j.success)throw Error('Cloudflare did not confirm phase');return j.result;
}
const m=JSON.parse(readFileSync('ops/ovh/source-handoff.phase.json','utf8'));
must(process.env.GITHUB_REPOSITORY==='Hassoun911/HASSOUN'&&process.env.GITHUB_REF==='refs/heads/ovh-d1-final-export'&&process.env.GITHUB_RUN_ATTEMPT==='1','Wrong source workflow context');
must(m.schema===1&&m.ownerWindowConfirmed===true&&m.target==='hassoun'&&validRun(m.watchdogRun)&&validSha(m.watchdogSha)&&/^[a-f0-9]{32}$/.test(m.ticket),'Incomplete approved source marker');
const armed=JSON.parse(readFileSync('ops/ovh/source-rollback.lease.json','utf8'));
const start=Date.parse(armed.startedAt), end=Date.parse(armed.deadline);
must(armed.ticket===m.ticket&&armed.target==='hassoun'&&armed.ovhWriteInterlock==='no-destination-writes-until-watchdog-ended'&&
 Number.isFinite(start)&&Number.isFinite(end)&&end-start<=45*60000,'Watchdog lease is not the chosen maintenance window');
async function verifyRollback(){
 const [run,jobs]=await Promise.all([gh('/actions/runs/'+m.watchdogRun),gh('/actions/runs/'+m.watchdogRun+'/jobs')]);
 return run.status==='in_progress'&&run.head_sha===m.watchdogSha&&run.head_branch==='ovh-d1-final-export'&&
  run.path==='.github/workflows/ovh-source-watchdog.yml'&&run.run_attempt===1&&
  jobs.jobs?.some(j=>j.status==='in_progress'&&j.steps?.some(s=>s.name==='Run offline rollback tests'&&s.conclusion==='success')&&
   j.steps.some(s=>s.name==='Wait for the verified no-write disarm or restore original service at deadline'&&s.status==='in_progress'));
}
async function pauseCompletedAt(){
 if(m.mode!=='freeze-source')return null;
 must(validRun(m.cronPauseRun)&&validSha(m.cronPauseSha),'No verified cron-only pause run');
 const [run,jobs]=await Promise.all([gh('/actions/runs/'+m.cronPauseRun),gh('/actions/runs/'+m.cronPauseRun+'/jobs')]);
 must(run.conclusion==='success'&&run.head_sha===m.cronPauseSha&&run.head_branch==='ovh-d1-final-export'&&run.path==='.github/workflows/ovh-source-handoff.yml'&&run.run_attempt===1,'Cron pause run did not complete successfully');
 const c=await req(project+'/contents/push-server/ops/ovh/source-handoff.phase.json?ref='+m.cronPauseSha,{headers:{Authorization:'Bearer '+process.env.GITHUB_TOKEN,Accept:'application/vnd.github.raw+json'}});
 must(c.ok,'Could not verify cron pause phase identity');
 const v=await c.json();must(v.mode==='pause-cron'&&v.ticket===m.ticket,'Cron pause was not from this lease');
 const s=jobs.jobs?.flatMap(j=>j.steps??[]).find(x=>x.name==='Run the authorized phase'&&x.conclusion==='success');
 const t=Date.parse(s?.completed_at);must(Number.isFinite(t),'Cloudflare cron pause completion is unverified');
 return t;
}
const healthy=async()=>{
 const r=await req(canonical+'/health');return r.status===200&&!r.headers.has('X-Hassoun-Cutover')&&(await r.json()).service==='wopt-prayer-push';
};
const verifyDrain=async()=>{
 const sql=`SELECT (SELECT COUNT(*) FROM deliveries WHERE status='pending' AND
 (datetime(created_at) IS NULL OR datetime(created_at)>=datetime('now','-24 hours'))) AS a,
 (SELECT COUNT(*) FROM email_outbox WHERE status='sending' AND
 (datetime(updated_at) IS NULL OR datetime(updated_at)>=datetime('now','-24 hours'))) AS b,
 (SELECT COUNT(*) FROM push_campaigns WHERE status='sending') AS c,
 (SELECT COUNT(*) FROM email_campaigns WHERE status='sending') AS d`;
 const r=(await cf('POST',dbPath,{sql}))?.[0];
 const v=r?.results?.[0];return r?.success&&v&&Object.keys(v).length===4&&Object.values(v).every(n=>n===0);
};
const safePublicGate=async()=>{
 if(!validSha(m.latestExportSha)||!validRun(m.latestExportRun))return false;
 const exportRun=await gh('/actions/runs/'+m.latestExportRun);
 if(exportRun.status!=='in_progress'||exportRun.head_sha!==m.latestExportSha||exportRun.path!=='.github/workflows/ovh-d1-final-export.yml'||exportRun.head_branch!=='ovh-d1-final-export'||exportRun.run_attempt!==1)return false;
 return (await req('https://api-origin.hassoun.app/_hassoun_d1_transfer_final',{method:'HEAD'})).status===204;
};
const v=await execute({api:(method,path,payload)=>cf(method,apiPath+'/'+path,payload),healthy,verifyRollback,verifyDrain,safePublicGate,mode:m.mode,
 lease:{ownerWindowConfirmed:true,approvedAfter:start,deadline:end,verifiedCronPauseAt:await pauseCompletedAt()}});
console.log(v.outcome);
