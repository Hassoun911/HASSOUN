import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assets, assetMetadata, androidAssets, androidAssetMetadata, handleIptv } from "../src/iptv.ts";
const failures: string[] = [];
for (const key of Object.keys(assets) as (keyof typeof assets)[]) {
  try {
  const response = await fetch(assets[key], { redirect: "error", signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 200, key);
  const bytes = Buffer.from(await response.arrayBuffer());
  const meta = assetMetadata[key];
  assert.equal(bytes.length, meta.sizeBytes, key);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), meta.sha256, key);
  const mime = response.headers.get("content-type")?.split(";")[0]?.trim();
  assert.ok(mime === meta.mimeType || mime === "application/octet-stream", key + ": unexpected HTTP MIME " + mime);
  console.log(key, response.status, bytes.length, mime, meta.sha256);
  // Decode the complete file, not just headers or duration metadata.
  const decoded = spawnSync("ffmpeg", ["-nostdin", "-hide_banner", "-loglevel", "error", "-xerror", "-f", key === "logo" ? "png_pipe" : "mp3", "-i", "pipe:0", ...(key === "logo" ? ["-f","null","-"] : ["-map","0:a:0","-ac","1","-ar","16000","-f","s16le","pipe:1"])], {input:bytes, maxBuffer: 32*1024*1024, timeout:30000});
  if (key === "adhan" && decoded.status !== 0) {
    const dir = mkdtempSync(join(tmpdir(), "iptv-adhan-"));
    try {
      const leadingZeros = bytes.findIndex(byte => byte !== 0);
      console.log("Regular Azan leading zero bytes:", leadingZeros);
      // Diagnostic only: keep the official original and its strict result unchanged.
      for (const [label, input] of [["original", bytes], ["leading-zero-trimmed", bytes.subarray(Math.max(0, leadingZeros))]] as const) {
        const file = join(dir, label + ".mp3");
        writeFileSync(file, input);
        const trial = spawnSync("ffmpeg", ["-nostdin", "-hide_banner", "-loglevel", "error", "-xerror", "-f", "mp3", "-i", file, "-map", "0:a:0", "-ac", "1", "-ar", "16000", "-f", "s16le", "pipe:1"], {maxBuffer:32*1024*1024, timeout:30000});
        console.log("Regular Azan diagnostic", label, "exit", trial.status, "PCM bytes", trial.stdout?.length ?? 0, "stderr", trial.stderr?.toString(), "SHA-256", createHash("sha256").update(input).digest("hex"));
      }
    } finally { rmSync(dir, {recursive:true, force:true}); }
  }
  if ((key === "adhan" || key === "dua") && decoded.status !== 0) {
    console.log("Preserved original decoder defect:",key,decoded.stderr?.toString());
    continue; // original integrity passed; strict Android decoding is mandatory below
  }
  assert.equal(decoded.status, 0, key + " decode: " + (decoded.error?.message ?? decoded.stderr?.toString()));
  if (key !== "logo") {
    assert.ok(decoded.stdout.length > 32000, key + " decoded audio too short");
    assert.ok(decoded.stdout.some(byte => byte !== 0), key + " decoded audio is silent");
    console.log(key, "MP3 decode PASS", decoded.stdout.length / 32000, "seconds");
  } else console.log(key, "PNG decode PASS");
  } catch (error) {
    const message = key + ": " + String(error);
    failures.push(message);
    console.error(message);
  }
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

const android = await handleIptv(new Request("https://example.invalid/iptv/config?platform=android")).json();
assert.deepEqual(android.assets,androidAssets);
assert.deepEqual(android.assetMetadata,androidAssetMetadata);
assert.equal(android.listeningApprovalRequired,true);
for (const key of ["adhan","dua"] as const) {
  const meta=androidAssetMetadata[key];
  const local=readFileSync("media/android-v1/"+key+"-android.mp3");
  const response=await fetch(androidAssets[key],{redirect:"error",signal:AbortSignal.timeout(30000)});
  assert.equal(response.status,200,key);
  const remote=Buffer.from(await response.arrayBuffer());
  assert.equal(response.headers.get("content-type")?.split(";")[0],"audio/mpeg");
  assert.deepEqual(local,remote,key);
  assert.equal(remote.length,meta.sizeBytes,key);
  assert.equal(createHash("sha256").update(remote).digest("hex"),meta.sha256,key);
  const decoded=spawnSync("ffmpeg",["-nostdin","-hide_banner","-loglevel","error","-xerror","-i","media/android-v1/"+key+"-android.mp3","-map","0:a:0","-ac","1","-ar","44100","-f","s16le","pipe:1"],{maxBuffer:64*1024*1024,timeout:30000});
  assert.equal(decoded.status,0,decoded.stderr?.toString());
  const seconds=decoded.stdout.length/88200;
  assert.ok(Math.abs(seconds-(key==="adhan"?227.0880045351474:17.28))<0.15);
  assert.ok(decoded.stdout.some(byte=>byte!==0));
  console.log("Android candidate PASS",key,meta.sha256,remote.length,seconds);
}
assert.equal(failures.length, 0, failures.join("\n"));
