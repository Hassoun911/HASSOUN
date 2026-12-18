import { createAudioPlaylist, setAudioModeAsync, type AudioPlaylist, type AudioPlaylistStatus } from "expo-audio";

export type QuranAudioStatus = {
  available: boolean;
  state: "idle" | "loading" | "playing" | "paused" | "completed" | "error";
  positionMs: number;
  durationMs: number;
  speed: number;
  url?: string | null;
  title?: string | null;
  subtitle?: string | null;
  queueIndex?: number;
  queueSize?: number;
  repeat?: boolean;
  mode?: "queue" | "range";
};

type QueueItem = { url: string; title?: string; subtitle?: string };

let playlist: AudioPlaylist | null = null;
let listener: { remove(): void } | undefined;
let transitionTimer: ReturnType<typeof setTimeout> | undefined;
const nativeWindowSize = 8;
let startTimer: ReturnType<typeof setTimeout> | undefined;
let reciterTimer: ReturnType<typeof setTimeout> | undefined;
let requestedStartIndex = 0;
let finishedWindowEnd: number | undefined;
let generation = 0;
let queue: QueueItem[] = [];
let repeatQueue = false;
let requestedSpeed = 1;
let wantsPlayback = false;
let nativeStatus: AudioPlaylistStatus | undefined;
let startupError = "";
let state: QuranAudioStatus["state"] = "idle";
let readyAudio: Promise<void> | undefined;
const subscribers = new Set<(status: QuranAudioStatus) => void>();

const configureAudio = () => readyAudio ??= setAudioModeAsync({
  playsInSilentMode: true,
  shouldPlayInBackground: true,
  interruptionMode: "doNotMix"
}).catch((error: unknown) => {
  readyAudio = undefined;
  throw error;
});

const normalizedSpeed = (value: number) => Math.min(2, Math.max(0.5, Number.isFinite(value) ? value : 1));
const cancelReciterSwitch = () => { clearTimeout(reciterTimer); reciterTimer = undefined; };
const clearStartupTimer = () => { clearTimeout(startTimer); startTimer = undefined; };

const destroyPlaylist = () => {
  cancelReciterSwitch();
  clearTimeout(transitionTimer);
  transitionTimer = undefined;
  clearStartupTimer();
  try { listener?.remove(); } catch {}
  listener = undefined;
  const previous = playlist;
  playlist = null;
  nativeStatus = undefined;
  finishedWindowEnd = undefined;
  try { previous?.pause(); } catch {}
  if (previous) {
    try { previous.release(); } catch { try { previous.destroy(); } catch {} }
  }
};

const publish = () => {
  const snapshot = getStatus();
  for (const subscriber of subscribers) subscriber(snapshot);
};

const reportError = (error: unknown) => {
  generation += 1;
  wantsPlayback = false;
  destroyPlaylist();
  state = "error";
  startupError = error instanceof Error ? error.message : String(error);
  publish();
};

const applyStatus = (status: AudioPlaylistStatus) => {
  nativeStatus = status;
  if (!wantsPlayback) {
    if (state !== "completed") state = "paused";
  } else if (status.playing) {
    clearStartupTimer();
    state = "playing";
  } else if (!status.isLoaded || status.isBuffering || state === "loading") {
    state = "loading";
  } else {
    state = "paused";
  }
  publish();
};

const watchStartup = (request: number) => {
  clearStartupTimer();
  startTimer = setTimeout(() => {
    if (request === generation && wantsPlayback && state === "loading") {
      reportError(new Error("Quran audio did not start in time"));
    }
  }, 20000);
};

