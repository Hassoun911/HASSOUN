/** Does not change traffic or scheduling. Refuses to export unless freeze and drain are established. */
import { createCipheriv,createPublicKey,diffieHellman,generateKeyPairSync,hkdfSync,randomBytes,createHash } from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,statSync} from 'node:fs';
import {join} from 'node:path';

const api='https://api.cloudflare.com/client/v4/accounts/f883431754898c8aaf1d551a33e7641d';
const script='/workers/scripts/wopt-prayer-push';
const publicApi='https://wopt-prayer-push.wopt-windsor.workers.dev';
const database='/d1/database/332361c8-4df0-4f65-8863-552ce8d50fab';
const endpoint='https://api-origin.hassoun.app/_hassoun_d1_transfer_final';
const frozen='0c422962-14d9-4233-a35f-169fff31edf5';
const caller=process.env.CLOUDFLARE_API_TOKEN;
const publicKey=createPublicKey({key:Buffer.from('302a300506032b656e0321005894c76cfa1802038518fad8b79a0e3c83770d45624f24ff4985957796af2618','hex'),format:'der',type:'spki'});
const fetchSafe=(url,opts={})=>fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(15000)});
async function result(path,body){
 const r=await fetchSafe(api+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+caller,'content-type':'application/json'},body:body?JSON.stringify(body):undefined});
 if(!r.ok)throw new Error('Cloudflare verification HTTP '+r.status);
 const v=await r.json();
 if(!v.success)throw new Error('Cloudflare did not confirm check');
 return v.result;
}
async function assertFreeze(){
 const ver=(await result(script+'/deployments')).deployments[0];
 if(ver?.versions.length!==1 || ver.versions[0].version_id!==frozen || ver.versions[0].percentage!==100)throw Error('Live Worker is not frozen');
 const sub=await result(script+'/subdomain');
 if(!sub.enabled||sub.previews_enabled!==false)throw Error('Preview must stay disabled');
 const c=await result(script+'/schedules');const s=Array.isArray(c)?c:c.schedules;
 if(!Array.isArray(s)||s.length!==0)throw Error('Old cron is not disabled');
 const h=await fetchSafe(publicApi+'/health',{headers:{'User-Agent':'hassoun-precutover-check'}});
 const ro=await fetchSafe(publicApi+'/app/runtime',{headers:{'User-Agent':'hassoun-precutover-check'}});
 if(h.status!==200||h.headers.get('X-Hassoun-Cutover')!=='source-frozen'||ro.status!==503)throw Error('Client entry point is not frozen');
}
async function assertLedgerClear(){
 const q=await result(database+'/query',{sql:`SELECT
  (SELECT COUNT(*) FROM deliveries WHERE status='pending' AND
    (datetime(created_at) IS NULL OR datetime(created_at)>=datetime('now','-24 hours'))) as a,
  (SELECT COUNT(*) FROM email_outbox WHERE status='sending' AND
    (datetime(updated_at) IS NULL OR datetime(updated_at)>=datetime('now','-24 hours'))) as b,
  (SELECT COUNT(*) FROM push_campaigns WHERE status='sending') as c,
  (SELECT COUNT(*) FROM email_campaigns WHERE status='sending') as d`});
 const row=q?.[0]?.results?.[0];
 if(!q?.[0]?.success||!row||Object.keys(row).length!==4||!Object.values(row).every(n=>n===0))throw Error('Recent or ambiguous-time reminder claims are not drained; reconcile them first');
}
if(!caller||process.env.HASSOUN_PROVIDER_DRAIN_VERIFIED!=='yes')throw Error('Positive provider and invocation drain check required before exporting');
if(process.env.HASSOUN_STALE_CLAIMS_POLICY!=='preserve-no-replay')throw Error('Refusing to proceed without explicit no-replay preservation');
await assertFreeze();
// Allow pre-freeze edge requests and their waitUntil work to settle before exporting.
await new Promise(resolve=>setTimeout(resolve,40_000));
await assertFreeze();
await assertLedgerClear();
if((await fetchSafe(endpoint,{method:'HEAD'})).status!==204)throw Error('Pinned final receiver is not ready; did not export');
const oidc=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
if(oidc.protocol!=='https:'||!oidc.hostname.endsWith('.actions.githubusercontent.com'))throw Error('Invalid GitHub identity endpoint');
oidc.searchParams.set('audience',endpoint);
const tokenResponse=await fetchSafe(oidc,{headers:{Authorization:'Bearer '+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}});
if(!tokenResponse.ok)throw Error('GitHub identity unavailable; did not export');
const {value}=await tokenResponse.json();
const work=mkdtempSync('/tmp/hassoun-final-d1-'); const f=join(work,'snapshot.sql');
try {
 const p=spawnSync('node_modules/.bin/wrangler',['d1','export','wopt-prayer-push','--remote','--skip-confirmation','--output',f],{stdio:'ignore',timeout:95000});
 if(p.status!==0)throw Error('D1 export failed; no snapshot transferred');
 const s=statSync(f);
 if(!s.isFile()||s.size<1024||s.size>32*1024*1024-76)throw Error('Unexpected export size');
 await assertFreeze();
 await assertLedgerClear();
 const raw=readFileSync(f);
 const ep=generateKeyPairSync('x25519');
 const header=Buffer.concat([Buffer.from('HD1A'),ep.publicKey.export({format:'der',type:'spki'}),randomBytes(12)]);
 const shared=diffieHellman({privateKey:ep.privateKey,publicKey});
 const key=Buffer.from(hkdfSync('sha256',shared,Buffer.alloc(0),Buffer.from('hassoun-d1-transfer-v1'),32));
 const c=createCipheriv('aes-256-gcm',key,header.subarray(48)); c.setAAD(header);
 const bytes=Buffer.concat([c.update(raw),c.final()]);raw.fill(0);shared.fill(0);key.fill(0);
 const sealed=Buffer.concat([header,c.getAuthTag(),bytes]);
 const h=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+value,'content-type':'application/octet-stream'},body:sealed,redirect:'error',signal:AbortSignal.timeout(30000)});
 if(h.status!==201)throw Error('OVH did not confirm final snapshot receipt');
 console.log('FINAL_SNAPSHOT_CONFIRMED',sealed.length,createHash('sha256').update(sealed).digest('hex'));
} finally {rmSync(work,{force:true,recursive:true});}
