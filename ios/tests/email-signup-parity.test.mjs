import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";
import vm from "node:vm";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const source = read("../src/emailSignup.ts")
  .replace(/^import .*;\r?$/gm, "")
  .replace(/^export /gm, "");
const script = stripTypeScriptTypes(source) + "\nsubscribeToPrayerEmails;";
const location = {latitude: 42.3, longitude: -83.0, timezone: "America/Toronto", city: "Windsor"};

function client(result) {
  const requests = [];
  const subscribe = vm.runInNewContext(script, {
    Constants: {expoConfig: {extra: {pushApiUrl: "https://example.invalid/"}}},
    getInstallationId: async () => "fixture-installation",
    detectPrayerLocation: async () => location,
    anyPrayerAlertEnabled: () => true,
    fetch: async (...args) => { requests.push(args); return result; },
  });
  return { subscribe, requests };
}

test("confirmation is shown only for a successful signup response", async () => {
  const { subscribe, requests } = client({ok: true, status: 200, json: async () => ({ok: true, verificationRequired: true})});
  const {result} = await subscribe("  person@example.invalid  ", "en", {}, location);
  assert.equal(result.verificationRequired, true);
  assert.equal(requests[0][0], "https://example.invalid/email/subscribers");
  assert.equal(JSON.parse(requests[0][1].body).email, "person@example.invalid");
});

test("a rejected or malformed signup cannot trigger a confirmation receipt", async () => {
  for (const result of [
    {ok: true, status: 200, json: async () => ({ok: false, error: "not saved"})},
    {ok: true, status: 200, json: async () => { throw new Error("not JSON"); }},
    {ok: false, status: 503, json: async () => ({ok: false})},
  ]) await assert.rejects(client(result).subscribe("person@example.invalid", "en", {}, location), /not saved|Email signup failed/);
});

test("the Save action is outside the scroll region and within a keyboard-aware modal", () => {
  const form = read("../src/EmailSignupCard.tsx");
  const modal = read("../AppWithEmail.tsx");
  assert.match(form, /<\/ScrollView>\s*<View testID="prayer-email-footer"/);
  assert.match(form, /testID="prayer-email-save"/);
  assert.match(modal, /<KeyboardAvoidingView[^>]*>[\s\S]*<EmailSignupCard [\s\S]*<\/KeyboardAvoidingView>/);
});
