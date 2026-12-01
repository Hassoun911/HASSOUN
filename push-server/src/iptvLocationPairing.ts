import type { Env } from "./types";

const ttl = 300000;
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,"0")).join("");
async function hash(s:string) { return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join(""); }
const valid = (s:unknown):s is string => typeof s==="string" && /^[a-f0-9]{64}$/.test(s);
const headers = {"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"};
const json = (data:unknown,status=200) => new Response(JSON.stringify(data),{status,headers:{...headers,"Content-Type":"application/json"}});
export async function handleIptvLocationPairing(req:Request,env:Env):Promise<Response> {
  const url=new URL(req.url), path=url.pathname, now=Date.now();
  if(path==="/iptv/pair/phone" && req.method==="GET"){
    return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HASS prayer location</title><body><main><h1>Set your TV prayer location</h1><p>Share your approximate location and time zone with the TV displaying this QR code. Nothing is sent until you choose to share. The code expires after five minutes.</p><button id="loc">Use my location</button><button id="send" disabled>Share with TV</button><p id="status" role="status"></p></main><script>
const status=document.getElementById('status'), send=document.getElementById('send'), code=location.hash.slice(1);let payload;
document.getElementById('loc').onclick=()=>{if(!/^[a-f0-9]{64}$/.test(code)){status.textContent='Invalid pairing code';return}navigator.geolocation.getCurrentPosition(p=>{payload={token:code,latitude:Math.round(p.coords.latitude*100)/100,longitude:Math.round(p.coords.longitude*100)/100,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone};status.textContent='Approximate location ready: '+payload.latitude+', '+payload.longitude+' ('+payload.timezone+'). Confirm to share.';send.disabled=false},()=>{status.textContent='Location unavailable. Check permission or enter your city on the TV.'},{enableHighAccuracy:false,timeout:15000,maximumAge:60000})};
send.onclick=async()=>{send.disabled=true;try{const r=await fetch('/iptv/pair/submit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});if(!r.ok)throw Error();status.textContent='Location sent. Confirm your city on the TV.';payload=null}catch{status.textContent='Pairing expired or unavailable. Generate a new QR code on the TV.'}};
</script></body></html>`,{headers:{...headers,"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'","Permissions-Policy":"geolocation=(self)"}});
  }
  if(req.method!=="POST")return json({error:"method"},405);
  const origin=req.headers.get("Origin");if(origin&&origin!==url.origin)return json({error:"origin"},403);
  const contentLength=Number(req.headers.get("Content-Length")||0);if(contentLength>2048)return json({error:"too large"},413);
  if(path==="/iptv/pair/start"){
    const code=token(), receiver=token();
    await env.DB.prepare("DELETE FROM iptv_location_pairing WHERE expires_at <= ?").bind(now).run();
    const inserted=await env.DB.prepare("INSERT INTO iptv_location_pairing(token_hash,receiver_hash,expires_at) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM iptv_location_pairing WHERE expires_at>?) < 2000").bind(await hash(code),await hash(receiver),now+ttl,now).run();
    if(inserted.meta.changes!==1)return json({error:"pairing capacity reached"},429);
    return json({token:code,receiver,expiresAt:now+ttl,phoneUrl:url.origin+"/iptv/pair/phone#"+code});
  }
  if(!["/iptv/pair/submit","/iptv/pair/poll","/iptv/pair/cancel"].includes(path))return json({error:"not found"},404);
  if(!req.headers.get("Content-Type")?.toLowerCase().startsWith("application/json"))return json({error:"content type"},415);
  const reader=req.body?.getReader();if(!reader)return json({error:"invalid body"},400);
  let size=0;const decoder=new TextDecoder();let raw="";
  try{for(;;){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>2048){await reader.cancel();return json({error:"too large"},413)}raw+=decoder.decode(chunk.value,{stream:true})}raw+=decoder.decode()}finally{reader.releaseLock()}
  let body:any;try{body=JSON.parse(raw)}catch{return json({error:"invalid body"},400)}
  if(!body||!valid(body.token))return json({error:"invalid token"},400);
  const key=await hash(body.token);
  if(path==="/iptv/pair/submit"){
    const a=body.latitude,b=body.longitude,z=body.timezone;
    if(typeof a!=="number"||!Number.isFinite(a)||Math.abs(a)>90||typeof b!=="number"||!Number.isFinite(b)||Math.abs(b)>180||typeof z!=="string"||z.length>100)return json({error:"invalid location"},400);
    try{new Intl.DateTimeFormat("en",{timeZone:z})}catch{return json({error:"invalid timezone"},400)}
    const result=await env.DB.prepare("UPDATE iptv_location_pairing SET payload=? WHERE token_hash=? AND expires_at>? AND payload IS NULL").bind(JSON.stringify({latitude:Math.round(a*100)/100,longitude:Math.round(b*100)/100,timezone:z}),key,now).run();
    return result.meta.changes===1?json({ok:true}):json({error:"expired or already used"},410);
  }
  if(!valid(body.receiver))return json({error:"invalid receiver"},403);
  const receiver=await hash(body.receiver);
  if(path==="/iptv/pair/cancel"){await env.DB.prepare("DELETE FROM iptv_location_pairing WHERE token_hash=? AND receiver_hash=?").bind(key,receiver).run();return json({ok:true});}
  const row=await env.DB.prepare("SELECT payload FROM iptv_location_pairing WHERE token_hash=? AND receiver_hash=? AND expires_at>?").bind(key,receiver,now).first<{payload:string|null}>();
  if(!row)return json({error:"expired or invalid"},410);
  if(!row.payload)return json({pending:true});
  const consumed=await env.DB.prepare("DELETE FROM iptv_location_pairing WHERE token_hash=? AND receiver_hash=? AND expires_at>? AND payload IS NOT NULL").bind(key,receiver,now).run();
  return consumed.meta.changes===1?json({pending:false,location:JSON.parse(row.payload)}):json({error:"already consumed"},410);
}
