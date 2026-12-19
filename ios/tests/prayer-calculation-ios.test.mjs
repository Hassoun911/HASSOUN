import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { localPrayerDay } from "../src/localPrayerCalculation.ts";

const date = new Date("2026-12-18T12:00:00Z");
const offsets = { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 };
const all = (prefs) => localPrayerDay(date, 43.65, -79.38, "America/Toronto", { method: 3, school: 0, highLatitude: 3, offsets, ...prefs });
const minutes = (t) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]);

test("Asr is after solar noon and before sunset for both schools", () => {
  const standard = all({});
  const hanafi = all({ school: 1 });
  assert.ok(standard.dhuhr < standard.asr && standard.asr < hanafi.asr && hanafi.asr < hanafi.maghrib);
});

test("manual method and bounded minute shifts change calculated times independently", () => {
  const standard = all({});
  const isna = all({ method: 2 });
  assert.ok(isna.fajr > standard.fajr && isna.isha < standard.isha);
  const tuned = all({ offsets: { ...offsets, fajr: -3, dhuhr: 4 } });
  assert.equal(minutes(tuned.fajr), minutes(standard.fajr) - 3);
  assert.equal(minutes(tuned.dhuhr), minutes(standard.dhuhr) + 4);
  assert.equal(tuned.asr, standard.asr);
  assert.equal(tuned.maghrib, standard.maghrib);
  assert.equal(tuned.isha, standard.isha);
});

test("unsupported polar daylight returns no calculated timetable", () => {
  assert.equal(localPrayerDay(new Date("2026-06-22T12:00:00Z"), 82, 23, "UTC", { method: 3, school: 0, highLatitude: 3, offsets }), null);
});

test("official online timetable is not overwritten by a custom calculation", () => {
  const source = readFileSync(new URL("../src/prayerData.ts", import.meta.url), "utf8");
  const region = source.slice(source.indexOf("const nearWindsor"), source.indexOf("const nextData"));
  assert.match(region, /prefs && !nearWindsor/);
  assert.match(region, /prefs && \(currentData.source === "aladhan"/);
  assert.doesNotMatch(region, /currentData.source === "windsor_islamic_association"\)/);
});

test("Umm al-Qura uses 90 minutes outside Ramadan and 120 during Ramadan", () => {
  const settings = { method: 4, school: 0, highLatitude: 3, offsets };
  const day = (d) => localPrayerDay(new Date(d + "T12:00:00Z"), 21.42, 39.83, "Asia/Riyadh", settings);
  const ordinary = day("2026-12-18");
  const ramadan = day("2027-02-15");
  assert.equal(minutes(ordinary.isha) - minutes(ordinary.maghrib), 90);
  assert.equal(minutes(ramadan.isha) - minutes(ramadan.maghrib), 120);
});

test("high-latitude rules give different times with valid daylight geometry", () => {
  const settings = { method: 3, school: 0, highLatitude: 3, offsets };
  const summer = new Date("2026-06-22T12:00:00Z");
  const day = (highLatitude) => localPrayerDay(summer, 52.52, 13.40, "Europe/Berlin", { ...settings, highLatitude });
  const angle = day(3);
  const seventh = day(2);
  assert.ok(seventh.fajr > angle.fajr);
  assert.ok(seventh.isha < angle.isha);
});