const openWindow = async (startIndex: number, autoplay: boolean, yieldToScreen = false) => {
  const request = ++generation;
  destroyPlaylist();
  requestedStartIndex = Math.min(Math.max(Math.floor(startIndex) || 0, 0), queue.length - 1);
  wantsPlayback = autoplay;
  startupError = "";
  state = autoplay ? "loading" : "paused";
  publish();
  if (autoplay) watchStartup(request);
  try {
    await configureAudio();
    if (yieldToScreen) await new Promise<void>((done) => setTimeout(done, 0));
    if (request !== generation) return;
    const base = requestedStartIndex;
    const end = Math.min(queue.length, base + nativeWindowSize);
    // Never mutate a live AVQueuePlayer. Keep a short, fixed native window;
    // advance to a fresh window only after the last item finishes.
    const player = createAudioPlaylist({
      sources: queue.slice(base, end).map((item) => item.url),
      loop: "none",
      updateInterval: 350
    });
    playlist = player;
    listener = player.addListener("playlistStatusUpdate", (status) => {
      if (request !== generation || playlist !== player || transitionTimer || state === "completed") return;
      const currentIndex = base + Math.min(Math.max(status.currentIndex, 0), end - base - 1);
      const normalized = { ...status, currentIndex };
      if (status.didJustFinish) {
        nativeStatus = normalized;
        finishedWindowEnd = end;
        if (!wantsPlayback) return;
        // Leave the native event callback before releasing its player.
        transitionTimer = setTimeout(() => {
          transitionTimer = undefined;
          if (request !== generation || playlist !== player || !wantsPlayback) return;
          if (end < queue.length || repeatQueue) {
            void openWindow(end < queue.length ? end : 0, true);
          } else {
            clearStartupTimer();
            wantsPlayback = false;
            state = "completed";
            publish();
          }
        }, 0);
        return;
      }
      if (finishedWindowEnd === undefined) applyStatus(normalized);
    });
    player.playbackRate = requestedSpeed;
    player.volume = 1;
    if (wantsPlayback) player.play();
  } catch (error) {
    if (request === generation) reportError(error);
  }
};

const startQueue = async (items: QueueItem[], startIndex: number, repeat: boolean, speed: number, yieldToScreen = false, autoplay = true) => {
  queue = items.filter((item) => typeof item?.url === "string" && item.url.startsWith("https://"));
  repeatQueue = repeat;
  requestedSpeed = normalizedSpeed(speed);
  if (!queue.length) {
    requestedStartIndex = 0;
    reportError(new Error("No valid Quran audio URLs"));
    return;
  }
  await openWindow(startIndex, autoplay, yieldToScreen);
};

const play = async (url: string, speed: number) => {
  await startQueue([{ url, title: "Qur’an", subtitle: "Hassoun" }], 0, false, speed);
};

const playQueue = (itemsJson: string, startIndex: number, repeat: boolean, speed: number, progressively = false) => {
  try {
    const parsed = JSON.parse(itemsJson) as QueueItem[];
    void startQueue(Array.isArray(parsed) ? parsed : [], startIndex, repeat, speed, progressively);
  } catch (error) {
    reportError(error);
  }
};

const playRange = (
  startAbsolute: number,
  endAbsolute: number,
  reciterId: string,
  bitrate: number,
  reciterName: string,
  repeat: boolean,
  speed: number
) => {
  const start = Math.max(1, Math.floor(startAbsolute));
  const end = Math.max(start, Math.floor(endAbsolute));
  const safeBitrate = Math.max(32, Math.floor(bitrate));
  const items: QueueItem[] = [];
  for (let absolute = start; absolute <= end; absolute += 1) {
    items.push({
      url: `https://cdn.islamic.network/quran/audio/${safeBitrate}/${reciterId}/${absolute}.mp3`,
      title: `Qur’an • Ayah ${absolute}`,
      subtitle: `${reciterName || "Hassoun"} • Hassoun`
    });
  }
  void startQueue(items, 0, repeat, speed);
};

const pause = () => {
  if (state === "idle" || state === "completed" || state === "error") return;
  wantsPlayback = false;
  clearStartupTimer();
  try {
    playlist?.pause();
    state = "paused";
    publish();
  } catch (error) {
    reportError(error);
  }
};

const resume = () => {
  if (state === "idle" || state === "error") return;
  if (state === "completed" || finishedWindowEnd !== undefined) {
    const nextIndex = state !== "completed" && finishedWindowEnd !== undefined && finishedWindowEnd < queue.length ? finishedWindowEnd : 0;
    void openWindow(nextIndex, true);
    return;
  }
  try {
    wantsPlayback = true;
    state = "loading";
    publish();
    watchStartup(generation);
    if (playlist) {
      playlist.playbackRate = requestedSpeed;
      playlist.play();
    }
  } catch (error) {
    reportError(error);
  }
};

