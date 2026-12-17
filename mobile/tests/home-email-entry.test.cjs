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

test("Home community cards preserve directions, directory and the shared email form", () => {
  const jsx = (type, props) => ({ type, props });
  const localeModules = { "react/jsx-runtime": { jsx, jsxs: jsx } };
  let opens = 0, browses = 0, direction;
  let width = 393, fontScale = 1, enabled = true, hasMosque = true, idx = 0;
  const mosque = { latitude: 42, longitude: -83, distanceKm: 2.4, name: "Test Mosque" };
  const native = { StyleSheet: { create: s => s }, useWindowDimensions: () => ({ width, fontScale }),
    Linking: { openURL: url => { direction = url; } } };
  const { default: Community } = load("src/HomeCommunityCards.tsx", {
    react: { useState: () => [[enabled, hasMosque ? mosque : null, "location"][idx++], () => {}], useEffect() {} },
    ...localeModules, "react-native": native,
    "./mosqueDirections": load("src/mosqueDirections.ts", { "react-native": native })
  });
  const props = { onOpenEmailAlerts: () => opens++, onOpenNearbyMosques: () => browses++ };
  const draw = (locale, other={}) => { idx=0; return Community({ ...props, locale, ...other }); };
  for (const [locale, label] of [["en", "Prayer email alerts"], ["ar", "تنبيهات الصلاة عبر البريد"]]) {
    const cards = draw(locale);
    assert.equal(cards.props.style[0].flexDirection, "row");
    const email = find(cards, "home-prayer-email-alerts");
    assert.equal(email.props.accessibilityLabel, label);
    email.props.onPress();
    find(cards, "home-mosque-show-more").props.onPress();
    find(cards, "home-mosque-directions").props.onPress();
  }
  assert.equal(opens, 2);
  assert.equal(browses, 2);
  assert.equal(direction, "https://www.google.com/maps/dir/?api=1&destination=42%2C-83&travelmode=driving");
  width = 318;
  assert.equal(draw("en").props.style[1].flexDirection, "column");
  width = 393; fontScale = 1.5;
  assert.equal(draw("en").props.style[1].flexDirection, "column");
  hasMosque = false;
  assert.equal(find(draw("en"), "home-mosque-directions"), undefined);
  assert.ok(find(draw("en"), "home-mosque-show-more"));
  enabled = false;
  assert.equal(find(draw("en"), "home-nearest-mosque"), undefined);
  assert.ok(find(draw("en"), "home-prayer-email-alerts"));
  assert.equal(find(draw("en", { onOpenEmailAlerts: undefined }), "home-prayer-email-alerts"), undefined);
  assert.match(read("src/HomePrayerPage.tsx"), /<HomeCommunityCards[\s\S]*?onOpenEmailAlerts=\{onOpenEmailAlerts\}/);
  assert.match(read("App.tsx"), /<HomePrayerPage[\s\S]*?onOpenEmailAlerts=\{onOpenEmailAlerts\}/);
  assert.match(read("App.tsx"), /onOpenNearbyMosques=\{\(\) => setActiveTab\("mosques"\)\}/);
  assert.match(read("App.tsx"), /activeTab === "mosques"\s+\? <NearbyMosquesPage[^>]+onBack=\{\(\) => setActiveTab\("home"\)\}/);
  assert.match(read("src/NearbyMosquesPage.tsx"), /Location\.requestForegroundPermissionsAsync\(\)/);
});

