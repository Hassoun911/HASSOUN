import {createServer} from 'node:http';
import {timingSafeEqual} from 'node:crypto';
import {openLocalDatabase} from './sqlite-d1.mjs';
import {aiBinding} from './ai.mjs';
import {readFileSync,statSync} from 'node:fs';

const authHeader='x-hassoun-origin-auth';
const validKey=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const hop=new Set(['connection','keep-alive','proxy-authenticate','proxy-authorization','te','trailer','transfer-encoding','upgrade']);
const preview=new Set(['/health','/config','/app/runtime','/admin/me','/admin/dashboard']);
const accepted=new Set(['ALLOWED_WEB_ORIGIN','PUBLIC_APP_URL','PUBLIC_API_URL','SCHEDULE_URL',
 'GLOBAL_PRAYER_API_BASE','VAPID_PUBLIC_KEY','VAPID_SUBJECT','VAPID_PRIVATE_KEY','FIREBASE_SERVICE_ACCOUNT_JSON',
 'RESEND_API_KEY','EMAIL_FROM','EMAIL_REPLY_TO','EMAIL_LINK_SECRET','EXPO_ACCESS_TOKEN',
 'ALEXA_ACCOUNT_LINK_CLIENT_SECRET','GITHUB_SCHEDULE_TOKEN','GITHUB_SCHEDULE_OWNER','GITHUB_SCHEDULE_REPO',
 'GITHUB_SCHEDULE_PATH','ATHANPLUS_MONTHLY_URL','CF_AI_ACCOUNT_ID','CF_AI_TOKEN']);
function filtered(headers, inbound=false) {
  const result=new Headers();
  const blocked=new Set([...hop,...String(headers.connection??headers.get?.('connection')??'').toLowerCase().split(',').map(x=>x.trim())]);
  for (const [k,v] of (headers instanceof Headers ? headers : Object.entries(headers))) {
    if (blocked.has(k.toLowerCase()) || (inbound && ['host','forwarded','x-forwarded-host','x-forwarded-proto',authHeader].includes(k.toLowerCase()))) continue;
    if (v!=null) result.append(k,Array.isArray(v)?v.join(', '):v);
  }
  return result;
}
function context(work) {
  return {waitUntil(p){work.push(Promise.resolve(p).then(()=>true,()=>false));},passThroughOnException(){}};
}
async function settle(work) {
  let ok=true;
  for(let i=0;i<work.length;i++) if(!await work[i]) ok=false;
  return ok;
}
function failure(res,status) {
  res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});
  res.end(JSON.stringify({ok:false}));
}

