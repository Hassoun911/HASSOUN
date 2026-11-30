import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { handleIptv } from "../src/iptv.ts";
const root=process.env.IPTV_TEST_URL ?? "http://127.0.0.1:8789";
for(const [path,method,expected] of [
  ["/iptv/config","GET",200],["/iptv/config?platform=android","GET",200],
  ["/iptv/config?platform=bad","GET",400],["/iptv/unknown","GET",404],["/iptv/config","POST",405],
  ["/iptv/location","GET",0]
] as const){
  const times:number[]=[];
  for(let i=0;i<31;i++){
    const start=performance.now();
    const r=await fetch(root+path,{method,signal:AbortSignal.timeout(5000)});
    const body=await r.text();
    if(expected) assert.equal(r.status,expected);
    else assert.ok([200,503].includes(r.status));
    assert.ok(r.headers.get("cache-control")?.includes("no-store"));
    if(r.status!==405){
      const j=JSON.parse(body);
      assert.equal(j.ok,r.status===200);
      assert.ok(!("ip" in j));
      if(r.status===503) assert.equal(j.fallback,"manual");
    }else assert.equal(r.headers.get("allow"),"GET");
    if(i>0) times.push(performance.now()-start);
  }
  times.sort((a,b)=>a-b);
  console.log("IPTV_LATENCY",JSON.stringify({path,method,n:times.length,p50Ms:+times[14].toFixed(2),p95Ms:+times[28].toFixed(2),maxMs:+times[29].toFixed(2)}));
  assert.ok(times[28]<1000,"local p95 exceeds 1s smoke budget");
}
const missing=handleIptv(new Request("https://example.invalid/iptv/location",{headers:{"CF-IPCity":"Windsor","X-Forwarded-For":"192.0.2.1"}}));
assert.equal(missing.status,503);
assert.equal((await missing.json()).fallback,"manual");
console.log("IPTV_FAILURE missing/spoofed metadata PASS");
