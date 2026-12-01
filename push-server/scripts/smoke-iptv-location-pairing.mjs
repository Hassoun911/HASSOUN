import assert from "node:assert/strict";
const base=process.env.PUSH_WORKER_URL;
if(!base)throw new Error("Set PUSH_WORKER_URL");
const target=new URL(base);
if(target.protocol!=="https:" && !(process.env.IPTV_ALLOW_LOCAL_TEST==="1" && target.protocol==="http:" && target.hostname==="127.0.0.1"))throw new Error("HTTPS required outside isolated local tests");
const post=async(path,data)=>{const r=await fetch(new URL("/iptv/pair/"+path,base),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),signal:AbortSignal.timeout(15000)});return {status:r.status,body:await r.json()}};
const start=await post("start",{});
assert.equal(start.status,200);
const {token,receiver,phoneUrl,expiresAt}=start.body;
assert.match(token,/^[a-f0-9]{64}$/);assert.match(receiver,/^[a-f0-9]{64}$/);assert.notEqual(token,receiver);
assert.equal(phoneUrl,new URL("/iptv/pair/phone",base).href+"#"+token);
assert.ok(expiresAt>Date.now());
try{
 const page=await fetch(phoneUrl,{signal:AbortSignal.timeout(15000)});assert.equal(page.status,200);assert.match(await page.text(),/Share with TV/);
 assert.deepEqual((await post("poll",{token,receiver})).body,{pending:true});
 assert.equal((await post("submit",{token,latitude:42.31,longitude:-83.04,timezone:"America/Toronto"})).status,200);
 assert.equal((await post("poll",{token,receiver:"0".repeat(64)})).status,410);
 assert.deepEqual((await post("poll",{token,receiver})).body,{pending:false,location:{latitude:42.31,longitude:-83.04,timezone:"America/Toronto"}});
 assert.equal((await post("poll",{token,receiver})).status,410);
 console.log("QR pairing end-to-end smoke test passed with synthetic location");
}finally{await post("cancel",{token,receiver}).catch(()=>{});}
