import assert from "node:assert/strict";
import { test } from "node:test";
import { formatHijriDate, nextScheduleDay, upcomingPrayer } from "../app/homePrayerDisplay.ts";

const today = { fajr: "06:21", dhuhr: "12:27", asr: "14:43", maghrib: "17:04", isha: "18:25" };
const tomorrow = { ...today, fajr: "06:22" };

test("Windsor Dec 15 uses Rajab and AH, including on Arabic view", () => {
  assert.equal(formatHijriDate("2026-12-15", "en"), "Rajab 6, 1448 AH");
  assert.equal(formatHijriDate("2026-12-15", "ar"), "٦ رجب ١٤٤٨ هـ");
});

test("after Isha card and countdown both use tomorrow, not today's Fajr", () => {
  const elapsed = 21 * 3600 + 30 * 60 + 44;
  assert.deepEqual(upcomingPrayer(today, tomorrow, elapsed),
    { key: "fajr", time: "06:22", seconds: 8 * 3600 + 51 * 60 + 16, dayOffset: 1 });
});

test("before Isha, next-prayer time still uses today's schedule", () => {
  assert.deepEqual(upcomingPrayer(today, tomorrow, 18 * 3600),
    { key: "isha", time: "18:25", seconds: 25 * 60, dayOffset: 0 });
});

test("missing tomorrow does not display today's Fajr as tomorrow", () => {
  assert.deepEqual(upcomingPrayer(today, undefined, 23 * 3600),
    { key: "fajr", time: null, seconds: null, dayOffset: 1 });
});

test("lookup crosses month and year by calendar date", () => {
  assert.equal(nextScheduleDay("2026-12-31"), "2027-01-01");
  assert.equal(nextScheduleDay("2026-03-08"), "2026-03-09");
});
