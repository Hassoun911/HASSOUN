import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../modules/quran-audio/playlist.ts", import.meta.url), "utf8")
  .replace(/^import .* from "expo-audio";\n/, "")
  .replace("export default QuranAudioIOS;", "globalThis.audio = QuranAudioIOS;");

function setup(configure = async () => {}) {
  const players = [];
  const timers = new Map();
  let sequence = 0;
  const context = vm.createContext({
    setAudioModeAsync: configure,
    setTimeout(callback, delay) {
      const id = ++sequence;
      timers.set(id, { callback, delay });
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    createAudioPlaylist({ sources, loop }) {
      const rows = [...sources];
      let listener;
      let inEvent = false;
      const player = {
        rows, loadedAtCreation: rows.length, loop, plays: 0, pauses: 0, index: 0, destroyed: false,
        get trackCount() { return rows.length; },
        add() { assert.fail("Never append to a live native playlist"); },
        skipTo() { assert.fail("Never rebuild a live native playlist"); },
        addListener(_name, handler) {
          listener = handler;
          return { remove: () => { listener = undefined; } };
        },
        emit(overrides) {
          inEvent = true;
          try { listener?.({
            currentIndex: this.index, trackCount: rows.length, duration: 20,
            currentTime: 0, isLoaded: false, isBuffering: false,
            playing: false, didJustFinish: false, ...overrides
          }); } finally { inEvent = false; }
        },
        play() { this.plays++; },
        pause() { this.pauses++; },
        release() { assert.equal(inEvent, false, "Release must be deferred past the native event"); this.destroyed = true; },
        destroy() { assert.fail("iOS shared objects should be released"); }
      };
      players.push(player);
      return player;
    }
  });
  vm.runInContext(stripTypeScriptTypes(source), context);
  return {
    audio: context.audio,
    players,
    runTimers(delay) {
      for (const [id, timer] of [...timers]) {
        if (timer.delay !== delay || !timers.delete(id)) continue;
        timer.callback();
      }
    }
  };
}

const tick = () => new Promise((resolve) => setImmediate(resolve));
const fixture = (count, prefix = "ayah") => JSON.stringify(Array.from({length: count}, (_, i) => ({
  title: prefix + (i + 1), url: "https://example.invalid/" + prefix + (i + 1) + ".mp3"
})));

test("Radio starts a long Surah with a fixed eight-item window and stays Loading until actual playback", async () => {
  let configureCalls = 0;
  const { audio, players, runTimers } = setup(async () => { configureCalls++; });
  const states = [];
  const unsubscribe = audio.subscribeStatus((status) => states.push(status.state));
  audio.playQueue(fixture(286), 0, true, 1, true);
  assert.equal(audio.getStatus().state, "loading");
  assert.equal(audio.getStatus().queueSize, 286);
  await tick();
  assert.equal(players.length, 0);
  runTimers(0);
  await tick();

  const [player] = players;
  assert.equal(player.loadedAtCreation, 8);
  assert.equal(player.loop, "none");
  assert.equal(player.plays, 1);
  player.emit({ isLoaded: true, isBuffering: true });
  assert.equal(audio.getStatus().state, "loading");

  player.emit({ isLoaded: true, playing: true, currentTime: 0.5 });
  assert.equal(audio.getStatus().state, "playing");
  assert.equal(audio.getStatus().positionMs, 500);
  assert.equal(player.rows.length, 8);

  audio.pause();
  player.emit({ playing: true }); // Late callback must not undo Pause.
  assert.equal(audio.getStatus().state, "paused");
  audio.resume();
  assert.equal(audio.getStatus().state, "loading");
  player.emit({ isLoaded: true, playing: true });
  assert.equal(audio.getStatus().state, "playing");
  assert.ok(states.includes("loading") && states.includes("playing") && states.includes("paused"));
  unsubscribe();

  audio.playQueue(fixture(1, "replacement"), 0, false, 1);
  await tick();
  assert.equal(configureCalls, 1);
  assert.equal(player.destroyed, true);
  players[1].emit({ isLoaded: true, playing: true });
  players[1].emit({ didJustFinish: true });
  runTimers(0);
  assert.equal(audio.getStatus().state, "completed");
  audio.stop();
  assert.equal(audio.getStatus().state, "idle");
});

test("Switching surahs or pressing Stop while starting cannot resurrect old audio", async () => {
  let allowConfigure;
  const { audio, players, runTimers } = setup(() => new Promise((resolve) => { allowConfigure = resolve; }));
  audio.playQueue(fixture(100, "old"), 0, false, 1, true);
  audio.playQueue(fixture(1, "new"), 0, false, 1, true);
  allowConfigure();
  await tick();
  runTimers(0);
  await tick();
  assert.equal(players.length, 1);
  assert.equal(players[0].rows[0], "https://example.invalid/new1.mp3");
  audio.playQueue(fixture(20, "stopped"), 0, false, 1, true);
  audio.stop();
  await tick();
  runTimers(0);
  await tick();
  assert.equal(players.length, 1);
  assert.equal(players[0].destroyed, true);
  assert.equal(audio.getStatus().state, "idle");
});

test("An unplayable stream leaves Loading and can be started again", async () => {
  const { audio, players, runTimers } = setup();
  audio.playQueue(fixture(1), 0, false, 1);
  await tick();
  runTimers(20000);
  assert.equal(players[0].destroyed, true);
  assert.equal(audio.getStatus().state, "error");
  audio.playQueue(fixture(1), 0, false, 1);
  await tick();
  players[1].emit({ isLoaded: true, playing: true });
  assert.equal(audio.getStatus().state, "playing");
});


function cdnFixture(count) {
  return JSON.stringify(Array.from({length: count}, (_, i) => ({
    title: "Ayah " + (i + 1),
    subtitle: "Original • Hassoun",
    url: "https://cdn.islamic.network/quran/audio/128/ar.alafasy/" + (i + 1) + ".mp3"
  })));
}

test("Rapid reciter taps only restart once and keep the current ayah", async () => {
  const { audio, players, runTimers } = setup();
  audio.playQueue(cdnFixture(50), 0, false, 1);
  await tick();
  players[0].index = 4;
  players[0].emit({ isLoaded: true, playing: true, currentTime: 3 });
  audio.switchReciter("ar.husary", 128, "First choice");
  audio.switchReciter("ar.abdurrahmaansudais", 192, "Last choice");
  assert.equal(players.length, 1);
  assert.equal(players[0].destroyed, false);
  runTimers(80);
  await tick();
  assert.equal(audio.getStatus().queueIndex, 4);
  assert.equal(audio.getStatus().state, "loading");
  runTimers(0);
  await tick();
  assert.equal(players.length, 2);
  assert.equal(players[1].index, 0);
  assert.equal(players[1].loadedAtCreation, 8);
  assert.equal(players[1].rows[0], "https://cdn.islamic.network/quran/audio/192/ar.abdurrahmaansudais/5.mp3");
  players[1].emit({ isLoaded: true, playing: true });
  assert.equal(audio.getStatus().subtitle, "Last choice • Hassoun");
});

test("Changing a paused reciter does not play, and Stop cancels a pending change", async () => {
  const { audio, players, runTimers } = setup();
  audio.playQueue(cdnFixture(7), 0, false, 1);
  await tick();
  audio.pause();
  audio.switchReciter("ar.husary", 128, "Husary");
  runTimers(80);
  await tick();
  runTimers(0);
  await tick();
  assert.equal(players.length, 2);
  assert.equal(players[1].plays, 0);
  assert.equal(audio.getStatus().state, "paused");
  audio.switchReciter("ar.abdurrahmaansudais", 192, "Sudais");
  audio.stop();
  runTimers(80);
  await tick();
  assert.equal(players.length, 2);
  assert.equal(audio.getStatus().state, "idle");
});

test("Radio keeps stored reciter choices while routing the three corrected CDN editions", () => {
  const screen = readFileSync(new URL("../src/quran/QuranV3.tsx", import.meta.url), "utf8");
  assert.match(screen, /id: "ar.sudais", audioId: "ar.abdurrahmaansudais"/);
  assert.match(screen, /id: "ar.abdulbasit", audioId: "ar.abdulbasitmurattal"/);
  assert.match(screen, /id: "ar.shuraim", audioId: "ar.saoodshuraym"[^}]*bitrate: 64/);
  assert.equal(screen.split("reciter.audioId ??").length - 1, 3);
});


