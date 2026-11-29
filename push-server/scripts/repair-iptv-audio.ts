import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { assets, assetMetadata } from "../src/iptv.ts";
const dir = "iptv-media-candidates";
mkdirSync(dir, {recursive:true});
const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");
function run(args: string[], strict = true) {
  const p = spawnSync("ffmpeg", ["-nostdin","-hide_banner","-loglevel","error",...args], {maxBuffer:64*1024*1024,timeout:60000});
  if (strict) assert.equal(p.status,0,p.stderr?.toString() || p.error?.message);
  else assert.equal(p.status,0,p.stderr?.toString() || p.error?.message);
  return p;
}
const report = {};
for (const key of ["adhan","dua"] as const) {
  const response = await fetch(assets[key], {redirect:"error",signal:AbortSignal.timeout(30000)});
  assert.equal(response.status,200);
  const original = Buffer.from(await response.arrayBuffer());
  assert.equal(hash(original),assetMetadata[key].sha256);
  assert.equal(original.length,assetMetadata[key].sizeBytes);
  const source = dir + "/" + key + "-source.tmp";
  const output = dir + "/" + key + "-android.mp3";
  writeFileSync(source,original);
  // Decode all recoverable source frames; preserve diagnostics, do not conceal corruption.
  const pcm = run(["-f","mp3","-i",source,"-map","0:a:0","-ac","1","-ar","44100","-f","s16le","pipe:1"],false);
  const errors = pcm.stderr.toString();
  console.log(key,"source recovery diagnostics",errors);
  assert.ok(pcm.stdout.length > 44100*2*10);
  const pcmPath = dir + "/" + key + "-recovered.pcm.tmp";
  writeFileSync(pcmPath,pcm.stdout);
  run(["-y","-f","s16le","-ar","44100","-ac","1","-i",pcmPath,"-map_metadata","-1","-c:a","libmp3lame","-b:a","128k","-write_xing","1","-id3v2_version","3",output]);
  const decoded = run(["-xerror","-i",output,"-map","0:a:0","-ac","1","-ar","44100","-f","s16le","pipe:1"]).stdout;
  const sourceSeconds = pcm.stdout.length / 88200, duration = decoded.length / 88200;
  assert.ok(Math.abs(sourceSeconds-duration)<0.15,"duration mismatch");
  let peak=0, sum=0;
  for(let i=0;i<decoded.length;i+=2){const s=decoded.readInt16LE(i); peak=Math.max(peak,Math.abs(s));sum+=s*s;}
  const rms=Math.sqrt(sum/(decoded.length/2));
  assert.ok(rms>10 && peak>100,"silent audio");
  const bytes=readFileSync(output);
  const info={sourceSha256:hash(original),sha256:hash(bytes),sizeBytes:bytes.length,mimeType:"audio/mpeg",durationSeconds:duration,recoveredSourceSeconds:sourceSeconds,peak,rms,sourceDecoderErrors:errors.trim(),sampleRate:44100,channels:1,bitrate:128000};
  report[key]=info;
  console.log("ANDROID_CANDIDATE",key,JSON.stringify(info));
}
writeFileSync(dir+"/manifest.json",JSON.stringify(report,null,2));
