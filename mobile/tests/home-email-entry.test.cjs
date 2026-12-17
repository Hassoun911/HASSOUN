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

test("After Isha only the hero marks tomorrow’s Fajr; daytime still marks the next row", () => {
  const jsx = (type, props) => ({ type, props });
  const { default: Home } = load("src/HomePrayerPage.tsx", {
    react: { useEffect() {}, useMemo: f => f(), useRef: current => ({ current }), useState: v => [v, () => {}] },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { Animated: { Value: class {} }, StyleSheet: { create: s => s } },
    "./time": {
      dateKeyInZone: () => "2026-12-16",
      addDateDays: (_, offset) => offset ? "2026-12-17" : "2026-12-16",
      localToDateInZone: (day, time) => new Date(Date.now() + (day === "2026-12-17" || time === "12:28" ? 60_000 : -60_000)),
      formatPrayerTime: v => v
    },
    "./types": { PRAYER_KEYS: ["fajr", "dhuhr", "asr", "maghrib", "isha"] }
  });
  function labels(node) {
    if (typeof node === "string") return [node];
    if (Array.isArray(node)) return node.flatMap(labels);
    return node?.props ? labels(node.props.children) : [];
  }
  function screen(dhuhr) {
    const times = { fajr: "06:22", dhuhr, asr: "14:44", maghrib: "17:04", isha: "18:25" };
    const preferences = Object.fromEntries(Object.keys(times).map(prayer => [prayer, { athan: true }]));
    return labels(Home({ locale: "en", preferences, context: {
      location: { timezone: "America/Toronto" },
      prayerTimes: { "2026-12-16": times, "2026-12-17": { ...times, fajr: "06:23" } }
    } }));
  }
  const evening = screen("12:29");
  assert.ok(evening.includes("06:22") && evening.includes("06:23") && evening.includes("Tomorrow"));
  assert.equal(evening.includes("NEXT"), false);
  assert.equal(evening.includes("NEXT • TOMORROW"), false);
  const daytime = screen("12:28");
  assert.equal(daytime.filter(s => s === "NEXT").length, 1);
  assert.equal(daytime.includes("Tomorrow"), false);
});

test("Launch types both lines and dismisses once without waiting for a native animation", () => {
  const jsx = (type, props) => ({ type, props });
  const timers = [];
  let cleanup, completed = 0, stopped = 0, faded = 0, typed = 0;
  const { default: Splash } = load("src/HassounSplashAnimation.tsx", {
    react: { useRef: current => ({ current }), useState: () => [typed, value => typed = value], useEffect: effect => { if (!cleanup) cleanup = effect(); } },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { AccessibilityInfo: { isReduceMotionEnabled: async () => false }, Animated: { Value: class {}, timing: () => ({ start: () => faded++, stop: () => stopped++ }) }, StyleSheet: { create: s => s } },
    "../assets/hassoun-logo.png": 1
  }, { setTimeout: (fn, delay) => { const job = { fn, delay }; timers.push(job); return job; }, clearTimeout: job => { job.cancelled = true; } });
  const onFinished = () => completed++;
  const node = Splash({ onFinished });
  assert.equal(node.props.children[0].props.children.props.source, 1);
  assert.equal(node.props.pointerEvents, "none");
  timers[0].fn();
  const captions = () => Splash({ onFinished }).props.children[1].props.children.map(n => n.props.children);
  assert.deepEqual(Array.from(captions()), ["ص", "S"]);
  assert.ok(timers.at(-1).delay < 850);
  for (const timer of timers.slice(1)) timer.fn();
  assert.deepEqual(Array.from(captions()), ["صدقة جارية", "Sadaqa Jaria"]);
  assert.equal(faded, 1);
  assert.equal(completed, 1);
  cleanup();
  assert.ok(timers.every(job => job.cancelled));
  assert.equal(stopped, 1);
  assert.match(read("AppRoot.tsx"), /<HassounSplashAnimation onFinished=\{dismissStartup\}/);
  assert.doesNotMatch(read("App.tsx"), /HassounSplashAnimation|startupSplashVisible/);
});

