import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {test} from "node:test";
import {tabletFinalCountdown} from "../app/masjid-tv/tablet-countdown.ts";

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
