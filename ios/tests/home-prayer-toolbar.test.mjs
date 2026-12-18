import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../src/HomePrayerPanel.tsx", import.meta.url), "utf8");

test("Prayer Times shows three separately identifiable controls with accessible labels", () => {
  const toolbar = source.slice(source.indexOf("<ScheduleControl testID="), source.indexOf("<Text style={styles.hint}>"));
  assert.deepEqual([...toolbar.matchAll(/testID="(home-prayer-[a-z]+)"/g)].map(([, id]) => id),
    ["home-prayer-layout", "home-prayer-weekly", "home-prayer-monthly"]);
  assert.match(toolbar, /"التخطيط" : "Layout"[\s\S]*?onPress=\{toggleLayout\}/);
  assert.match(toolbar, /"أسبوعي" : "Weekly"\} icon="week"[\s\S]*?setScheduleMode\("week"\); setPeriodOffset\(0\)/);
  assert.match(toolbar, /"شهري" : "Monthly"\} icon="month"[\s\S]*?setScheduleMode\("month"\); setPeriodOffset\(0\)/);
  assert.match(source, /accessibilityRole="button" accessibilityLabel=\{accessibilityLabel\}/);
  assert.doesNotMatch(toolbar, /[▤▥▦]|>31</);
});

test("Weekly and monthly previews are visually distinct without a font glyph or new asset", () => {
  assert.match(source, /length: icon === "month" \? 2 : 1/);
  assert.match(source, /icon === "columns" && styles.layoutIconColumns/);
  assert.match(source, /scheduleControl: \{[^\n]*minHeight: 53/);
});