test("Returning to Home after the directory grants permission fetches the nearest mosque anew", async () => {
  let granted = false, requests = 0, lookups = 0;
  const mosque = { latitude: 42, longitude: -83, distanceKm: 2.4, name: "Test Mosque" };
  const jsx = (type, props) => ({ type, props });
  const location = {
    getForegroundPermissionsAsync: async () => ({ granted }),
    requestForegroundPermissionsAsync: async () => { requests++; granted = true; return { granted }; },
    getLastKnownPositionAsync: async () => ({ coords: mosque })
  };
  const all = [];
  function mount() {
    let i = 0;
    const state = [true, null, "loading"], effects = [];
    const { default: Community } = load("src/HomeCommunityCards.tsx", {
      react: {
        useState: () => { const index = i++; return [state[index], value => { state[index] = value; }]; },
        useEffect: effect => { effects.push(effect); }
      },
      "expo-location": location,
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "react-native": { StyleSheet: { create: s => s }, useWindowDimensions: () => ({ width: 390, fontScale: 1 }) },
      "./NearbyMosquesPage": { findNearbyMosques: async () => { lookups++; return [mosque]; } },
      "./nearestMosquePreference": { loadShowNearestMosqueOnHome: async () => true, subscribeShowNearestMosqueOnHome: () => () => {} }
    }, { setTimeout, clearTimeout });
    const render = () => { i = 0; return Community({ locale: "en", onOpenNearbyMosques() {} }); };
    render();
    const dispose = effects.map(effect => effect());
    all.push(...dispose);
    return { render, state };
  }
  try {
    const before = mount();
    await new Promise(setImmediate);
    assert.equal(before.state[2], "location");
    assert.equal(requests, 0);
    assert.equal(lookups, 0);
    assert.ok(find(before.render(), "home-mosque-show-more"));
    all.splice(0).forEach(cleanup => cleanup?.());
    await location.requestForegroundPermissionsAsync();
    const after = mount();
    await new Promise(setImmediate);
    assert.equal(lookups, 1);
    assert.equal(after.state[1], mosque);
    assert.ok(find(after.render(), "home-mosque-directions"));
  } finally { all.forEach(cleanup => cleanup?.()); }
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

test("After Isha the matching Fajr card uses tomorrow’s actual time; daytime still marks the next row", () => {
  const jsx = (type, props) => ({ type, props });
  const { default: Home } = load("src/HomePrayerPage.tsx", {
    react: { useEffect() {}, useMemo: f => f(), useRef: current => ({ current }), useState: v => [v, () => {}] },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { Animated: { Value: class {} }, StyleSheet: { create: s => s }, useWindowDimensions: () => ({width: 393, fontScale: 1}) },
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
  assert.ok(!evening.includes("06:22") && evening.includes("06:23") && evening.includes("Tomorrow"));
  assert.equal(evening.filter(x=>x==="NEXT").length,1);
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
    "react-native": { useWindowDimensions: () => ({ width: 393 }), AccessibilityInfo: { isReduceMotionEnabled: async () => false }, Animated: { Value: class {}, timing: () => ({ start: () => faded++, stop: () => stopped++ }) }, StyleSheet: { create: s => s } },
    "../assets/hassoun-logo.png": 1
  }, { setTimeout: (fn, delay) => { const job = { fn, delay }; timers.push(job); return job; }, clearTimeout: job => { job.cancelled = true; } });
  const onFinished = () => completed++;
  const node = Splash({ onFinished });
  assert.equal(node.props.children[0].props.children.props.source, 1);
  assert.equal(node.props.pointerEvents, "none");
  timers[0].fn();
  const captions = () => Splash({ onFinished }).props.children[1];
  const ar = () => captions().props.children[0].props.children;
  const en = () => captions().props.children[1].props.children;
  assert.equal(captions().props.accessibilityLabel, "صدقة جارية · Sadaqa Jaria");
  assert.ok(ar().props.style[1].width > 0 && ar().props.style[1].width < 222);
  assert.ok(en().props.style[1].width > 0 && en().props.style[1].width < 138);
  assert.equal(ar().props.children.props.style.end, 0);
  assert.equal(en().props.children.props.style.start, 0);
  for (const layer of [ar(), en()]) {
    const uri = layer.props.children.props.source.uri;
    assert.match(uri, /^data:image\/png;base64,/);
    assert.equal(Buffer.from(uri.split(",")[1], "base64").subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  }
  assert.ok(timers.at(-2).delay - timers.at(-3).delay >= 1500);
  for (const timer of timers.slice(1, -2)) timer.fn();
  assert.equal(completed, 0);
  assert.equal(faded, 0);
  timers.at(-2).fn();
  timers.at(-1).fn();
  assert.equal(ar().props.style[1].width, 222);
  assert.equal(en().props.style[1].width, 138);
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
    "react-native": { useWindowDimensions: () => ({ width: 393 }), AccessibilityInfo: { isReduceMotionEnabled: async () => true }, Animated: { Value: class { setValue() {} }, timing: () => ({ start: () => fades++, stop() {} }) }, StyleSheet: { create: s => s } },
    "../assets/hassoun-logo.png": 1
  }, { setTimeout: (fn, delay) => { const job = { fn, delay }; timers.push(job); return job; }, clearTimeout: job => { job.cancelled = true; } });
  const onFinished = () => completed++;
  Splash({ onFinished });
  await Promise.resolve();
  const caption = Splash({ onFinished }).props.children[1];
  assert.equal(caption.props.accessibilityLabel, "صدقة جارية · Sadaqa Jaria");
  const widths = caption.props.children.map(n => n.props.children.props.style[1].width);
  assert.deepEqual(Array.from(widths), [222, 138]);
  assert.ok(timers.slice(0, -1).every(t => t.cancelled));
  assert.ok(timers.at(-1).delay >= 1500);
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
    "react-native": { Animated: { Value: class {} }, StyleSheet: { create: s => s }, useWindowDimensions: () => ({width: 393, fontScale: 1}) },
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

test("Home remembers the last layout, falls back for larger text and pulses only the next prayer", async () => {
  const jsx = (type, props) => ({ type, props });
  const preferences = {};
  const times = { fajr: "06:22", dhuhr: "12:28", asr: "14:44", maghrib: "17:04", isha: "18:25" };
  const keys = Object.keys(times);
  const date = new Date("2026-12-16T19:34:00Z");
  class TestDate extends Date {
    constructor(...args) { super(...(args.length ? args : [date.getTime()])); }
  }
  for (const prayer of keys) preferences[prayer] = { athan: true };
  let stored, state, refs, si, ri, effects, alert, width=393, fontScale=1, seconds=601;
  const saves = [], toggles = [];
  const { default: Home } = load("src/HomePrayerPage.tsx", {
    react: {
      useEffect: f => effects.push(f),
      useMemo: f => f(),
      useRef: value => { const i=ri++; return refs[i] ?? (refs[i] = { current: value }); },
      useState: initial => {
        const i=si++;
        if (!(i in state)) state[i]=initial;
        return [state[i],value => state[i]=value];
      }
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      Animated: { Value: class {} }, StyleSheet: { create: s => s },
      useWindowDimensions: () => ({ width, fontScale }),
      Alert: { alert: (...args) => alert=args }
    },
    "@react-native-async-storage/async-storage": {
      getItem: async key => { assert.equal(key,"hassoun:home-prayer-layout:v1"); return stored; },
      setItem: async (key,value) => { assert.equal(key,"hassoun:home-prayer-layout:v1"); saves.push(value); stored=value; }
    },
    "./time": {
      dateKeyInZone: () => "2026-12-16",
      addDateDays: (_,n) => n ? "2026-12-17" : "2026-12-16",
      localToDateInZone: (day,time) => new Date(+date + 1000 * (day === "2026-12-17" || time === "14:44" ? seconds : -20)),
      formatPrayerTime: v => v + (v === "06:22" ? " a.m." : " p.m.")
    },
    "./types": { PRAYER_KEYS: keys }
  }, { Date: TestDate });
  // Keep a small hook fixture for render, remount and AsyncStorage restoration.
  const remount = () => { state=[];refs=[]; };
  function render(locale="en",tomorrow=false) {
    si=0;ri=0;effects=[];
    return Home({ locale, preferences, onTogglePrayerAudio: key => toggles.push(key), context: {
      location: { timezone: "America/Toronto" },
      prayerTimes: { "2026-12-16": tomorrow ? { ...times, asr: "14:45" } : times, "2026-12-17": times }
    } });
  }
  const urgent = node => {
    if (Array.isArray(node)) return node.some(urgent);
    return node?.type?.name === "UrgentPrayerBorder" || !!node?.props && urgent(node.props.children);
  };
  remount();
  let screen=render();
  assert.ok(find(screen,"home-prayer-card-asr"));
  assert.equal(urgent(screen),false);
  seconds=600;
  screen=render();
  assert.equal(urgent(find(screen,"home-prayer-card-asr")),true);
  assert.equal(urgent(find(screen,"home-prayer-card-fajr")),false);
  const layoutButton = () => find(render(),"home-prayer-layout-shortcut");
  assert.equal(layoutButton().props.accessibilityLabel,"Switch to Five across");
  layoutButton().props.onPress();
  assert.ok(find(render(),"home-prayer-tile-asr"));
  assert.equal(layoutButton().props.accessibilityLabel,"Switch to Stacked");
  assert.equal(find(render(),"home-layout-picker"),undefined);
  layoutButton().props.onPress();
  assert.ok(find(render(),"home-prayer-card-asr"));
  layoutButton().props.onPress();
  await new Promise(setImmediate);
  assert.deepEqual(saves,["five-across","stacked","five-across"]);
  remount();
  render();
  effects[0]();
  await new Promise(setImmediate);
  screen=render("ar");
  assert.ok(find(screen,"home-prayer-tile-asr"));
  assert.equal(find(screen,"home-prayer-list").props.style[1].direction,"rtl");
  assert.equal(urgent(find(screen,"home-prayer-tile-asr")),true);
  assert.equal(urgent(find(screen,"home-prayer-tile-fajr")),false);
  find(screen,"home-prayer-tile-asr").props.onPress();
  assert.deepEqual(toggles,[]);
  alert[2][1].onPress();
  assert.deepEqual(toggles,["asr"]);
  screen=render("en",true);
  assert.equal(urgent(find(screen,"home-prayer-tile-fajr")),true);
  assert.match(find(screen,"home-prayer-tile-fajr").props.accessibilityLabel,/Tomorrow/);
  assert.equal(urgent(find(screen,"home-next-prayer-hero")),false);
  fontScale=1.4;
  screen=render();
  assert.ok(find(screen,"home-prayer-card-asr"));
  assert.equal(find(screen,"home-prayer-layout-shortcut").props.accessibilityLabel,"Switch to Stacked");
  assert.equal(stored,"five-across");
  find(screen,"home-prayer-week-shortcut").props.onPress();
  assert.ok(state.includes("week"));
  find(screen,"home-prayer-month-shortcut").props.onPress();
  assert.ok(state.includes("month"));
  width=320;fontScale=1;
  assert.ok(find(render(),"home-prayer-card-asr"));
  width=393;
  assert.ok(find(render(),"home-prayer-tile-asr"));
});

test("Gallery starts on Today, peeks Verse then Hadith, and can rotate, pause or swipe", async () => {
  const jsx = (type, props) => ({ type, props });
  const state = [], refs = [], scrolls = [], timers=[];
  let si,ri,effects;
  let appState, motion;
  const sub={remove:()=>{}};
  const { default: Gallery } = load("src/DailyIslamicCards.tsx", {
    react: {
      useEffect: f => effects.push(f),
      useRef: value => { const i = ri++; return refs[i] ?? (refs[i] = {current:value}); },
      useState: initial => {
        const i = si++;
        if (!(i in state)) state[i]=initial;
        return [state[i], value => state[i]=typeof value==="function" ? value(state[i]) : value];
      }
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      StyleSheet: { create: s => s },
      AppState: {currentState:"active",addEventListener: (_,fn)=>{appState=fn;return sub;}},
      AccessibilityInfo: {
        isReduceMotionEnabled:async()=>false,isScreenReaderEnabled:async()=>false,
        addEventListener:(event,fn)=>{if(event==="reduceMotionChanged")motion=fn;return sub;}
      }
    },
    "./dailyIslamicContent": {
      dailyIslamicContentForDate: () => ({
        ayah: { ar: "العربية", en:"Sample verse", ref:"Qur’an 2:153" },
        hadith: { ar: "العربية", en:"Sample hadith", ref:"Sahih Muslim 223" }
      })
    }
  }, {setTimeout:(fn,delay)=>{const timer={fn,delay};timers.push(timer);return timer;},clearTimeout:t=>{t.cancelled=true;}});
  const today = {props:{testID:"test-today"}};
  const render = (locale="en") => { si=ri=0; effects=[]; return Gallery({ locale, date:new Date(), timeZone:"UTC", todayCard:today }); };
  let tree = render();
  assert.ok(find(tree,"test-today"));
  assert.equal(find(tree,"home-daily-next").props.accessibilityLabel,"Show Verse");
  find(tree,"home-daily-viewport").props.onLayout({ nativeEvent:{ layout:{width:285} } });
  tree=render();
  const pager=find(tree,"home-daily-pager");
  pager.props.ref.current={scrollTo: props => scrolls.push(props.x)};
  assert.equal(pager.props.pagingEnabled,true);
  assert.deepEqual(scrolls,[]);
  // A longer Hadith slide must not add blank space above and below Today.
  [96, 128, 175].forEach((height,index)=>{
    find(tree,`home-daily-measure-${index}`).props.onLayout({ nativeEvent:{ layout:{height} } });
  });
  const pagerHeight = current => find(current,"home-daily-pager").props.style.find(item=>item?.height)?.height;
  assert.equal(pagerHeight(render()),106);
  find(tree,"home-daily-next").props.onPress();
  assert.deepEqual(scrolls,[285]);
  tree=render();
  assert.equal(find(tree,"home-daily-next").props.accessibilityLabel,"Show Hadith");
  assert.equal(find(tree,"home-daily-slide-0").props.accessibilityElementsHidden,true);
  assert.equal(find(tree,"home-daily-slide-1").props.accessibilityElementsHidden,false);
  assert.equal(pagerHeight(tree),128);
  find(tree,"home-daily-pager").props.onMomentumScrollEnd({ nativeEvent:{ contentOffset:{x:570} } });
  tree=render("ar");
  assert.equal(find(tree,"home-daily-dot-2").props.accessibilityState.selected,true);
  assert.equal(pagerHeight(tree),175);
  assert.equal(find(tree,"home-daily-next").props.accessibilityLabel,"عرض اليوم");
  find(tree,"home-daily-dot-0").props.onPress();
  assert.deepEqual(scrolls,[285,0]);

  render();
  effects[1]();
  await Promise.resolve();
  tree=render();
  const cleanToday=effects[2]();
  assert.equal(timers.at(-1).delay,10000);
  timers.at(-1).fn();
  cleanToday();
  tree=render();
  assert.equal(find(tree,"home-daily-dot-1").props.accessibilityState.selected,true);
  const cleanVerse=effects[2]();
  assert.equal(timers.at(-1).delay,16000);
  find(tree,"home-daily-autoplay").props.onPress();
  cleanVerse();
  assert.equal(timers.at(-1).cancelled,true);
  tree=render();
  const count = timers.length;
  effects[2]();
  assert.equal(timers.length,count);
  assert.equal(find(tree,"home-daily-autoplay").props.accessibilityLabel,"Resume automatic rotation");
  find(tree,"home-daily-autoplay").props.onPress();
  appState("background");
  render(); effects[2]();
  assert.equal(timers.length,count);
  appState("active");
  tree=render();
  find(tree,"home-daily-pager").props.onScrollBeginDrag();
  render(); effects[2]();
  assert.equal(timers.length,count);
  find(tree,"home-daily-pager").props.onScrollEndDrag();
  motion(true);
  tree=render(); effects[2]();
  assert.equal(timers.length,count);
  assert.equal(find(tree,"home-daily-autoplay"),undefined);
});
