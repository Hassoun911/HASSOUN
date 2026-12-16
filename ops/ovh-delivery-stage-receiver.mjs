import { createServer } from "node:http";
import { createPublicKey, verify, createCipheriv, randomBytes, timingSafeEqual, createECDH } from "node:crypto";
import { writeFileSync, readFileSync } from "node:fs";

export const issuer = "https://token.actions.githubusercontent.com";
export const repository = "Hassoun911/HASSOUN";
export const repoId = "1332596664";
export const ref = "refs/heads/ovh-hassoun-delivery-staging-20261215";
export const workflow = repository + "/.github/workflows/stage-hassoun-delivery-on-ovh.yml@" + ref;
export const path = "/_hassoun_delivery_stage_20261215";
export const audience = "https://admin.hassoun.app" + path;
export const keys = ["VAPID_PRIVATE_KEY","FIREBASE_SERVICE_ACCOUNT_JSON","EXPO_ACCESS_TOKEN","RESEND_API_KEY","EMAIL_LINK_SECRET","EMAIL_FROM","EMAIL_REPLY_TO"];
const vapidPublic = "BNjENcU2OXt9nFVsqHm6Fs6tnq8iz3qJxSlK10u4PrXRqCffqHXArDb0F8eMVcW_EKItPBi09oY9l9txJkJdnWs";
const decode = (s) => JSON.parse(Buffer.from(s,"base64url").toString("utf8"));
export async function githubKey(kid) {
  const response = await fetch(issuer + "/.well-known/jwks", {redirect:"error",signal:AbortSignal.timeout(5500)});
  if (!response.ok) throw new Error("oidc keys");
  const { keys } = await response.json();
  const match = keys.find((k) => k.kid === kid && k.kty === "RSA" && (!k.alg || k.alg === "RS256"));
  if(!match) throw new Error("oidc key");
  return createPublicKey({key:match,format:"jwk"});
}
export async function validateJwt(header, keyOf = githubKey) {
  if (typeof header !== "string" || header.length > 12500 || !/^Bearer [\w.-]+$/.test(header)) throw new Error("auth");
  const parts = header.slice(7).split(".");
  if(parts.length !== 3) throw new Error("auth");
  const [a,b,s] = parts;
  const h=decode(a), p=decode(b), now=Date.now()/1000;
  const expected={iss:issuer,aud:audience,repository,repository_id:repoId,ref,workflow_ref:workflow,repository_owner_id:"65694110",sub:"repo:Hassoun911@65694110/HASSOUN@"+repoId+":ref:"+ref,event_name:"push"};
  if(process.env.EXPECTED_SHA)expected.sha=process.env.EXPECTED_SHA;
  if(h.alg!=="RS256"||typeof h.kid!=="string")throw new Error("oidc_header");
  for(const [k,v] of Object.entries(expected))if(p[k]!==v)throw new Error("oidc_claim_"+k);
  if(typeof p.jti!=="string")throw new Error("oidc_jti");
  if(!Number.isFinite(p.exp)||!Number.isFinite(p.nbf)||!Number.isFinite(p.iat))throw new Error("oidc_time_claim");
  if(p.exp<=now||p.nbf>now+10||p.iat<now-320)throw new Error("oidc_time_window");
  let key;try{key=await keyOf(h.kid);}catch{throw new Error("oidc_keys_unavailable");}
  if(!verify("RSA-SHA256",Buffer.from(a+"."+b),key,Buffer.from(s,"base64url")))throw new Error("oidc_bad_signature");
  return true;
}
function validShape(blob, validateVapid) {
  if(!blob||typeof blob!=="object"||Array.isArray(blob)||Object.entries(blob).some(([k,v])=>!keys.includes(k)||typeof v!=="string"||v.length>16000)) throw new Error("payload");
  if(!blob.VAPID_PRIVATE_KEY||!blob.RESEND_API_KEY) throw new Error("required credential unavailable");
  if(validateVapid) {
    const p=Buffer.from(blob.VAPID_PRIVATE_KEY,"base64url"), ec=createECDH("prime256v1");
    if(p.length!==32) throw new Error("VAPID shape");
    ec.setPrivateKey(p);
    const q=ec.getPublicKey(), expected=Buffer.from(vapidPublic,"base64url");
    if(q.length!==expected.length||!timingSafeEqual(q,expected)) throw new Error("VAPID does not match existing subscribers");
  }
  if(blob.FIREBASE_SERVICE_ACCOUNT_JSON && !JSON.parse(blob.FIREBASE_SERVICE_ACCOUNT_JSON).client_email) throw new Error("Firebase shape");
}
export function createReceiver({save,keyOf,validateVapid = true,onAccepted = ()=>{}}) {
  let accepted=false, inFlight=false;
  return createServer({requestTimeout:12000,headersTimeout:7000,maxHeaderSize:16000},async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    if(req.url===path&&req.method==="HEAD"){res.writeHead(accepted?410:204).end();return;}
    if(req.url!==path||req.method!=="POST"){res.writeHead(404).end();return;}
    if(accepted||inFlight){res.writeHead(409).end();return;}
    inFlight=true;
    try {await validateJwt(req.headers.authorization,keyOf);} catch(e){console.warn("STAGE_REJECT",/^oidc_[a-z_]+$/.test(e.message)?e.message:"invalid_or_missing_authorization");inFlight=false;res.writeHead(403).end();return;}
    try{
      if(req.headers["content-type"]!=="application/json"||Number(req.headers["content-length"])>32768) throw new Error("invalid request");
      const data=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>32768)throw new Error("size");data.push(chunk);}
      const record=JSON.parse(Buffer.concat(data).toString("utf8"));
      validShape(record,validateVapid);
      save(record);
      accepted=true;
      res.writeHead(201).end();
      onAccepted();
      return;
    }catch(e){res.writeHead(422).end();}
    finally{inFlight=false;}
  });
}
function seal(record) {
  const key=randomBytes(32), iv=randomBytes(12);
  const enc=createCipheriv("aes-256-gcm",key,iv);
  const body=Buffer.concat([enc.update(Buffer.from(JSON.stringify(record))),enc.final()]);
  const envelope=Buffer.concat([iv,enc.getAuthTag(),body]);
  const keyFile="/keystore/hassoun-delivery.stage.key", vault="/vault/hassoun-delivery.stage.aes256gcm";
  writeFileSync(keyFile,key,{flag:"wx",mode:0o600});
  writeFileSync(vault,envelope,{flag:"wx",mode:0o600});
  if(!timingSafeEqual(readFileSync(vault),envelope)) throw new Error("write check");
  console.log("STAGED",keys.filter(k=>record[k]).join(","));
}
if(process.argv[2]==="serve"){
  if(!/^[0-9a-f]{40}$/.test(process.env.EXPECTED_SHA||""))throw new Error("pin commit SHA");
  const server=createReceiver({save:seal,onAccepted:()=>server.close()});
  server.listen(3211,"0.0.0.0",()=>console.log("STAGE_RECEIVER_READY"));
  setTimeout(()=>server.close(),12*60*1000).unref();
}