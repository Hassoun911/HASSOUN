const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const native = fs.readFileSync(path.join(__dirname,'../modules/hassoun-widget/android/src/main/java/ca/wopt/hassounwidget/HassounPrayerWidgetProvider.kt'),'utf8');
const preview = fs.readFileSync(path.join(__dirname,'../src/PrayerWidgetPreview.tsx'),'utf8');
test('Widget uses saved app locale rather than the launcher locale', () => {
  assert.ok(native.includes('setLayoutDirection", if (locale == "ar") View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR'));
  assert.ok(native.includes('\\u2066$time\\u2069'));
});
test('Location switch governs both header and fallback with no duplicate city', () => {
  assert.ok(native.includes('if (showLocation && locationInHeader) View.VISIBLE'));
  assert.ok(native.includes('if (!hideDates && showLocation && !locationInHeader) View.VISIBLE'));
  assert.ok(preview.includes('location && locationInHeader'));
  assert.ok(preview.includes('location && !locationInHeader'));
});
test('Circle, Pill and Minimal have separate home widget treatments', () => {
  assert.ok(native.includes('layout == "full" && fit.height >= 180'));
  assert.ok(native.includes('homeCircle -> R.drawable.hassoun_widget_home_countdown_outline'));
  assert.ok(native.includes('effectiveCountdown == "minimal" -> R.drawable.hassoun_widget_countdown_minimal'));
  assert.ok(native.includes('else -> R.drawable.hassoun_widget_timer_mock'));
  assert.ok(preview.includes('outlineOnly'));
});