test("Fixed windows cross ayah boundaries, repeat, and cannot revive playback after Stop", async () => {
  const { audio, players, runTimers } = setup();
  audio.playQueue(fixture(11), 0, true, 1);
  await tick();
  players[0].emit({currentIndex: 7, didJustFinish: true});
  assert.equal(players[0].destroyed, false);
  runTimers(0);
  await tick();
  assert.equal(players[0].destroyed, true);
  assert.equal(players[1].rows.length, 3);
  assert.equal(players[1].rows[0], "https://example.invalid/ayah9.mp3");
  players[1].emit({currentIndex: 0, playing: true, isLoaded: true});
  assert.equal(audio.getStatus().queueIndex, 8);
  players[1].emit({currentIndex: 2, didJustFinish: true});
  runTimers(0);
  await tick();
  assert.equal(players[2].rows[0], "https://example.invalid/ayah1.mp3");
  players[2].emit({currentIndex: 7, didJustFinish: true});
  audio.stop();
  runTimers(0);
  await tick();
  assert.equal(players.length, 3);
  assert.equal(audio.getStatus().state, "idle");
});

test("Pausing at a window boundary resumes from the next ayah", async () => {
  const { audio, players, runTimers } = setup();
  audio.playQueue(fixture(11), 0, false, 1);
  await tick();
  players[0].emit({currentIndex: 7, didJustFinish: true});
  audio.pause();
  runTimers(0);
  await tick();
  assert.equal(players.length, 1);
  audio.resume();
  await tick();
  assert.equal(players[1].rows[0], "https://example.invalid/ayah9.mp3");
});