const stop = () => {
  generation += 1;
  wantsPlayback = false;
  destroyPlaylist();
  queue = [];
  requestedStartIndex = 0;
  repeatQueue = false;
  state = "idle";
  startupError = "";
  publish();
};

const next = () => {
  if (!queue.length || state === "idle" || state === "error") return;
  const index = getStatus().queueIndex ?? 0;
  if (index + 1 < queue.length || repeatQueue) {
    void openWindow(index + 1 < queue.length ? index + 1 : 0, wantsPlayback);
  }
};

const previous = () => {
  if (!queue.length || state === "idle" || state === "error") return;
  const index = getStatus().queueIndex ?? 0;
  if (index > 0 || repeatQueue) {
    void openWindow(index > 0 ? index - 1 : queue.length - 1, wantsPlayback);
  }
};

const seekBy = (deltaMs: number) => {
  const player = playlist;
  if (!player || !nativeStatus?.isLoaded || !Number.isFinite(deltaMs)) return;
  const duration = nativeStatus.duration;
  const position = nativeStatus.currentTime;
  if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(position)) return;
  const target = Math.max(0, Math.min(duration, position + deltaMs / 1000));
  try { void player.seekTo(target).catch(() => undefined); } catch {}
};

const setSpeed = (speed: number) => {
  requestedSpeed = normalizedSpeed(speed);
  try { if (playlist) playlist.playbackRate = requestedSpeed; } catch (error) { reportError(error); return; }
  publish();
};

const setRepeat = (repeat: boolean) => {
  repeatQueue = repeat;
  publish();
};

const toMs = (seconds = 0) => Number.isFinite(seconds) ? Math.max(0, Math.round(seconds * 1000)) : 0;

const getStatus = (): QuranAudioStatus => {
  const currentIndex = nativeStatus?.currentIndex ?? requestedStartIndex;
  const item = queue[currentIndex];
  return {
    available: true,
    state,
    positionMs: toMs(nativeStatus?.currentTime),
    durationMs: toMs(nativeStatus?.duration),
    speed: requestedSpeed,
    url: item?.url ?? null,
    title: item?.title ?? null,
    subtitle: state === "error" ? startupError : item?.subtitle ?? null,
    queueIndex: currentIndex,
    queueSize: queue.length,
    repeat: repeatQueue,
    mode: "queue"
  };
};

const subscribeStatus = (subscriber: (status: QuranAudioStatus) => void) => {
  subscribers.add(subscriber);
  subscriber(getStatus());
  return () => { subscribers.delete(subscriber); };
};

const switchReciter = (reciterId: string, bitrate: number, reciterName: string) => {
  cancelReciterSwitch();
  if (!/^[a-z0-9]+(?:\.[a-z0-9]+)*$/i.test(reciterId) || !Number.isInteger(bitrate) || bitrate < 32) return;
  if (state !== "playing" && state !== "loading" && state !== "paused") return;
  const request = generation;
  // Give the selected chip time to paint, and apply only the most recent tap.
  reciterTimer = setTimeout(() => {
    reciterTimer = undefined;
    if (request !== generation || (state !== "playing" && state !== "loading" && state !== "paused")) return;
    const current = getStatus();
    const cdnAyah = /^https:\/\/cdn\.islamic\.network\/quran\/audio\/\d+\/[a-z0-9.]+\/(\d+\.mp3)$/i;
    if (!queue.length || !queue.every((item) => cdnAyah.test(item.url))) return;
    const prefix = "https://cdn.islamic.network/quran/audio/" + bitrate + "/" + reciterId + "/";
    const nextQueue = queue.map((item) => ({
      ...item,
      url: item.url.replace(cdnAyah, (_url, filename: string) => prefix + filename),
      subtitle: reciterName + " • Hassoun"
    }));
    if (nextQueue[0]?.url === queue[0]?.url) return;
    // Different recitations have different timing. Restart the same ayah, not the same second.
    void startQueue(nextQueue, current.queueIndex ?? 0, repeatQueue, requestedSpeed, true, wantsPlayback);
  }, 80);
};

const QuranAudioIOS = {
  play,
  playQueue,
  playRange,
  pause,
  resume,
  stop,
  next,
  previous,
  seekBy,
  setSpeed,
  setRepeat,
  getStatus,
  subscribeStatus,
  switchReciter
};

export default QuranAudioIOS;
