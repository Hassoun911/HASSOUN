import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { assets, assetMetadata, handleIptv } from "../src/iptv.ts";
for (const key of Object.keys(assets) as (keyof typeof assets)[]) {
  const response = await fetch(assets[key], { redirect: "error", signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 200, key);
  const bytes = Buffer.from(await response.arrayBuffer());
  const meta = assetMetadata[key];
  assert.equal(bytes.length, meta.sizeBytes, key);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), meta.sha256, key);
  const mime = response.headers.get("content-type")?.split(";")[0]?.trim();
  assert.ok(mime === meta.mimeType || mime === "application/octet-stream", key + ": unexpected HTTP MIME " + mime);
  console.log(key, response.status, bytes.length, mime, meta.sha256);
}
for (const cf of [
  {city:"Windsor",region:"Ontario",country:"CA",timezone:"America/Toronto",latitude:"42.3149",longitude:"-83.0364"},
  {city:"London",region:"England",country:"GB",timezone:"Europe/London",latitude:"51.5072",longitude:"-0.1276"},
  {city:"Beirut",region:"Beirut",country:"LB",timezone:"Asia/Beirut",latitude:"33.8938",longitude:"35.5018"}
]) {
  const request = Object.assign(new Request("https://example.invalid/iptv/location"), {cf});
  const response = handleIptv(request);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.city, cf.city);
  assert.equal(result.timezone, cf.timezone);
  assert.equal(result.latitude, Math.round(Number(cf.latitude)*100)/100);
  assert.equal(result.longitude, Math.round(Number(cf.longitude)*100)/100);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.ok(!("ip" in result));
  console.log("Simulated Worker metadata:", cf.city, "PASS");
}
assert.equal(handleIptv(new Request("https://example.invalid/iptv/location")).status, 503);
console.log("Missing metadata fallback: PASS");
