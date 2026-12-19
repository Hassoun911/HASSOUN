import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const settings = readFileSync(new URL("../src/SettingsHub.tsx", import.meta.url), "utf8");
const displays = readFileSync(new URL("../src/IosDisplaysSettings.tsx", import.meta.url), "utf8");

test("all three new Settings rows open their reachable iOS routes", () => {
  for (const route of ["prayerCalculation", "displays", "voiceAssistants"]) {
    assert.ok(settings.includes('onPress={() => setPage("' + route + '")}'));
    assert.ok(settings.includes('if (page === "' + route + '")'));
  }
  assert.match(settings, /<PrayerCalculationSettingsPage[^\n]+onApply=\{onPrayerCalculationChanged\}/);
  assert.match(settings, /<IosDisplaysSettings[^\n]+onBack=/);
  assert.match(settings, /<NearbyMosquesPage/);
});

test("setup actions make browser handoffs explicit without Android-only permission copy", () => {
  for (const route of ["pair/", "devices/", ""]) {
    assert.ok(displays.includes('"https://hassoun.app/masjid-tv/' + route + '"'));
  }
  assert.ok(displays.includes("Use the same browser"));
  assert.ok(settings.includes("Open Alexa setup in browser"));
  assert.doesNotMatch(settings, /Android speech recognition|Notifications & exact alarms|Connect Hassoun to Alexa and Google Home/);
});

test("iPhone does not offer the Android-only microphone tests", () => {
  const classroom = readFileSync(new URL("../src/quran/AlHafizClassroom.tsx", import.meta.url), "utf8");
  const appConfig = readFileSync(new URL("../app.config.ts", import.meta.url), "utf8");
  assert.match(classroom, /QuranSpeech \? <Pressable[^\n]*startTest\("card"\)/);
  assert.match(classroom, /QuranSpeech \? <Pressable[^\n]*startTest\("lesson"\)/);
  assert.match(appConfig, /microphonePermission: false, enableBackgroundPlayback: true/);
  assert.doesNotMatch(appConfig, /NSSpeechRecognitionUsageDescription/);
});
