const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

test("prayer email Save lives outside the scroll and inside safe-area modal", () => {
  const read = name => fs.readFileSync(path.join(__dirname, "..", name), "utf8");
  const form = read("src/EmailSignupCard.tsx");
  const modal = read("AppWithEmail.tsx");
  const email = form.indexOf("<TextInput");
  const grid = form.indexOf("<PrayerAlertPreferenceGrid");
  const start = form.indexOf('testID="prayer-email-scroll"');
  const end = form.indexOf("</ScrollView>", start);
  const footer = form.indexOf('testID="prayer-email-footer"');
  const save = form.indexOf('testID="prayer-email-save"');
  assert.ok(start >= 0 && start < email && email < grid && grid < end && end < footer && footer < save);
  assert.match(form.slice(footer), /onPress=\{submit\}/);
  assert.match(form.slice(footer), /accessibilityRole="alert"/);
  assert.equal(form.split("onPress={submit}").length, 2);
  assert.match(modal, /<SafeAreaView style=\{styles.modalSafe\}[\s\S]*<EmailSignupCard[\s\S]*<\/SafeAreaView>/);
  assert.doesNotMatch(modal, /<ScrollView/);
});