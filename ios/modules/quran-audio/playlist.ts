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
let appendTimer: ReturnType<typeof setTimeout> | undefined;
let startTimer: ReturnType<typeof setTimeout> | undefined;
let reciterTimer: ReturnType<typeof setTimeout> | undefined;
let requestedStartIndex = 0;
let generation = 0;
let queue: QueueItem[] = [];
let repeatQueue = false;
let progressiveQueue = false;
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
const nativeLoopMode = () => repeatQueue ? (queue.length === 1 ? "single" : "all") : "none";
const cancelReciterSwitch = () => { clearTimeout(reciterTimer); reciterTimer = undefined; };
const clearStartupTimer = () => { clearTimeout(startTimer); startTimer = undefined; };

const destroyPlaylist = () => {
  cancelReciterSwitch();
  clearTimeout(appendTimer);
  appendTimer = undefined;
  clearStartupTimer();
  listener?.remove();
  listener = undefined;
  const previous = playlist;
  playlist = null;
  nativeStatus = undefined;
  try { previous?.pause(); } catch {}
  try { previous?.destroy(); } catch {}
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
  if (status.didJustFinish && status.trackCount === queue.length && !repeatQueue) {
    wantsPlayback = false;
    state = "completed";
  } else if (!wantsPlayback) {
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

const startQueue = async (items: QueueItem[], startIndex: number, repeat: boolean, speed: number, progressively = false, autoplay = true) => {
  const request = ++generation;
  destroyPlaylist();
  queue = items.filter((item) => typeof item?.url === "string" && item.url.startsWith("https://"));
  repeatQueue = repeat;
  progressiveQueue = progressively;
  requestedSpeed = normalizedSpeed(speed);
  startupError = "";
  wantsPlayback = autoplay;

  if (!queue.length) {
    reportError(new Error("No valid Quran audio URLs"));
    return;
  }

  requestedStartIndex = Math.min(Math.max(Math.floor(startIndex) || 0, 0), queue.length - 1);
  state = autoplay ? "loading" : "paused";
  publish();
  if (autoplay) watchStartup(request);
  try {
    await configureAudio();
    if (progressively) {
      // Let the Radio page paint its loading controls before allocating native items.
      await new Promise<void>((done) => setTimeout(done, 0));
    }
    if (request !== generation) return;
    const safeIndex = requestedStartIndex;
    // Expo's iOS playlist allocates an AVPlayerItem per source at construction.
    // Start a selected Surah with a short head; append the rest in small batches.
    const head = progressively ? Math.min(queue.length, safeIndex + 6) : queue.length;
    let appended = head;
    let appendInProgress = false;
    const player = createAudioPlaylist({
      sources: queue.slice(0, head).map((item) => item.url),
      loop: head === queue.length ? nativeLoopMode() : "none",
      updateInterval: 350
    });
    playlist = player;
    listener = player.addListener("playlistStatusUpdate", (status) => {
      if (request !== generation || playlist !== player || appendInProgress) return;
      if (status.didJustFinish && appended < queue.length && wantsPlayback) {
        // If Skip outruns the lookahead, resume at the first not-yet-loaded ayah.
        const resumeIndex = appended;
        appendBatch();
        if (request === generation) {
          try {
            player.skipTo(resumeIndex);
            player.play();
          } catch (error) {
            reportError(error);
          }
        }
        return;
      }
      applyStatus(status);
    });

    function appendBatch() {
      if (request !== generation || playlist !== player || appended >= queue.length) return;
      clearTimeout(appendTimer);
      try {
        appendInProgress = true;
        const until = Math.min(appended + 12, queue.length);
        while (appended < until) player.add(queue[appended++]!.url);
        if (appended === queue.length) player.loop = nativeLoopMode();
        else appendTimer = setTimeout(appendBatch, 20);
      } catch (error) {
        reportError(error);
      } finally {
        appendInProgress = false;
      }
    }

    if (safeIndex > 0) player.skipTo(safeIndex);
    player.playbackRate = requestedSpeed;
    player.volume = 1;
    if (wantsPlayback) player.play();
    if (appended < queue.length) appendTimer = setTimeout(appendBatch, 20);
  } catch (error) {
    if (request === generation) reportError(error);
  }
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
  if (state === "completed") {
    void startQueue(queue, 0, repeatQueue, requestedSpeed, progressiveQueue);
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
  try { playlist?.next(); } catch {}
};

const previous = () => {
  try { playlist?.previous(); } catch {}
};

const seekBy = (deltaMs: number) => {
  if (!playlist) return;
  const target = Math.max(0, playlist.currentTime + deltaMs / 1000);
  void playlist.seekTo(target);
};

const setSpeed = (speed: number) => {
  requestedSpeed = normalizedSpeed(speed);
  if (playlist) playlist.playbackRate = requestedSpeed;
  publish();
};

const setRepeat = (repeat: boolean) => {
  repeatQueue = repeat;
  if (playlist?.trackCount === queue.length) playlist.loop = nativeLoopMode();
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
