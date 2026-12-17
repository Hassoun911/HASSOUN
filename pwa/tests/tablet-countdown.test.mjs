import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {test} from "node:test";
import {tabletFinalCountdown,tabletWebClock,webDisplayViewportMode} from "../app/masjid-tv/tablet-countdown.ts";

const official={"2026-12-16":{fajr:"06:22",maghrib:"17:04"},"2026-12-17":{fajr:"06:23"}};
const clock=(h,m,s,day=16)=>new Date(2026,11,day,h,m,s);

test("Tablet web countdown is exact, uses the schedule and hands back at prayer time",()=>{
  assert.equal(tabletFinalCountdown(clock(16,53,59),undefined,official),null);
  assert.deepEqual(tabletFinalCountdown(clock(16,54,0),undefined,official),{prayer:"maghrib",seconds:600,text:"10:00"});
  assert.deepEqual(tabletFinalCountdown(clock(16,56,17),undefined,official),{prayer:"maghrib",seconds:463,text:"07:43"});
  assert.equal(tabletFinalCountdown(clock(17,4,0),undefined,official),null);
  assert.equal(tabletFinalCountdown(clock(6,12,0,17),undefined,official),null);
  assert.deepEqual(tabletFinalCountdown(clock(6,13,0,17),undefined,official),{prayer:"fajr",seconds:600,text:"10:00"});
  assert.equal(tabletFinalCountdown(clock(6,13,0,17),undefined,{}),null);
  assert.equal(tabletFinalCountdown(clock(16,54,0),{"2026-12-16":{adhan:{maghrib:"17:07"}}},official),null);
});

test("The tablet-only hero uses a scoped pulse and reduced-motion CSS",()=>{
  const source=readFileSync(new URL("../app/masjid-tv/TabletWallDisplayMode.tsx",import.meta.url),"utf8");
  assert.match(source,/mode"\)==="tablet"/);
  assert.match(source,/prefers-reduced-motion:reduce\)\{\.ht-final-digits\{animation:none/);
  assert.match(source,/AR\[finalCountdown.prayer\]/);
  assert.match(source,/EN\[finalCountdown.prayer\]/);
  assert.match(source,/ht-final-progress/);
  assert.equal((source.match(/animation:ht-final-pulse/g)||[]).length,1);
});

test("Web Tablet Mode shows a 12-hour wall clock with optional seconds and never a suffix",()=>{
  for (const [h,expected] of [[0,"12"],[12,"12"],[14,"02"],[23,"11"]]) {
    const date=new Date(2026,11,16,h,13,9);
    assert.equal(tabletWebClock(date,false),expected+":13");
    assert.equal(tabletWebClock(date,true),expected+":13:09");
  }
  const source=readFileSync(new URL("../app/masjid-tv/TabletWallDisplayMode.tsx",import.meta.url),"utf8");
  assert.match(source,/clockMain=tabletWebClock\(now,th.showSeconds!==false\)/);
  assert.doesNotMatch(source,/Show clock AM \/ PM|\{clockPeriod\}/);
  assert.match(source,/Show prayer AM \/ PM/);
});


test("Responsive web display routing leaves website mode alone and restores tablet on portrait",()=>{
  assert.equal(webDisplayViewportMode(null,1700,800),null);
  assert.equal(webDisplayViewportMode("web",1700,800),"web");
  assert.equal(webDisplayViewportMode("tv",800,1280),"tablet");
  assert.equal(webDisplayViewportMode("tablet",1700,850),"tv");
  assert.equal(webDisplayViewportMode("tablet",820,1180),"tablet");
  assert.equal(webDisplayViewportMode("tablet",760,500),"tablet");
  const source=readFileSync(new URL("../app/masjid-tv/TabletWallDisplayMode.tsx",import.meta.url),"utf8");
  assert.match(source,/ht-clock-digits\{flex:1/);
  assert.match(source,/flex:0 0 var\(--mini-band\)/);
});
