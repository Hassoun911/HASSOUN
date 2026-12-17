const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const { transformSync } = require("@babel/core");
const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

function load(file, imports, globals = {}) {
  const { code } = transformSync(read(file), {
    filename: file, configFile: false, babelrc: false,
    plugins: [
      ["@babel/plugin-transform-typescript", { allExtensions: true, isTSX: file.endsWith(".tsx") }],
      ["@babel/plugin-transform-react-jsx", { runtime: "automatic" }],
      "@babel/plugin-transform-modules-commonjs"
    ]
  });
  const exports = {};
  vm.runInNewContext(code, { exports, require: n => imports[n] ?? {}, ...globals });
  return exports;
}

function find(node, id) {
  if (Array.isArray(node)) return node.map(child => find(child, id)).find(Boolean);
  return node?.props?.testID === id ? node : node?.props && find(node.props.children, id);
}

test("Home opens the shared form in both languages and hides it when unavailable", () => {
  const jsx = (type, props) => ({ type, props });
  const { default: Home } = load("src/HomePrayerPage.tsx", {
    react: { useEffect() {}, useMemo: f => f(), useRef: current => ({ current }), useState: v => [v, () => {}] },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { Animated: { Value: class {} }, StyleSheet: { create: s => s } },
    "./time": { dateKeyInZone: () => "2026-12-16" },
    "./types": { PRAYER_KEYS: [] }
  });
  let opens = 0;
  const props = { context: null, preferences: {}, onOpenEmailAlerts: () => opens++ };
  for (const [locale, label] of [["en", "Prayer email alerts"], ["ar", "تنبيهات الصلاة عبر البريد"]]) {
    const card = find(Home({ ...props, locale }), "home-prayer-email-alerts");
    assert.equal(card.props.accessibilityLabel, label);
    card.props.onPress();
  }
  assert.equal(opens, 2);
  assert.equal(find(Home({ ...props, locale: "en", onOpenEmailAlerts: undefined }), "home-prayer-email-alerts"), undefined);
  assert.match(read("App.tsx"), /<HomePrayerPage[\s\S]*?onOpenEmailAlerts=\{onOpenEmailAlerts\}/);
  assert.match(read("App.tsx"), /<Pressable onPress=\{onOpenEmailAlerts\}/);
});

test("Shared signup only reports success when the backend accepts it", async () => {
  let payload = { ok: false };
  const seen = [];
  const { subscribeToPrayerEmails } = load("src/emailSignup.ts", {
    "expo-constants": { expoConfig: { extra: { pushApiUrl: "https://example.invalid" } } },
    "./alertPreferences": { anyPrayerAlertEnabled: () => true },
    "./installation": { getInstallationId: async () => "test-installation" }
  }, { fetch: async (url, init) => { seen.push({ url, init }); return { ok: true, status: 200, json: async () => payload }; } });
  const args = ["test@example.invalid", "en", {}, { latitude: 42, longitude: -83, timezone: "America/Toronto" }];
  await assert.rejects(subscribeToPrayerEmails(...args), /Email signup failed/);
  payload = { ok: true, verificationRequired: true };
  assert.equal((await subscribeToPrayerEmails(...args)).result.verificationRequired, true);
  assert.equal(seen.length, 2);
  for (const { url, init } of seen) {
    assert.equal(url, "https://example.invalid/email/subscribers");
    assert.equal(init.method, "POST");
    assert.equal(JSON.parse(init.body).preferences.prayerAlerts, true);
  }
});
