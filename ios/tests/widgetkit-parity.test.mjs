import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";
import vm from "node:vm";

const raw = readFileSync(new URL("../modules/hassoun-widget/index.ts", import.meta.url), "utf8");
const source = stripTypeScriptTypes(raw.replace(/^import .*;\r?$/gm, "").replace(/^export default HassounWidget;\s*$/m, "HassounWidget;").replace(/^export /gm, ""));

test("widget uses persisted preferences and caller's location without writing to a live account", async () => {
  const written = [];
  const pref = { showCountdown: false, showLocation: true, showAllPrayers: false, timeSize: "small" };
  const entries = [];
  const zones = [];
  const widget = vm.runInNewContext(source, {
    AsyncStorage: {getItem: async () => JSON.stringify(pref), setItem: async (key, value) => written.push([key, JSON.parse(value)])},
    Platform: {OS: "ios", Version: "18.0"},
    HassounPrayerWidget: {updateTimeline: timeline => entries.push(...timeline), reload: () => undefined},
    windsorDateKey: (_date, zone) => { zones.push(zone); return "2026-12-18"; },
    addDateDays: (date, offset) => offset === 0 ? date : "2026-12-19",
    windsorLocalToDate: (_date, time) => new Date(Date.now() + 3600000 + Number(time.slice(0, 2)) * 60000)
  });
  const preferences = await widget.loadPreferences();
  assert.equal(preferences.showLocation, true);
  assert.equal(preferences.showAllPrayers, false);
  const day = {fajr:"05:10", dhuhr:"12:05", asr:"15:20", maghrib:"18:40", isha:"20:01"};
  widget.syncPrayerSchedule(JSON.stringify({"2026-12-18":day}), "en", {timeZone:"America/Detroit", locationLabel:"Detroit"});
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(zones, ["America/Detroit"]);
  assert.equal(entries[0].props.location, "Detroit");
  assert.equal(entries[0].props.showCountdown, false);
  assert.equal(entries[0].props.dhuhr, "12:05");
  assert.equal(entries[0].props.isha, "8:01");
  widget.setPreferences({...preferences, showCountdown:true});
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(entries.at(-1).props.showCountdown, true);
  assert.equal(written[0][1].showCountdown, true);
});