export function createRuntime({app,env,publicApi,readOnly=true,originKey,maxBytes=16*1024*1024}) {
  if(originKey!==undefined&&!validKey(originKey))throw Error('Invalid OVH origin key');
  const expected=originKey?Buffer.from(originKey,'hex'):null;
  const origin=new URL(publicApi).origin;
  const inflight=new Set();
  let draining=false;
  const server=createServer((req,res)=>{
    const work=[];
    const handler=(async()=>{
      if(draining) return failure(res,503);
      const key=req.headers[authHeader];
      if(expected&&(!validKey(key)||!timingSafeEqual(Buffer.from(key,'hex'),expected)))return failure(res,404);
      try {
        if(!req.url?.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\'))return failure(res,400);
        const url=new URL(req.url,origin);
        if(url.origin!==origin)return failure(res,400);
        // Some GET routes mutate state; the preview allows only exact, unauthenticated smoke paths.
        if(readOnly&&(!['GET','OPTIONS'].includes(req.method)||!preview.has(url.pathname)||req.headers.authorization||req.headers.cookie)) return failure(res,405);
        let size=0;
        const chunks=[];
        if(!['GET','HEAD'].includes(req.method)){
          if(Number(req.headers['content-length'])>maxBytes){res.setHeader('Connection','close');return failure(res,413);}
          for await(const chunk of req){size+=chunk.length;if(size>maxBytes){res.setHeader('Connection','close');return failure(res,413);}chunks.push(chunk);}
        }
        const response=await app.fetch(new Request(url,{method:req.method,headers:filtered(req.headers,true),body:chunks.length?Buffer.concat(chunks):undefined}),env,context(work));
        const headers=filtered(response.headers);
        const cookies=response.headers.getSetCookie();
        headers.delete('set-cookie');
        const outgoing=Object.fromEntries(headers);
        if(cookies.length)outgoing['set-cookie']=cookies;
        res.writeHead(response.status,outgoing);
        res.end(Buffer.from(await response.arrayBuffer()));
      } catch {
        if(!res.headersSent&&!res.destroyed)failure(res,500);
        else res.destroy();
      } finally {if(!await settle(work))console.error('Worker background request failed');}
    })();
    inflight.add(handler);
    handler.then(()=>inflight.delete(handler),()=>inflight.delete(handler));
  });
  return {server,drain:async()=>{
    draining=true;
    await new Promise(resolve=>server.close(resolve));
    await Promise.allSettled([...inflight]);
  }};
}

export function openBindings(dir,configPath) {
  if((statSync(configPath).mode&0o077)!==0)throw Error('Configuration file must be private (0600)');
  const conf=JSON.parse(readFileSync(configPath,'utf8'));
  const selected=Object.fromEntries(Object.entries(conf).filter(([key,value])=>accepted.has(key)&&typeof value==='string'));
  if(process.env.HASSOUN_LIVE==='1'){
    const required=['SCHEDULE_URL','ALLOWED_WEB_ORIGIN','PUBLIC_APP_URL','VAPID_PUBLIC_KEY','VAPID_SUBJECT','VAPID_PRIVATE_KEY',
      'FIREBASE_SERVICE_ACCOUNT_JSON','RESEND_API_KEY','EMAIL_FROM','ALEXA_ACCOUNT_LINK_CLIENT_SECRET',
      'GITHUB_SCHEDULE_TOKEN','CF_AI_ACCOUNT_ID','CF_AI_TOKEN'];
    const missing=required.filter(k=>!selected[k]);
    if(missing.length)throw Error('Live mode blocked; missing: '+missing.join(', '));
  }
  const api=new URL(selected.PUBLIC_API_URL);
  if(api.protocol!=='https:'||api.username||api.password||api.pathname!=='/'||api.search||api.hash)throw Error('Expected canonical HTTPS API origin');
  const state=dir+'/app.db';
  if(!statSync(state).isFile())throw Error('Restore a database before starting');
  const {db,binding}=openLocalDatabase(state);
  try {
    db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
    if(!db.prepare("SELECT 1 AS found FROM sqlite_master WHERE name='admin_users' AND type='table'").get())throw Error('Backend schema is missing');
    const AI=aiBinding(selected.CF_AI_ACCOUNT_ID,selected.CF_AI_TOKEN);
    delete selected.CF_AI_ACCOUNT_ID;
    delete selected.CF_AI_TOKEN;
    if(process.env.HASSOUN_LIVE!=='1') for(const key of ['VAPID_PRIVATE_KEY','FIREBASE_SERVICE_ACCOUNT_JSON','RESEND_API_KEY','EXPO_ACCESS_TOKEN','GITHUB_SCHEDULE_TOKEN','ALEXA_ACCOUNT_LINK_CLIENT_SECRET','EMAIL_LINK_SECRET']) delete selected[key];
    return {db,env:{...selected,DB:binding,...(AI&&process.env.HASSOUN_LIVE==='1'?{AI}:{})}};
  } catch(error){db.close();throw error;}
}
export async function runTick(app,env,time) {
  const work=[];
  await app.scheduled({scheduledTime:time,cron:'* * * * *',noRetry(){}},env,context(work));
  if(!await settle(work))throw Error('Worker scheduled job failed');
}
