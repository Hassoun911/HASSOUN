import { createServer } from "node:http";
import { createPublicKey, createPrivateKey, verify, createDecipheriv, diffieHellman, hkdfSync } from "node:crypto";
import { readFileSync,writeFileSync } from "node:fs";

export const issuer = "https://token.actions.githubusercontent.com";
export const repository = "Hassoun911/HASSOUN";
export const repoId = "1332596664";
export const ref = "refs/heads/ovh-d1-transfer-rehearsal";
export const workflow = repository + "/.github/workflows/ovh-d1-transfer-rehearsal.yml@" + ref;
export const path = "/_hassoun_d1_transfer_rehearsal";
export const audience = "https://api-origin.hassoun.app" + path;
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
  if(!/^[a-f0-9]{40}$/.test(process.env.EXPECTED_SHA??""))throw new Error("oidc_pin");
  expected.sha=process.env.EXPECTED_SHA;
  if(h.alg!=="RS256"||typeof h.kid!=="string")throw new Error("oidc_header");
  for(const [k,v] of Object.entries(expected))if(p[k]!==v)throw new Error("oidc_claim_"+k);
  if(typeof p.jti!=="string")throw new Error("oidc_jti");
  if(!Number.isFinite(p.exp)||!Number.isFinite(p.nbf)||!Number.isFinite(p.iat))throw new Error("oidc_time_claim");
  if(p.exp<=now||p.nbf>now+10||p.iat<now-320)throw new Error("oidc_time_window");
  let key;try{key=await keyOf(h.kid);}catch{throw new Error("oidc_keys_unavailable");}
  if(!verify("RSA-SHA256",Buffer.from(a+"."+b),key,Buffer.from(s,"base64url")))throw new Error("oidc_bad_signature");
  return true;
}
export const maxBytes=32*1024*1024;
export const hkdfInfo="hassoun-d1-transfer-v1";
const magic=Buffer.from("HD1A");
export function unseal(blob, privateKey) {
  if(blob.length<77 || blob.length>maxBytes || !blob.subarray(0,4).equals(magic)) throw Error("invalid_envelope");
  const header=blob.subarray(0,60);
  const pub=createPublicKey({key:blob.subarray(4,48),format:"der",type:"spki"});
  if(pub.asymmetricKeyType!=="x25519") throw Error("invalid_public_key");
  const shared=diffieHellman({privateKey,publicKey:pub});
  const key=Buffer.from(hkdfSync("sha256",shared,Buffer.alloc(0),Buffer.from(hkdfInfo),32));
  try {
    const dec=createDecipheriv("aes-256-gcm",key,header.subarray(48));
    dec.setAAD(header);dec.setAuthTag(blob.subarray(60,76));
    return Buffer.concat([dec.update(blob.subarray(76)),dec.final()]);
  } finally {key.fill(0);shared.fill(0);}
}
export function createReceiver({ privateKey,save,keyOf,onAccepted=()=>{} }) {
  let accepted=false,busy=false;
  return createServer({requestTimeout:25000,headersTimeout:7000,maxHeaderSize:16000},async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    if(req.url===path&&req.method==="HEAD"){res.writeHead(accepted?410:204).end();return;}
    if(req.url!==path||req.method!=="POST"){res.writeHead(404).end();return;}
    if(accepted||busy){res.writeHead(409).end();return;}
    busy=true;
    try { await validateJwt(req.headers.authorization,keyOf); }
    catch {busy=false;res.writeHead(403).end();return;}
    try {
      const size=Number(req.headers["content-length"]);
      if(req.headers["content-type"]!=="application/octet-stream"||!Number.isSafeInteger(size)||size<77||size>maxBytes){res.writeHead(413).end();return;}
      const blocks=[];let received=0;
      for await(const chunk of req){received+=chunk.length;if(received>size)throw Error("overrun");blocks.push(chunk);}
      if(received!==size)throw Error("underrun");
      const envelope=Buffer.concat(blocks,received);
      const plaintext=unseal(envelope,privateKey);
      try {
        if(plaintext.length<30 || !plaintext.subarray(0,2048).includes(Buffer.from("CREATE TABLE")))throw Error("not_sql");
        save(envelope);
      } finally { plaintext.fill(0); }
      accepted=true;
      res.writeHead(201).end();
      onAccepted();
    } catch {res.writeHead(422).end();}
    finally {busy=false;}
  });
}
if(process.argv[2]==="serve") {
  if(!/^[a-f0-9]{40}$/.test(process.env.EXPECTED_SHA??""))throw Error("pin the sender commit");
  const server=createReceiver({
    privateKey:createPrivateKey(readFileSync("/key/exchange.pem")),
    save:b=>{writeFileSync("/vault/transfer.sealed",b,{flag:"wx",mode:0o600});console.log("ENCRYPTED_TRANSFER_ACCEPTED");},
    onAccepted:()=>server.close(),
  });
  server.listen(3320,"0.0.0.0",()=>console.log("D1_TRANSFER_READY"));
  setTimeout(()=>{server.closeAllConnections();server.close();},300000).unref();
}