test("Reduced motion shows the complete bilingual caption without a typing animation", async () => {
  const jsx = (type, props) => ({ type, props });
  const timers = [];
  let cleanup, typed = 0, completed = 0, fades = 0;
  const { default: Splash } = load("src/HassounSplashAnimation.tsx", {
    react: { useRef: current => ({ current }), useState: () => [typed, v => typed = v], useEffect: effect => { if (!cleanup) cleanup = effect(); } },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { AccessibilityInfo: { isReduceMotionEnabled: async () => true }, Animated: { Value: class { setValue() {} }, timing: () => ({ start: () => fades++, stop() {} }) }, StyleSheet: { create: s => s } },
    "../assets/hassoun-logo.png": 1
  }, { setTimeout: (fn, delay) => { const job = { fn, delay }; timers.push(job); return job; }, clearTimeout: job => { job.cancelled = true; } });
  const onFinished = () => completed++;
  Splash({ onFinished });
  await Promise.resolve();
  const captions = Splash({ onFinished }).props.children[1].props.children.map(n => n.props.children);
  assert.deepEqual(Array.from(captions), ["صدقة جارية", "Sadaqa Jaria"]);
  assert.ok(timers.slice(0, -1).every(t => t.cancelled));
  timers.at(-1).fn();
  assert.equal(fades, 0);
  assert.equal(completed, 1);
  cleanup();
});

test("Home shows the Calendar’s next event and opens the full calendar on tap", () => {
  const events = load("src/islamicEvents.ts", {});
  const timeline = events.islamicEventTimeline("2026-12-16");
  assert.equal(timeline.next.id,"isra-miraj");
  assert.equal(timeline.next.dateKey,"2027-01-05");
  assert.equal(timeline.daysUntilNext,20);
  const jsx = (type, props) => ({ type, props });
  const { default: Home } = load("src/HomePrayerPage.tsx", {
    react: { useEffect(){}, useMemo: f => f(), useRef: current => ({ current }), useState: v => [v, () => {}] },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { Animated: { Value: class {} }, StyleSheet: { create: s => s } },
    "./time": { dateKeyInZone: () => "2026-12-16" },
    "./types": { PRAYER_KEYS: [] }, "./islamicEvents": events
  });
  const labels = node => typeof node === "string" ? [node] : Array.isArray(node) ? node.flatMap(labels) : node?.props ? labels(node.props.children) : [];
  let opened=0;
  let openedQibla=0;
  for (const locale of ["en", "ar"]) {
    const home = Home({locale,context:null,preferences:{},nextIslamicEvent:timeline.next,nextIslamicDays:timeline.daysUntilNext,onOpenEvents:()=>opened++,onOpenQibla:()=>openedQibla++});
    const row = find(home,"home-calendar-qibla-row");
    assert.equal(row.props.style[0].flexDirection,"row");
    assert.equal(row.props.style[1].direction,locale === "ar" ? "rtl" : "ltr");
    const card = find(row,"home-next-islamic-event");
    const qibla = find(row,"home-qibla-shortcut");
    assert.deepEqual(Array.from(labels(qibla)),[locale === "ar" ? "القبلة" : "Qibla"]);
    assert.equal(qibla.props.accessibilityRole,"button");
    qibla.props.onPress();
    const content=labels(card).join(" ");
    assert.ok(content.includes(timeline.next.name[locale]));
    assert.ok(content.includes(events.islamicEventCountdown(20,locale)));
    assert.ok(content.includes(timeline.next.note[locale]));
    card.props.onPress();
  }
  assert.equal(opened,2);
  assert.equal(openedQibla,2);
  const fallback = Home({locale:"en",context:null,preferences:{},nextIslamicEvent:null,nextIslamicDays:null});
  assert.equal(find(fallback,"home-calendar-qibla-row").props.children.length,2);
  assert.ok(labels(find(fallback,"home-next-islamic-event")).includes("View upcoming dates"));
  assert.match(read("App.tsx"), /onOpenEvents=\{\(\) => setActiveTab\("events"\)\}/);
});
