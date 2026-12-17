const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const read = name => fs.readFileSync(path.join(__dirname, "..", name), "utf8");
const app = read("App.tsx");
const root = read("AppRoot.tsx");

test("Normal resume leaves the complete navigation tree mounted", () => {
  assert.match(root, /<AppExperience\s*\/>/);
  assert.doesNotMatch(root, /locationEpoch|AppState/);
});

test("Resume updates time and only refreshes silently after real time in the background", () => {
  const from = app.indexOf("  // Refresh data without resetting");
  const to = app.indexOf("  // HOME_PRAYER_AUTOLOAD_V1", from);
  const hook = app.slice(from, to).replace("useRef<number | null>", "useRef");
  assert.ok(from >= 0 && to > from);
  // Execute the actual production listener with an injected clock and mocked native subscription.
  const routes = ["home", "quran", "quiz", "alerts", "events", "qibla", "more", "wall-tablet", "masjid-tv"];
  for (const route of routes) {
    let now = 0, emit, ticked = 0, removed = false, cleanup;
    const refreshes = [];
    const NativeDate = class extends Date { static now() { return now; } };
    vm.runInNewContext(hook, {
      Date: NativeDate,
      useRef: current => ({ current }), useEffect: run => { cleanup = run(); },
      AppState: { addEventListener(type, listener) {
        assert.equal(type, "change"); emit = listener;
        return { remove() { removed = true; } };
      }},
      setNow: () => { ticked++; },
      setActiveTab: () => assert.fail("unexpected navigation: " + route),
      setBusy: () => assert.fail("unexpected loading gate"),
      refreshHome: args => refreshes.push(args.quiet),
      startupAudioCleared: true
    });
    now = 95_000; emit("inactive"); emit("background");
    now = 95_100; emit("active");
    assert.deepEqual(refreshes, [], route);
    now = 100_000; emit("background");
    now = 125_000; emit("background");
    now = 131_000; emit("active"); emit("active");
    assert.deepEqual(refreshes, [true], route);
    assert.equal(ticked, 3, route);
    cleanup();
    assert.equal(removed, true, route);
  }
});
