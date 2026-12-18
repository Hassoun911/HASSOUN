import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  Image,
  Linking,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import QuranAudio, { type QuranAudioStatus } from "../../modules/quran-audio";
import { reciterPortraits } from "./reciterPortraits";
import SmartMemorize from "./SmartMemorize";
import BrandMark from "../BrandMark";
import {
  absoluteIndex,
  allPages,
  allSurahs,
  getAyah,
  getSurah,
  getSurahAyahs,
  juzForAyah,
  pageForAyah,
  quranReady,
  quranExactSearch,
  searchQuran,
  type QuranAyah,
  type QuranLocale,
  type QuranSearchResult,
  type QuranSurah
} from "./quranData";
import {
  QuranPageText,
  ReaderSettingsSheet,
  quranPageBackground,
  useQuranAppearance
} from "./quranRendering";

type Props = {
  locale: QuranLocale;
  onBackHome: () => void;
  onAppNavVisibilityChange?: (visible: boolean) => void;
  onLocalAudioSurfaceChange?: (visible: boolean) => void;
};
type Screen = "home" | "surahs" | "juz" | "pages" | "search" | "bookmarks" | "reader" | "memorize" | "radio";
type Position = { surah: number; ayah: number };
type ReaderMode = "mushaf" | "study";
type Range = { surah: number; start: number; end: number };

type AudioPrefs = {
  readerMode: ReaderMode;
  highlightAudio: boolean;
  reciter: string;
  speed: number;
};

type Reciter = { id: string; audioId?: string; en: string; ar: string; bitrate: number };

const KEYS = {
  last: "wopt:quran:last:v3",
  bookmarks: "wopt:quran:bookmarks:v3",
  audioPrefs: "wopt:quran:audio-prefs:v3",
  memorize: "wopt:quran:memorize:v3",
  radioPlaylist: "wopt:quran:radio-playlist:v1"
};

const DEFAULT_AUDIO_PREFS: AudioPrefs = {
  readerMode: "mushaf",
  highlightAudio: true,
  reciter: "ar.alafasy",
  speed: 1
};

const RECITERS: Reciter[] = [
  { id: "ar.alafasy", en: "Mishary Alafasy", ar: "مشاري العفاسي", bitrate: 128 },
  { id: "ar.husary", en: "Mahmoud Al-Husary", ar: "محمود الحصري", bitrate: 128 },
  { id: "ar.minshawi", en: "Al-Minshawi", ar: "محمد صديق المنشاوي", bitrate: 128 },
  { id: "ar.sudais", audioId: "ar.abdurrahmaansudais", en: "Abdul Rahman Al-Sudais", ar: "عبدالرحمن السديس", bitrate: 192 },
  { id: "ar.shuraim", audioId: "ar.saoodshuraym", en: "Saud Al-Shuraim", ar: "سعود الشريم", bitrate: 64 },
  { id: "ar.abdulbasit", audioId: "ar.abdulbasitmurattal", en: "Abdul Basit", ar: "عبد الباسط عبد الصمد", bitrate: 192 },
  { id: "ar.hudhaify", en: "Ali Al-Hudhaify", ar: "علي الحذيفي", bitrate: 128 }
];

function normalizeReciterQuery(query: string) {
  return query.normalize("NFKD").toLowerCase().replace(/\p{M}|ـ/gu, "")
    .replace(/ى/g, "ي").replace(/[^\p{L}\p{N}]/gu, "");
}

function filterReciters(query: string) {
  const search = normalizeReciterQuery(query);
  return search ? RECITERS.filter(item => [item.en, item.ar, item.id].some(value => normalizeReciterQuery(value).includes(search))) : RECITERS;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function refKey(position: Position) {
  return `${position.surah}:${position.ayah}`;
}

function asciiDigits(value: string) {
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  return value.replace(/[٠-٩]/g, (digit) => String(arabic.indexOf(digit)));
}

function formatTime(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function reciterInfo(id: string) {
  return RECITERS.find((item) => item.id === id) ?? RECITERS[0]!;
}

function audioUrl(ayah: QuranAyah, reciterId: string) {
  const reciter = reciterInfo(reciterId);
  return `https://cdn.islamic.network/quran/audio/${reciter.bitrate}/${reciter.audioId ?? reciter.id}/${absoluteIndex(ayah.surah, ayah.ayah) + 1}.mp3`;
}

type SharedMushafPage = { page: number; firstAyah: number; companions: number[] };
function sharedMushafPages(pages: Array<{ page: number; surah: number; ayah: number }>, surahs: Array<{ number: number; ayahCount: number }>) {
  const counts = new Map(surahs.map(surah => [surah.number, surah.ayahCount]));
  const index = new Map<number, SharedMushafPage[]>();
  pages.forEach((start, position) => {
    const next = pages[position + 1];
    const segments: Array<{ surah: number; firstAyah: number }> = [];
    for (let surah = start.surah; surah <= (next?.surah ?? 114); surah += 1) {
      const firstAyah = surah === start.surah ? start.ayah : 1;
      const lastAyah = next?.surah === surah ? next.ayah - 1 : (counts.get(surah) ?? 0);
      if (firstAyah <= lastAyah) segments.push({ surah, firstAyah });
    }
    if (segments.length < 2) return;
    for (const segment of segments) {
      const item = { page: start.page, firstAyah: segment.firstAyah, companions: segments.filter(other => other.surah !== segment.surah).map(other => other.surah) };
      index.set(segment.surah, [...(index.get(segment.surah) ?? []), item]);
    }
  });
  return index;
}

function pageAyahsFor(page: number, pages: Array<{ page: number; surah: number; ayah: number }>) {
  const start = pages[page - 1];
  if (!start) return [] as QuranAyah[];
  const next = pages[page];
  const startAbs = absoluteIndex(start.surah, start.ayah);
  const endAbs = next ? absoluteIndex(next.surah, next.ayah) : Number.POSITIVE_INFINITY;
  const out: QuranAyah[] = [];
  for (let surahNumber = start.surah; surahNumber <= 114; surahNumber += 1) {
    for (const ayah of getSurahAyahs(surahNumber)) {
      const index = absoluteIndex(ayah.surah, ayah.ayah);
      if (index < startAbs) continue;
      if (index >= endAbs) return out;
      out.push(ayah);
    }
    if (next && surahNumber > next.surah) break;
  }
  return out;
}

function pageSegmentsFor(page: number, pages: Array<{ page: number; surah: number; ayah: number }>) {
  const segments: Array<{ surah: number; ayahs: QuranAyah[] }> = [];
  for (const ayah of pageAyahsFor(page, pages)) {
    const previous = segments[segments.length - 1];
    if (!previous || previous.surah !== ayah.surah) segments.push({ surah: ayah.surah, ayahs: [ayah] });
    else previous.ayahs.push(ayah);
  }
  return segments;
}

function buildSurahQueue(startSurah: number, endSurah: number) {
  const queue: QuranAyah[] = [];
  for (let surah = clamp(startSurah, 1, 114); surah <= clamp(endSurah, 1, 114); surah += 1) {
    queue.push(...getSurahAyahs(surah));
  }
  return queue;
}

export default function QuranV3({ locale, onBackHome, onAppNavVisibilityChange, onLocalAudioSurfaceChange }: Props) {
  const { width } = useWindowDimensions();
  const ar = locale === "ar";
  const tr = (en: string, arabic: string) => ar ? arabic : en;
  const num = (value: number) => ar ? new Intl.NumberFormat("ar").format(value) : String(value);

  const [screen, setScreen] = useState<Screen>("home");
  const [backTarget, setBackTarget] = useState<Screen>("home");
  const [position, setPosition] = useState<Position>({ surah: 1, ayah: 1 });
  const [lastPosition, setLastPosition] = useState<Position | null>(null);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [bookmarkNotice, setBookmarkNotice] = useState<string | null>(null);
  const [audioPrefs, setAudioPrefs] = useState<AudioPrefs>(DEFAULT_AUDIO_PREFS);
  const [selectedAyah, setSelectedAyah] = useState<QuranAyah | null>(null);
  const [memorizeRange, setMemorizeRange] = useState<Range | null>(null);
  const [memorizeHidden, setMemorizeHidden] = useState(false);
  const [query, setQuery] = useState("");
  const [pageJump, setPageJump] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [reciterPickerOpen, setReciterPickerOpen] = useState(false);
  const [reciterQuery, setReciterQuery] = useState("");
  useEffect(() => {
    if (!menuOpen) {
      setReciterPickerOpen(false);
      setReciterQuery("");
    }
  }, [menuOpen]);

  const [layoutPickerSurah, setLayoutPickerSurah] = useState<QuranSurah | null>(null);
  const [layoutOverride, setLayoutOverride] = useState<"mushaf" | "focused" | null>(null);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [playerVisible, setPlayerVisible] = useState(true);
  const [readerPlayChooserOpen, setReaderPlayChooserOpen] = useState(false);
  const [copiedSelection, setCopiedSelection] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const [radioSurah, setRadioSurah] = useState(1);
  const [radioCreditsOpen, setRadioCreditsOpen] = useState(false);
  const [playingRadioSurah, setPlayingRadioSurah] = useState<number | null>(null);
  const [radioPlaylist, setRadioPlaylist] = useState<number[]>([]);
  const [radioStartSurah, setRadioStartSurah] = useState(1);
  const [radioEndSurah, setRadioEndSurah] = useState(114);
  const [radioOngoing, setRadioOngoing] = useState(true);

  const [audioQueue, setAudioQueue] = useState<QuranAyah[]>([]);
  const [audioIndex, setAudioIndex] = useState(-1);
  const [repeatQueue, setRepeatQueue] = useState(false);
  const [audioStatus, setAudioStatus] = useState<QuranAudioStatus>({
    available: Boolean(QuranAudio),
    state: "idle",
    positionMs: 0,
    durationMs: 0,
    speed: 1
  });
  const completionRef = useRef<string | null>(null);
  const appNavHideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const verticalGestureStartY = useRef<number | null>(null);
  const readerTapStart = useRef<{ x: number; y: number; time: number } | null>(null);
  const readerAtTop = useRef(true);
  const readerAtBottom = useRef(false);
  const readerViewportHeight = useRef(0);
  const readerContentHeight = useRef(0);
  const readerLastScrollY = useRef(0);
  const readerScrollDirection = useRef<"up" | "down" | null>(null);

  const { appearance, setAppearance, reset: resetAppearance } = useQuranAppearance();

  const surahs = allSurahs();
  const pages = allPages();
  const sharedPageIndex = useMemo(() => sharedMushafPages(pages, surahs), [pages, surahs]);
  const pageNumbers = useMemo(() => Array.from({ length: 604 }, (_item, index) => index + 1), []);
  const juzStarts = useMemo(() => {
    const starts: Array<{ juz: number; surah: number; ayah: number; page: number }> = [];
    const seen = new Set<number>();
    for (let surah = 1; surah <= 114; surah += 1) {
      for (const ayah of getSurahAyahs(surah)) {
        const juz = juzForAyah(surah, ayah.ayah);
        if (!juz || seen.has(juz)) continue;
        seen.add(juz);
        starts.push({ juz, surah, ayah: ayah.ayah, page: pageForAyah(surah, ayah.ayah) ?? 1 });
      }
    }
    return starts.sort((a, b) => a.juz - b.juz);
  }, []);
  const readerSurah = getSurah(position.surah);
  const readerAyahs = useMemo(() => getSurahAyahs(position.surah), [position.surah]);
  const exactSearch = useMemo(() => screen === "search" ? quranExactSearch(query) : null, [screen, query]);
  const searchResults = useMemo(() => screen !== "search" || !query.trim() ? [] :
    exactSearch?.verseCount ? exactSearch.results.slice(1) : searchQuran(query, 100), [screen, query, exactSearch]);
  const currentPage = pageForAyah(position.surah, position.ayah) ?? 1;
  const currentJuz = juzForAyah(position.surah, position.ayah) ?? 1;
  const activeAyah = audioIndex >= 0 ? audioQueue[audioIndex] : undefined;
  const activeReciter = reciterInfo(audioPrefs.reciter);
  const playerAyah = activeAyah ?? (screen === "reader" ? getAyah(position.surah, position.ayah) : undefined);
  const playerSurah = playerAyah ? getSurah(playerAyah.surah) : undefined;
  const selectedIsActive = Boolean(selectedAyah && activeAyah && selectedAyah.surah === activeAyah.surah && selectedAyah.ayah === activeAyah.ayah);
  const selectedIsPlaying = selectedIsActive && audioStatus.state === "playing";
  const selectedIsPaused = selectedIsActive && audioStatus.state === "paused";
  const selectedIsLooping = selectedIsActive && repeatQueue && audioQueue.length === 1;
  const selectedIsBookmarked = Boolean(selectedAyah && bookmarks.includes(refKey(selectedAyah)));
  const autoSpread = width >= 700;
  const spreadMode = appearance.bookMode === "spread" || (appearance.bookMode === "auto" && autoSpread);
  const focusedSurah = (layoutOverride ?? appearance.surahLayout) === "focused" ? position.surah : null;
  const firstFocusedPage = focusedSurah ? pageForAyah(focusedSurah, 1) ?? currentPage : 1;
  const lastFocusedPage = focusedSurah ? pageForAyah(focusedSurah, readerAyahs[readerAyahs.length - 1]?.ayah ?? 1) ?? currentPage : 604;
  const pageInFocus = (page: number) => page >= firstFocusedPage && page <= lastFocusedPage;
  const readerPageAyahs = (page: number) => pageAyahsFor(page, pages).filter((ayah) => focusedSurah === null || ayah.surah === focusedSurah);
  const visibleReaderPages = (() => {
    if (!spreadMode || (focusedSurah !== null && currentPage === 1)) return [currentPage];
    const left = currentPage === 1 ? 1 : currentPage % 2 === 0 ? currentPage : currentPage - 1;
    return (left >= 604 ? [604] : [left, left + 1]).filter(pageInFocus);
  })();
  const activeAyahOnVisiblePage = Boolean(
    activeAyah && (focusedSurah === null || activeAyah.surah === focusedSurah) && visibleReaderPages.includes(pageForAyah(activeAyah.surah, activeAyah.ayah) ?? -1)
  );
  // MULTI_SURAH_PLAY_CHOOSER_V061
  // A Mushaf page may contain the end of one Surah plus one or more new Surahs.
  // Keep one playback choice per visible Surah, starting at the first ayah the
  // user can actually see on this page/spread.
  const visibleReaderSurahChoices = (() => {
    const firstVisible = new Map<number, QuranAyah>();
    for (const page of visibleReaderPages) {
      for (const ayah of readerPageAyahs(page)) {
        if (!firstVisible.has(ayah.surah)) firstVisible.set(ayah.surah, ayah);
      }
    }
    return [...firstVisible.values()].map((ayah) => ({
      surah: ayah.surah,
      startAyah: ayah.ayah,
      surahInfo: getSurah(ayah.surah)
    }));
  })();
  const readerAudioStartedFromVisibleView = Boolean(
    audioQueue[0] && (
      visibleReaderPages.includes(pageForAyah(audioQueue[0].surah, audioQueue[0].ayah) ?? -1) ||
      activeAyahOnVisiblePage
    )
  );

  // Reader, Radio and the Quran menu own the audio controls while they are visible.
  // Everywhere else, App.tsx may show the single global persistent player.
  useEffect(() => {
    onLocalAudioSurfaceChange?.(screen === "reader" || screen === "radio" || menuOpen);
  }, [screen, menuOpen, onLocalAudioSurfaceChange]);

  useEffect(() => () => {
    onLocalAudioSurfaceChange?.(false);
  }, [onLocalAudioSurfaceChange]);

  useEffect(() => {
    void (async () => {
      const [savedLast, savedBookmarks, savedAudioPrefs, savedMemorize, savedRadioPlaylist] = await Promise.all([
        AsyncStorage.getItem(KEYS.last),
        AsyncStorage.getItem(KEYS.bookmarks),
        AsyncStorage.getItem(KEYS.audioPrefs),
        AsyncStorage.getItem(KEYS.memorize),
        AsyncStorage.getItem(KEYS.radioPlaylist)
      ]);
      try { if (savedLast) setLastPosition(JSON.parse(savedLast) as Position); } catch {}
      try { if (savedBookmarks) setBookmarks(JSON.parse(savedBookmarks) as string[]); } catch {}
      try { if (savedAudioPrefs) setAudioPrefs({ ...DEFAULT_AUDIO_PREFS, ...JSON.parse(savedAudioPrefs) }); } catch {}
      try { if (savedMemorize) setMemorizeRange(JSON.parse(savedMemorize) as Range); } catch {}
      try { if (savedRadioPlaylist) setRadioPlaylist(JSON.parse(savedRadioPlaylist) as number[]); } catch {}
      setLoaded(true);
    })();
  }, []);

  const persistAudioPrefs = (patch: Partial<AudioPrefs>) => {
    setAudioPrefs((current) => {
      const next = { ...current, ...patch };
      void AsyncStorage.setItem(KEYS.audioPrefs, JSON.stringify(next));
      return next;
    });
  };

  const persistLast = (next: Position) => {
    setLastPosition(next);
    void AsyncStorage.setItem(KEYS.last, JSON.stringify(next));
  };

  const persistPlaylist = (next: number[]) => {
    setRadioPlaylist(next);
    void AsyncStorage.setItem(KEYS.radioPlaylist, JSON.stringify(next));
  };

  const openReader = (surah: number, ayah = 1, from: Screen = screen, layout?: "mushaf" | "focused") => {
    const target = getAyah(surah, ayah);
    if (!target) return;
    const next = { surah: target.surah, ayah: target.ayah };
    setPosition(next);
    setSelectedAyah(null);
    if (from !== "reader" || layout) setLayoutOverride(layout ?? null);
    if (from !== "reader") setBackTarget(from);
    persistLast(next);
    setScreen("reader");
  };

  const openPage = (page: number) => {
    const safe = clamp(page, 1, 604);
    const start = pages[safe - 1];
    if (!start) return;
    const next = { surah: start.surah, ayah: start.ayah };
    readerAtTop.current = true;
    readerAtBottom.current = false;
    readerLastScrollY.current = 0;
    readerScrollDirection.current = null;
    verticalGestureStartY.current = null;
    setPosition(next);
    setSelectedAyah(null);
    setReaderPlayChooserOpen(false);
    persistLast(next);
  };

  const openJuz = (juz: number, from: Screen = screen) => {
    const start = juzStarts.find((item) => item.juz === clamp(juz, 1, 30));
    if (!start) return;
    openReader(start.surah, start.ayah, from);
  };

  const openMushafPageFrom = (page: number, from: Screen = screen) => {
    const start = pages[clamp(page, 1, 604) - 1];
    if (!start) return;
    openReader(start.surah, start.ayah, from);
  };

  const turnReaderPage = (direction: -1 | 1) => {
    if (focusedSurah !== null) {
      const edge = direction > 0 ? Math.max(...visibleReaderPages) : Math.min(...visibleReaderPages);
      const target = readerPageAyahs(edge + direction)[0];
      if (target) openReader(target.surah, target.ayah);
      return;
    }
    if (spreadMode) {
      const left = currentPage === 1 ? 1 : currentPage % 2 === 0 ? currentPage : currentPage - 1;
      openPage(direction > 0 ? Math.min(604, left + 2) : Math.max(1, left - 2));
      return;
    }
    openPage(clamp(currentPage + direction, 1, 604));
  };

  const readerPanResponder = useMemo(
    () => PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: (_event, gestureState) => {
        const horizontal = Math.abs(gestureState.dx);
        const vertical = Math.abs(gestureState.dy);

        if (appearance.browseMode === "horizontal") {
          return horizontal >= 24 && horizontal > vertical * 1.25;
        }

        if (appearance.browseMode !== "vertical") return false;
        if (vertical < 12 || vertical <= horizontal * 1.05) return false;

        const contentFits = readerContentHeight.current <= readerViewportHeight.current + 12;
        if (gestureState.dy < 0) return readerAtBottom.current || contentFits;
        if (gestureState.dy > 0) return readerAtTop.current || readerLastScrollY.current <= 8 || contentFits;
        return false;
      },
      onPanResponderRelease: (_event, gestureState) => {
        if (appearance.browseMode === "horizontal") {
          if (Math.abs(gestureState.dx) < 40) return;
          turnReaderPage(gestureState.dx > 0 ? 1 : -1);
          return;
        }

        if (appearance.browseMode !== "vertical" || Math.abs(gestureState.dy) < 26) return;
        const contentFits = readerContentHeight.current <= readerViewportHeight.current + 12;
        if (gestureState.dy < 0 && (readerAtBottom.current || contentFits)) {
          turnReaderPage(1);
        } else if (gestureState.dy > 0 && (readerAtTop.current || readerLastScrollY.current <= 8 || contentFits)) {
          turnReaderPage(-1);
        }
      },
      onPanResponderTerminate: () => {
        verticalGestureStartY.current = null;
      }
    }),
    [appearance.browseMode, currentPage, spreadMode, focusedSurah, firstFocusedPage, lastFocusedPage]
  );

  const handleVerticalTouchStart = (event: { nativeEvent: { pageY: number } }) => {
    if (appearance.browseMode !== "vertical") return;
    verticalGestureStartY.current = event.nativeEvent.pageY;
  };

  const handleVerticalTouchEnd = (event: { nativeEvent: { pageY: number } }) => {
    if (appearance.browseMode !== "vertical") {
      verticalGestureStartY.current = null;
      return;
    }
    const start = verticalGestureStartY.current;
    verticalGestureStartY.current = null;
    if (start == null) return;
    const dy = event.nativeEvent.pageY - start;
    if (Math.abs(dy) < 24) return;

    // A Mushaf page that fits entirely inside the viewport never produces enough
    // scroll events to mark itself as "at bottom". Treat it as both scroll edges
    // so an upward/downward page gesture always works. This applies regardless of
    // whether the reader was opened from Surah, Juz, Pages, Search or Bookmark.
    const contentFits = readerContentHeight.current <= readerViewportHeight.current + 12;
    if (dy < 0 && (readerAtBottom.current || contentFits)) turnReaderPage(1);
    else if (dy > 0 && (readerAtTop.current || contentFits)) turnReaderPage(-1);
  };


  const handleReaderSurfaceTouchStart = (event: { nativeEvent: { pageX: number; pageY: number } }) => {
    readerTapStart.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, time: Date.now() };
  };

  const handleReaderSurfaceTouchEnd = (event: { nativeEvent: { pageX: number; pageY: number } }) => {
    const start = readerTapStart.current;
    readerTapStart.current = null;
    if (!start) return;
    const dx = event.nativeEvent.pageX - start.x;
    const dy = event.nativeEvent.pageY - start.y;
    const elapsed = Date.now() - start.time;
    if (Math.abs(dx) <= 10 && Math.abs(dy) <= 10 && elapsed <= 350) {
      setPlayerVisible((visible) => !visible);
    }
  };

  const handleBack = () => {
    if (readerPlayChooserOpen) { setReaderPlayChooserOpen(false); return true; }
    if (appearanceOpen) { setAppearanceOpen(false); return true; }
    if (menuOpen) { setMenuOpen(false); return true; }
    if (screen === "home") { onBackHome(); return true; }
    if (screen === "reader") { setScreen(backTarget); return true; }
    setScreen("home");
    return true;
  };

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", handleBack);
    return () => subscription.remove();
  }, [screen, backTarget, menuOpen, appearanceOpen]);

  const clearAppNavTimer = () => {
    if (appNavHideTimer.current) {
      clearTimeout(appNavHideTimer.current);
      appNavHideTimer.current = null;
    }
  };

  const scheduleAppNavHide = () => {
    clearAppNavTimer();
    appNavHideTimer.current = setTimeout(() => {
      onAppNavVisibilityChange?.(false);
      appNavHideTimer.current = null;
    }, 1800);
  };

  const revealAppNav = () => {
    if (screen === "reader" || screen === "radio") return;
    onAppNavVisibilityChange?.(true);
    if (screen !== "home") scheduleAppNavHide();
  };

  useEffect(() => {
    clearAppNavTimer();
    if (screen === "reader" || screen === "radio") {
      onAppNavVisibilityChange?.(false);
      return;
    }
    onAppNavVisibilityChange?.(true);
    if (screen !== "home") scheduleAppNavHide();
    return clearAppNavTimer;
  }, [screen, onAppNavVisibilityChange]);

  useEffect(() => () => {
    clearAppNavTimer();
    onAppNavVisibilityChange?.(true);
  }, [onAppNavVisibilityChange]);

  const toggleBookmark = (ayah: QuranAyah) => {
    const key = refKey(ayah);
    const alreadySaved = bookmarks.includes(key);
    const next = alreadySaved ? bookmarks.filter((item) => item !== key) : [key, ...bookmarks];
    setBookmarks(next);
    void AsyncStorage.setItem(KEYS.bookmarks, JSON.stringify(next));
    const surahName = ar ? getSurah(ayah.surah)?.nameArabic : getSurah(ayah.surah)?.nameTransliterated;
    setBookmarkNotice(alreadySaved
      ? tr(`Bookmark removed • ${surahName ?? "Qur’an"} ${ayah.surah}:${ayah.ayah}`, `تمت إزالة العلامة • ${surahName ?? "القرآن"} ${num(ayah.surah)}:${num(ayah.ayah)}`)
      : tr(`Bookmarked • ${surahName ?? "Qur’an"} ${ayah.surah}:${ayah.ayah}`, `تم الحفظ في العلامات • ${surahName ?? "القرآن"} ${num(ayah.surah)}:${num(ayah.ayah)}`));
  };

  useEffect(() => {
    if (!bookmarkNotice) return;
    const timer = setTimeout(() => setBookmarkNotice(null), 1800);
    return () => clearTimeout(timer);
  }, [bookmarkNotice]);

  const startMemorizing = (ayah: QuranAyah) => {
    const next = { surah: ayah.surah, start: ayah.ayah, end: ayah.ayah };
    setMemorizeRange(next);
    setMemorizeHidden(false);
    void AsyncStorage.setItem(KEYS.memorize, JSON.stringify(next));
    setScreen("memorize");
  };

  const nativeQueuePayload = (queue: QuranAyah[], reciterId = audioPrefs.reciter) => JSON.stringify(
    queue.map((ayah) => {
      const surah = getSurah(ayah.surah);
      const reciter = reciterInfo(reciterId);
      return {
        url: audioUrl(ayah, reciterId),
        title: `${ar ? surah?.nameArabic : surah?.nameTransliterated ?? `Surah ${ayah.surah}`} • ${tr("Ayah", "الآية")} ${num(ayah.ayah)}`,
        subtitle: `${ar ? reciter.ar : reciter.en} • Hassoun`
      };
    })
  );

  const playNativeAyah = (ayah: QuranAyah, reciterId = audioPrefs.reciter) => {
    if (!QuranAudio) return;
    completionRef.current = null;
    setPlayingRadioSurah(null);
    QuranAudio.playQueue(nativeQueuePayload([ayah], reciterId), 0, false, audioPrefs.speed);
  };

  const playQueue = (queue: QuranAyah[], repeat = false, fromRadioSurah = false) => {
    const first = queue[0];
    if (!first || !QuranAudio) return;
    setPlayingRadioSurah(fromRadioSurah ? first.surah : null);
    setAudioQueue(queue);
    setAudioIndex(0);
    setRepeatQueue(repeat);
    completionRef.current = null;
    QuranAudio.playQueue(nativeQueuePayload(queue), 0, repeat, audioPrefs.speed, fromRadioSurah);
  };

  const playAyah = (ayah: QuranAyah, repeat = false) => playQueue([ayah], repeat);
  const playSurah = (surah: number, repeat = false) => playQueue(getSurahAyahs(surah), repeat);
  const playVisibleReaderPages = (repeat = false) => {
    const queue = visibleReaderPages.flatMap(readerPageAyahs);
    playQueue(queue, repeat);
  };
  const playReaderSurahFromVisibleAyah = (surah: number, startAyah: number, repeat = false) => {
    // Start exactly where this Surah first appears on the visible Mushaf page,
    // then keep playing the same Surah across as many following pages as needed.
    const queue = getSurahAyahs(surah).filter((ayah) => ayah.ayah >= startAyah);
    setReaderPlayChooserOpen(false);
    playQueue(queue, repeat);
  };
  const startReaderPlaybackFromView = () => {
    if (!visibleReaderSurahChoices.length) return;
    if (visibleReaderSurahChoices.length === 1) {
      const choice = visibleReaderSurahChoices[0]!;
      playReaderSurahFromVisibleAyah(choice.surah, choice.startAyah, false);
      return;
    }
    // Do not silently choose the first Surah when several are visible.
    setReaderPlayChooserOpen(true);
  };

  const toggleSelectedPlayback = (ayah: QuranAyah) => {
    const sameAyah = activeAyah?.surah === ayah.surah && activeAyah?.ayah === ayah.ayah;
    if (!sameAyah) {
      playAyah(ayah, false);
      return;
    }
    if (audioStatus.state === "playing") QuranAudio?.pause();
    else if (audioStatus.state === "paused") QuranAudio?.resume();
    else playAyah(ayah, repeatQueue);
  };

  const stopSelectedPlayback = () => {
    QuranAudio?.stop();
    setAudioQueue([]);
    setAudioIndex(-1);
    setRepeatQueue(false);
    completionRef.current = null;
  };

  const replaySelected = (ayah: QuranAyah) => {
    playAyah(ayah, false);
  };

  const toggleSelectedLoop = (ayah: QuranAyah) => {
    const sameAyah = activeAyah?.surah === ayah.surah && activeAyah?.ayah === ayah.ayah && audioQueue.length === 1;
    if (!sameAyah) {
      playAyah(ayah, true);
      return;
    }
    const nextRepeat = !repeatQueue;
    setRepeatQueue(nextRepeat);
    QuranAudio?.setRepeat(nextRepeat);
    if (audioStatus.state === "completed" || audioStatus.state === "idle") playAyah(ayah, nextRepeat);
  };

  const copySelectedText = async (ayah: QuranAyah) => {
    await Clipboard.setStringAsync(ayah.text);
    setCopiedSelection(true);
    setTimeout(() => setCopiedSelection(false), 1400);
  };

  const translateSelectedText = async (ayah: QuranAyah) => {
    try {
      const response = await fetch(`https://api.alquran.cloud/v1/ayah/${ayah.surah}:${ayah.ayah}/en.sahih`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json() as { data?: { text?: string } };
      const translation = payload.data?.text?.trim();
      if (!translation) throw new Error("No translation returned");
      const surahName = getSurah(ayah.surah)?.nameTransliterated ?? `Surah ${ayah.surah}`;
      Alert.alert(`${surahName} • Ayah ${ayah.ayah}`, translation);
    } catch {
      Alert.alert(tr("Translation unavailable", "الترجمة غير متاحة"), tr("Please check your internet connection and try again.", "تحقق من اتصال الإنترنت وحاول مرة أخرى."));
    }
  };

  const togglePlayerPlayback = () => {
    if (audioStatus.state === "loading" && screen === "radio") return;
    if (screen === "reader") {
      // Pause/resume only when this reader session was started from the current
      // visible page/spread. If the existing audio belongs somewhere else, Play
      // starts from what the user is looking at instead.
      if (readerAudioStartedFromVisibleView && audioStatus.state === "playing") { QuranAudio?.pause(); return; }
      if (readerAudioStartedFromVisibleView && audioStatus.state === "paused") { QuranAudio?.resume(); return; }
      startReaderPlaybackFromView();
      return;
    }
    if (audioStatus.state === "playing") { QuranAudio?.pause(); return; }
    if (audioStatus.state === "paused") { QuranAudio?.resume(); return; }
    if (screen === "radio" && audioStatus.mode === "range") {
      if (audioStatus.state === "completed") playFullQuranRange(repeatQueue);
      else QuranAudio?.resume();
      return;
    }
    if (!activeAyah) { playSurah(position.surah, false); return; }
    QuranAudio?.resume();
  };

  const playPlaylist = (repeat = false) => {
    const queue: QuranAyah[] = [];
    for (const surah of radioPlaylist) queue.push(...getSurahAyahs(surah));
    playQueue(queue, repeat);
  };

  const playFullQuranRange = (repeat = false) => {
    if (!QuranAudio) return;
    const start = clamp(radioStartSurah, 1, 114);
    const end = radioOngoing ? 114 : clamp(Math.max(start, radioEndSurah), start, 114);
    const lastAyahs = getSurahAyahs(end);
    const lastAyah = lastAyahs[lastAyahs.length - 1];
    if (!lastAyah) return;
    const reciter = reciterInfo(audioPrefs.reciter);
    const startAbsolute = absoluteIndex(start, 1) + 1;
    const endAbsolute = absoluteIndex(end, lastAyah.ayah) + 1;
    // Do not build thousands of JS objects or pass a multi-megabyte JSON Intent.
    // Reset the single-Surah card when starting a continuous range.
    setPlayingRadioSurah(null);
    setAudioQueue([]);
    setAudioIndex(-1);
    setRepeatQueue(repeat);
    completionRef.current = null;
    QuranAudio.playRange(startAbsolute, endAbsolute, reciter.audioId ?? reciter.id, reciter.bitrate, ar ? reciter.ar : reciter.en, repeat, audioPrefs.speed);
  };

  const stopAudio = () => {
    QuranAudio?.stop();
    setPlayingRadioSurah(null);
    setAudioQueue([]);
    setAudioIndex(-1);
    setRepeatQueue(false);
    setAudioStatus({ available: Boolean(QuranAudio), state: "idle", positionMs: 0, durationMs: 0, speed: audioPrefs.speed });
  };

  const nextAudio = () => {
    QuranAudio?.next();
  };

  const previousAudio = () => {
    QuranAudio?.previous();
  };

  useEffect(() => QuranAudio?.subscribeStatus((status) => {
    setAudioStatus((previous) => (
      previous.state === status.state && previous.positionMs === status.positionMs &&
      previous.durationMs === status.durationMs && previous.speed === status.speed &&
      previous.url === status.url && previous.title === status.title && previous.subtitle === status.subtitle &&
      previous.queueIndex === status.queueIndex && previous.queueSize === status.queueSize &&
      previous.repeat === status.repeat && previous.mode === status.mode
    ) ? previous : status);
    if (typeof status.queueIndex === "number" && status.queueIndex >= 0 && status.queueIndex < audioQueue.length) {
      setAudioIndex(status.queueIndex);
    }
    if (typeof status.repeat === "boolean") setRepeatQueue(status.repeat);
    if (status.state === "idle") {
      setPlayingRadioSurah(null);
      if (audioQueue.length) {
        setAudioQueue([]);
        setAudioIndex(-1);
        setRepeatQueue(false);
      }
    }
  }), [audioQueue.length]);

  useEffect(() => {
    if (!activeAyah) return;
    persistLast({ surah: activeAyah.surah, ayah: activeAyah.ayah });
  }, [audioIndex]);

  const updateReciter = (id: string) => {
    if (id === audioPrefs.reciter) return;
    persistAudioPrefs({ reciter: id });
    const reciter = reciterInfo(id);
    QuranAudio.switchReciter(reciter.audioId ?? id, reciter.bitrate, ar ? reciter.ar : reciter.en);
  };

  const updateSpeed = (speed: number) => {
    const safe = Math.round(clamp(speed, 0.5, 2) * 10) / 10;
    persistAudioPrefs({ speed: safe });
    QuranAudio?.setSpeed(safe);
  };


  if (!quranReady()) {
    return <View style={styles.centered}><Text style={styles.big}>📖</Text><Text style={styles.centerTitle}>{tr("Qur’an data unavailable", "بيانات القرآن غير متاحة")}</Text><Pressable onPress={onBackHome} style={styles.primary}><Text style={styles.primaryText}>{tr("Back", "رجوع")}</Text></Pressable></View>;
  }
  if (!loaded) return <View style={styles.centered}><Text>{tr("Loading Qur’an…", "جارٍ تحميل القرآن…")}</Text></View>;

  const topBar = (title: string, subtitle?: string) => (
    <View style={styles.topBar}>
      <Pressable onPress={handleBack} style={styles.iconButton}><Text style={styles.back}>{ar ? "›" : "‹"}</Text></Pressable>
      <BrandMark size={36} />
      <View style={styles.topCopy}><Text style={[styles.topTitle, ar && styles.rtl]}>{title}</Text>{subtitle ? <Text style={[styles.topSubtitle, ar && styles.rtl]}>{subtitle}</Text> : null}</View>
      <Pressable onPress={() => setMenuOpen(true)} style={styles.topMenuButton}><Text style={styles.topMenuIcon}>☰</Text></Pressable>
    </View>
  );

  const miniPlayer = playerAyah ? (
    <View style={styles.miniPlayer}>
      <Pressable disabled={!activeAyahOnVisiblePage} onPress={() => QuranAudio?.seekBy(-10000)} style={[styles.playerControl, !activeAyahOnVisiblePage && styles.playerControlDisabled]}><Text style={styles.playerControlText}>−10</Text></Pressable>
      <Pressable onPress={togglePlayerPlayback} style={styles.playerMain}><Text style={styles.playerMainText}>{audioStatus.state === "playing" && activeAyahOnVisiblePage ? "Ⅱ" : "▶"}</Text></Pressable>
      <Pressable disabled={!activeAyahOnVisiblePage} onPress={() => QuranAudio?.seekBy(10000)} style={[styles.playerControl, !activeAyahOnVisiblePage && styles.playerControlDisabled]}><Text style={styles.playerControlText}>+10</Text></Pressable>
      <Pressable onPress={() => updateSpeed(audioPrefs.speed >= 2 ? 0.5 : audioPrefs.speed + 0.1)} style={styles.playerSpeedPill}><Text style={styles.playerSpeedText}>{audioPrefs.speed.toFixed(1)}×</Text></Pressable>
    </View>
  ) : null;

  const continueSurah = getSurah(lastPosition?.surah ?? 1);
  const continuePage = lastPosition ? pageForAyah(lastPosition.surah, lastPosition.ayah) ?? 1 : 1;
  const continueJuz = lastPosition ? juzForAyah(lastPosition.surah, lastPosition.ayah) ?? 1 : 1;
  const continuePercent = lastPosition && continueSurah ? Math.max(1, Math.min(100, Math.round((lastPosition.ayah / continueSurah.ayahCount) * 100))) : 0;

  const home = (
    <ScrollView style={styles.flex} contentContainerStyle={styles.homeContent} showsVerticalScrollIndicator={false}>
      <View style={styles.heroHeader}>
        <Pressable onPress={onBackHome} style={styles.iconButton}><Text style={styles.back}>{ar ? "›" : "‹"}</Text></Pressable>
        <BrandMark size={42} />
        <View style={styles.topCopy}><Text style={styles.eyebrow}>☾ {tr("HASSOUN QUR’AN", "قرآن Hassoun")}</Text><Text style={[styles.heroTitle, ar && styles.rtl]}>{tr("The Noble Qur’an", "القرآن الكريم")}</Text><Text style={[styles.heroSub, ar && styles.rtl]}>{tr("Read • listen • memorize", "اقرأ • استمع • احفظ")}</Text></View>
        <View style={styles.verifiedBadge}><Text style={styles.verifiedText}>✓ {tr("Verified", "موثّق")}</Text></View>
      </View>

      <Pressable onPress={() => setScreen("search")} style={styles.searchBox}><Text style={styles.searchIcon}>⌕</Text><Text style={[styles.searchPlaceholder, ar && styles.rtl]}>{tr("Search any word, ayah, Surah, Juz’ or page", "ابحث بكلمة أو آية أو سورة أو جزء أو صفحة")}</Text><Text style={styles.searchFilter}>☷</Text></Pressable>

      <View style={styles.homeShortcutRow}>
        <Pressable onPress={() => setScreen("surahs")} style={styles.homeShortcut}><Text style={styles.homeShortcutIcon}>🕋</Text><Text style={styles.homeShortcutText}>{tr("Surahs", "السور")}</Text></Pressable>
        <Pressable onPress={() => setScreen("juz")} style={styles.homeShortcut}><Text style={styles.homeShortcutIcon}>❂</Text><Text style={styles.homeShortcutText}>{tr("Juz’", "الأجزاء")}</Text></Pressable>
        <Pressable onPress={() => setScreen("pages")} style={styles.homeShortcut}><Text style={styles.homeShortcutIcon}>📖</Text><Text style={styles.homeShortcutText}>{tr("Pages", "الصفحات")}</Text></Pressable>
        <Pressable onPress={() => setScreen("bookmarks")} style={styles.homeShortcut}><Text style={styles.homeShortcutIcon}>🔖</Text><Text style={styles.homeShortcutText}>{tr("Bookmarks", "العلامات")}</Text></Pressable>
      </View>

      <Pressable onPress={() => openReader(lastPosition?.surah ?? 1, lastPosition?.ayah ?? 1, "home")} style={styles.continueCard}>
        <View style={styles.continueIllustration}><Text style={styles.continueIcon}>📖</Text><Text style={styles.continueMoon}>☾</Text></View>
        <View style={styles.topCopy}><Text style={styles.continueEyebrow}>✦ {tr("CONTINUE READING", "تابع القراءة")}</Text><View style={styles.continueTitleRow}><Text style={[styles.continueTitle, ar && styles.rtl]}>{ar ? continueSurah?.nameArabic : continueSurah?.nameTransliterated}</Text>{!ar ? <Text style={styles.continueArabic}>{continueSurah?.nameArabic}</Text> : null}</View><Text style={[styles.continueMeta, ar && styles.rtl]}>{tr(`Ayah ${lastPosition?.ayah ?? 1} • Page ${continuePage} • Juz’ ${continueJuz}`, `الآية ${num(lastPosition?.ayah ?? 1)} • الصفحة ${num(continuePage)} • الجزء ${num(continueJuz)}`)}</Text><View style={styles.readingTrack}><View style={[styles.readingFill, { width: `${continuePercent}%` }]} /></View><Text style={styles.readingProgress}>{tr(`${continuePercent}% through this Surah`, `${num(continuePercent)}٪ من هذه السورة`)}</Text></View>
        <Text style={styles.lightArrow}>{ar ? "‹" : "›"}</Text>
      </Pressable>

      <Text style={[styles.sectionHeading, ar && styles.rtl]}>{tr("Explore", "استكشف")}</Text>
      <View style={styles.featureGrid}>
        <Pressable onPress={() => setScreen("surahs")} style={styles.featureCard}><View style={styles.featureIcon}><Text style={styles.gridEmoji}>🕋</Text></View><Text style={styles.featureTitle}>{tr("Surahs", "السور")}</Text><Text style={styles.featureMeta}>{tr("114 Surahs", `${num(114)} سورة`)}</Text></Pressable>
        <Pressable onPress={() => setScreen("juz")} style={styles.featureCard}><View style={styles.featureIcon}><Text style={styles.gridEmoji}>❂</Text></View><Text style={styles.featureTitle}>{tr("Juz’", "الأجزاء")}</Text><Text style={styles.featureMeta}>{tr("30 Juz’", `${num(30)} جزء`)}</Text></Pressable>
        <Pressable onPress={() => setScreen("pages")} style={styles.featureCard}><View style={styles.featureIcon}><Text style={styles.gridEmoji}>📖</Text></View><Text style={styles.featureTitle}>{tr("Pages", "الصفحات")}</Text><Text style={styles.featureMeta}>{tr("604 Pages", `${num(604)} صفحة`)}</Text></Pressable>
        <Pressable onPress={() => setScreen("bookmarks")} style={styles.featureCard}><View style={styles.featureIcon}><Text style={styles.gridEmoji}>🔖</Text></View><Text style={styles.featureTitle}>{tr("Bookmarks", "العلامات")}</Text><Text style={styles.featureMeta}>{tr(`${bookmarks.length} saved`, `${num(bookmarks.length)} محفوظة`)}</Text></Pressable>
        <Pressable onPress={() => setScreen("memorize")} style={styles.featureCard}><View style={styles.featureIcon}><Text style={styles.gridEmoji}>◌</Text></View><Text style={styles.featureTitle}>{tr("Memorize", "الحفظ")}</Text><Text style={styles.featureMeta}>{tr("Focused practice", "مراجعة مركزة")}</Text></Pressable>
        <Pressable onPress={() => setScreen("radio")} style={[styles.featureCard, styles.radioFeatureCard]}><View style={[styles.featureIcon, styles.radioGridIcon]}><Text style={styles.gridEmoji}>📻</Text></View><Text style={styles.featureTitle}>{tr("Qur’an Radio", "إذاعة القرآن")}</Text><Text style={styles.featureMeta}>{tr("Reciters • playlists", "قراء • قوائم")}</Text></Pressable>
      </View>

      <View style={styles.recentCard}><View style={styles.recentHeader}><Text style={styles.recentTitle}>↻ {tr("Recent", "الأخيرة")}</Text><Text style={styles.recentViewAll}>{tr("Quick access", "وصول سريع")}</Text></View><View style={styles.recentRow}><Pressable onPress={() => openMushafPageFrom(continuePage, "home")} style={styles.recentItem}><Text style={styles.recentIcon}>📖</Text><Text style={styles.recentItemTitle}>{tr("Last Page", "آخر صفحة")}</Text><Text style={styles.recentItemMeta}>{tr(`Page ${continuePage}`, `صفحة ${num(continuePage)}`)}</Text></Pressable><Pressable onPress={() => openJuz(continueJuz, "home")} style={styles.recentItem}><Text style={styles.recentIcon}>❂</Text><Text style={styles.recentItemTitle}>{tr("Last Juz’", "آخر جزء")}</Text><Text style={styles.recentItemMeta}>{tr(`Juz’ ${continueJuz}`, `الجزء ${num(continueJuz)}`)}</Text></Pressable><Pressable onPress={() => setScreen("search")} style={styles.recentItem}><Text style={styles.recentIcon}>⌕</Text><Text style={styles.recentItemTitle}>{tr("Search", "بحث")}</Text><Text style={styles.recentItemMeta}>{query.trim() || tr("Qur’an", "القرآن")}</Text></Pressable></View></View>

      <View style={styles.infoCard}><Text style={styles.infoIcon}>✓</Text><View style={styles.topCopy}><Text style={styles.infoTitle}>{tr("Verified Uthmani Qur’an", "نص عثماني موثّق")}</Text><Text style={styles.infoText}>{tr("Exact Mushaf fonts, Tajweed mode, and local verified Arabic text fallback.", "خطوط المصحف الدقيقة، وضع التجويد، ونص عربي موثّق محفوظ محلياً.")}</Text></View></View>
    </ScrollView>
  );

  const surahList = (
    <View style={styles.flex}>
      {topBar(tr("Surahs", "السور"), tr("114 Surahs", `${num(114)} سورة`))}
      <FlatList data={surahs} keyExtractor={(item) => String(item.number)} contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const shared = sharedPageIndex.get(item.number) ?? [];
          const chipLabel = shared.length === 1
            ? tr(`Shared p. ${num(shared[0]!.page)}`, `مشتركة ص ${num(shared[0]!.page)}`)
            : tr(`Shared · ${num(shared.length)} pages`, `مشتركة · ${num(shared.length)} صفحات`);
          return (
            <Pressable onPress={() => openReader(item.number, 1, "surahs")} style={[styles.row, styles.surahIndexRow]}>
              <View style={styles.numberBadge}><Text style={styles.numberText}>{num(item.number)}</Text></View>
              <View style={styles.topCopy}>
                <Text style={[styles.rowTitle, ar && styles.rtl]}>{ar ? item.nameArabic : item.nameTransliterated}</Text>
                <Text style={[styles.rowMeta, ar && styles.rtl]}>{ar ? `${num(item.ayahCount)} آية` : `${item.nameEnglish} • ${item.ayahCount} ayahs`}</Text>
              </View>
              <View style={[styles.sharedChipColumn, width < 390 && styles.sharedChipColumnCompact]}>
              {shared.length ? (
                <Pressable accessibilityRole="button"
                  accessibilityLabel={tr(`${chipLabel}, ${item.nameTransliterated}`, `${chipLabel}، ${item.nameArabic}`)}
                  onPress={(event) => { event.stopPropagation(); setLayoutPickerSurah(item); }} style={styles.sharedChipTarget}>
                  <View style={[styles.sharedChip, ar && styles.sharedChipRtl]}>
                    <View accessible={false} style={styles.sharedBook}><View style={[styles.sharedBookLeaf,styles.sharedBookLeft]}/><View style={[styles.sharedBookLeaf,styles.sharedBookRight]}/></View>
                    <Text style={styles.sharedChipLabel} numberOfLines={1}>{chipLabel}</Text>
                    <Text accessible={false} style={styles.sharedChevron}>{ar ? "‹" : "›"}</Text>
                  </View>
                </Pressable>
              ) : null}
              </View>
              <View style={[styles.surahArabicColumn, width < 390 && styles.surahArabicColumnCompact]}>
                <Text style={[styles.rowArabic, styles.surahArabicColumnText]}>{item.nameArabic}</Text>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );

  const juzList = (
    <View style={styles.flex}>{topBar(tr("Browse by Juz’", "التصفح حسب الجزء"), tr("30 equal parts of the Qur’an", "ثلاثون جزءاً من القرآن"))}<FlatList data={juzStarts} keyExtractor={(item) => String(item.juz)} contentContainerStyle={styles.listContent} renderItem={({ item }) => { const surah = getSurah(item.surah); return <Pressable onPress={() => openJuz(item.juz, "juz")} style={styles.juzRow}><View style={styles.juzBadge}><Text style={styles.juzBadgeText}>{num(item.juz)}</Text></View><View style={styles.topCopy}><Text style={styles.rowTitle}>{tr(`Juz’ ${item.juz}`, `الجزء ${num(item.juz)}`)}</Text><Text style={styles.rowMeta}>{ar ? surah?.nameArabic : surah?.nameTransliterated} • {tr(`Ayah ${item.ayah}`, `الآية ${num(item.ayah)}`)}</Text></View><Text style={styles.juzPage}>{tr(`Page ${item.page}`, `صفحة ${num(item.page)}`)}</Text></Pressable>; }} /></View>
  );

  const pageList = (
    <View style={styles.flex}>{topBar(tr("Browse by Pages", "التصفح حسب الصفحات"), tr("604 Mushaf pages", "٦٠٤ صفحات من المصحف"))}<View style={styles.pageSearchRow}><TextInput value={pageJump} onChangeText={setPageJump} keyboardType="number-pad" placeholder={tr("Go to page 1–604", "اذهب إلى صفحة ١–٦٠٤")} placeholderTextColor="#8a938f" style={styles.pageSearchInput} /><Pressable onPress={() => openMushafPageFrom(Number(asciiDigits(pageJump)) || 1, "pages")} style={styles.pageGo}><Text style={styles.pageGoText}>{tr("Go", "اذهب")}</Text></Pressable></View><FlatList data={pageNumbers} numColumns={6} keyExtractor={(item) => String(item)} contentContainerStyle={styles.pageGrid} columnWrapperStyle={styles.pageGridRow} renderItem={({ item }) => <Pressable onPress={() => openMushafPageFrom(item, "pages")} style={styles.pageTile}><Text style={styles.pageTileText}>{num(item)}</Text></Pressable>} /></View>
  );

  const handleSearchNavigate = () => {
    const raw = asciiDigits(query.trim().toLowerCase());
    const pageMatch = raw.match(/^(?:page|p|صفحة)\s*#?\s*(\d{1,3})$/i);
    if (pageMatch) { openMushafPageFrom(clamp(Number(pageMatch[1]), 1, 604), "search"); return; }
    const juzMatch = raw.match(/^(?:juz|juz'|juz’|جزء|الجزء)\s*#?\s*(\d{1,2})$/i);
    if (juzMatch) { openJuz(clamp(Number(juzMatch[1]), 1, 30), "search"); }
  };

  const renderSearchResult = ({ item }: { item: QuranSearchResult }) => (
    <Pressable accessibilityRole="button" onPress={() => openReader(item.surah.number, item.ayah?.ayah ?? 1, "search")} style={styles.searchResult}>
      <Text style={styles.resultTitle}>{ar ? item.surah.nameArabic : item.surah.nameTransliterated} {item.ayah ? `${num(item.surah.number)}:${num(item.ayah.ayah)}` : ""}</Text>
      {item.ayah ? <>
        <Text style={styles.resultArabic} numberOfLines={3}>{item.ayah.text}</Text>
        {item.englishText ? <View style={styles.searchTranslation}>
          <Text style={styles.searchTranslationSource}>{tr("English translation · Marmaduke Pickthall", "الترجمة الإنجليزية · مارمادوك بكتال")}</Text>
          <Text style={styles.searchTranslationText} numberOfLines={4}>{item.englishText}</Text>
        </View> : null}
        <Text style={[styles.searchResultLink, ar && styles.rtl]}>{tr("Open verse ›", "افتح الآية")}</Text>
      </> : <Text style={styles.rowMeta}>{item.surah.nameEnglish}</Text>}
    </Pressable>
  );
  const exactPreview = exactSearch?.results[0];
  const exactInsight = exactSearch?.insight;
  const contextVerses = exactPreview?.ayah ? [exactPreview.ayah.ayah - 1, exactPreview.ayah.ayah + 1]
    .filter(ayah => ayah >= 1 && ayah <= exactPreview.surah.ayahCount) : [];
  const searchHeader = exactSearch ? (
    <View>
      <View style={styles.searchCountCard}>
        <Text style={[styles.searchCountSource, ar && styles.rtl]}>{exactSearch.language === "en"
          ? tr("English · Pickthall translation", "الإنجليزية · ترجمة بكتال")
          : tr("Arabic · Qur’an text", "العربية · نص القرآن")}</Text>
        <Text accessibilityLiveRegion="polite" style={[styles.searchCountValue, ar && styles.rtl]}>{tr(
          `${num(exactSearch.occurrences)} ${exactSearch.occurrences === 1 ? "match" : "matches"} across ${num(exactSearch.verseCount)} ${exactSearch.verseCount === 1 ? "verse" : "verses"}`,
          `${num(exactSearch.occurrences)} من التطابقات في ${num(exactSearch.verseCount)} من الآيات`
        )}</Text>
        <Text style={[styles.searchCountSource, ar && styles.rtl]}>{exactSearch.isPhrase
          ? tr("Exact phrase only", "العبارة المطابقة فقط")
          : tr("Whole word only", "الكلمة الكاملة فقط")}</Text>
      </View>
      {exactPreview ? <>{renderSearchResult({ item: exactPreview })}</> : null}
      {exactInsight ? <View style={styles.searchResult}>
        <Text style={[styles.searchSectionTitle, ar && styles.rtl]}>{tr("Meaning & Arabic root", "المعنى والجذر العربي")}</Text>
        <Text style={[styles.searchInsightText, ar && styles.rtl]}>{ar ? exactInsight.meaningAr : exactInsight.meaningEn}</Text>
        <Text style={[styles.searchInsightText, ar && styles.rtl]}>{tr("Arabic root", "الجذر العربي")} · {exactInsight.root}</Text>
        <Pressable accessibilityRole="link" onPress={() => { void Linking.openURL(exactInsight.source).catch(() => Alert.alert(tr("Couldn’t open source", "تعذّر فتح المصدر"))); }}>
          <Text style={[styles.searchResultLink, ar && styles.rtl]}>{tr("Source: Quranic Arabic Corpus ↗", "المصدر: المدونة القرآنية العربية")}</Text>
        </Pressable>
        <Text style={[styles.searchSectionTitle, { marginTop: 12 }, ar && styles.rtl]}>{tr("Related themes", "موضوعات ذات صلة")}</Text>
        <Text style={[styles.searchInsightText, ar && styles.rtl]}>{tr("Separate from the exact count", "لا تدخل ضمن عدد التطابقات")}</Text>
        {exactInsight.related.map(verse => <Pressable key={verse.surah + ":" + verse.ayah} accessibilityRole="button" onPress={() => openReader(verse.surah, verse.ayah, "search")}>
          <Text style={[styles.searchResultLink, ar && styles.rtl]}>{ar ? verse.ar : verse.en} · {num(verse.surah)}:{num(verse.ayah)} ›</Text>
        </Pressable>)}
      </View> : contextVerses.length && exactPreview ? <View style={styles.searchResult}>
        <Text style={[styles.searchSectionTitle, ar && styles.rtl]}>{tr("Read in context", "اقرأ في السياق")}</Text>
        <Text style={[styles.searchInsightText, ar && styles.rtl]}>{tr("Explore the verses around the first match. These links are not added to the count.", "اطّلع على الآيات المجاورة لأول تطابق. لا تُضاف هذه الروابط إلى العدد.")}</Text>
        {contextVerses.map(ayah => <Pressable key={ayah} accessibilityRole="button" onPress={() => openReader(exactPreview.surah.number, ayah, "search")}>
          <Text style={[styles.searchResultLink, ar && styles.rtl]}>{ayah < (exactPreview.ayah?.ayah ?? 1)
            ? tr("Previous verse", "الآية السابقة") : tr("Next verse", "الآية التالية")} · {num(exactPreview.surah.number)}:{num(ayah)} ›</Text>
        </Pressable>)}
      </View> : null}
      {exactSearch.verseCount > 1 ? <Text style={[styles.searchSectionTitle, ar && styles.rtl]}>{tr("More exact matches", "نتائج مطابقة أخرى")}</Text> : null}
      {exactSearch.verseCount === 0 && searchResults.length > 0 ? <Text style={[styles.searchSectionTitle, ar && styles.rtl]}>{tr("Broader search results · not counted", "نتائج بحث أوسع · غير محسوبة")}</Text> : null}
    </View>
  ) : null;

  const search = (
    <View style={styles.flex}>{topBar(tr("Search Qur’an", "البحث في القرآن"), tr("English or Arabic • Surah • Ayah • Page", "عربي أو إنجليزي • سورة • آية • صفحة"))}<View style={styles.searchInputWrap}><TextInput value={query} onChangeText={setQuery} onSubmitEditing={handleSearchNavigate} autoFocus placeholder={tr("Try mercy, الرحمة, 2:173 or Page 603", "جرّب: الرحمة، mercy، ٢:١٧٣ أو صفحة ٦٠٣")} placeholderTextColor="#8a938f" style={[styles.searchInput, ar && styles.rtl]} /><View style={styles.searchQuickRow}><Pressable onPress={() => setScreen("juz")} style={styles.searchQuick}><Text style={styles.searchQuickIcon}>❂</Text><Text style={styles.searchQuickText}>{tr("By Juz’", "حسب الجزء")}</Text></Pressable><Pressable onPress={() => setScreen("pages")} style={styles.searchQuick}><Text style={styles.searchQuickIcon}>📖</Text><Text style={styles.searchQuickText}>{tr("By Pages", "حسب الصفحة")}</Text></Pressable><Pressable onPress={() => setScreen("bookmarks")} style={styles.searchQuick}><Text style={styles.searchQuickIcon}>🔖</Text><Text style={styles.searchQuickText}>{tr("Bookmarks", "العلامات")}</Text></Pressable></View></View><FlatList<QuranSearchResult> data={searchResults} keyExtractor={(item, index) => item.kind === "surah" ? `s-${item.surah.number}-${index}` : `a-${item.ayah?.surah}-${item.ayah?.ayah}`} contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled" ListHeaderComponent={searchHeader} ListEmptyComponent={exactPreview ? null : <Text style={styles.empty}>{query.trim() ? tr("No text matches. For direct navigation type ‘Juz 30’ or ‘Page 603’.", "لا توجد نتائج نصية. للانتقال المباشر اكتب «جزء ٣٠» أو «صفحة ٦٠٣».") : tr("Type to search", "اكتب للبحث")}</Text>} renderItem={renderSearchResult} /></View>
  );

  const bookmarkAyahs = bookmarks.map((key) => {
    const parts = key.split(":").map(Number);
    const surah = parts[0];
    const ayah = parts[1];
    return surah && ayah ? getAyah(surah, ayah) : undefined;
  }).filter(Boolean) as QuranAyah[];

  const bookmarkScreen = (
    <View style={styles.flex}>{topBar(tr("Bookmarks", "العلامات"), tr(`${bookmarkAyahs.length} saved ayahs`, `${num(bookmarkAyahs.length)} آية محفوظة`))}<FlatList data={bookmarkAyahs} keyExtractor={refKey} contentContainerStyle={styles.listContent} ListEmptyComponent={<Text style={styles.empty}>{tr("Tap an ayah in the Mushaf and save it here.", "اضغط على آية في المصحف ثم احفظها هنا.")}</Text>} renderItem={({ item }) => <Pressable onPress={() => openReader(item.surah, item.ayah, "bookmarks")} style={styles.bookmarkCard}><Text style={styles.bookmarkRef}>🔖 {ar ? getSurah(item.surah)?.nameArabic : getSurah(item.surah)?.nameTransliterated} {num(item.surah)}:{num(item.ayah)}</Text><Text style={styles.bookmarkArabic}>{item.text}</Text></Pressable>} /></View>
  );

  const surahStepper = (value: number, onChange: (next: number) => void) => {
    const surah = getSurah(value);
    return <View style={styles.surahStepper}><Pressable onPress={() => onChange(clamp(value - 1, 1, 114))} style={styles.stepperButton}><Text style={styles.stepperButtonText}>−</Text></Pressable><View style={styles.surahStepperCopy}><Text style={styles.surahStepperNumber}>{tr(`Surah ${value}`, `سورة ${num(value)}`)}</Text><Text style={styles.surahStepperName}>{ar ? surah?.nameArabic : surah?.nameTransliterated}</Text></View><Pressable onPress={() => onChange(clamp(value + 1, 1, 114))} style={styles.stepperButton}><Text style={styles.stepperButtonText}>+</Text></Pressable></View>;
  };

  const radioAudioActive = audioStatus.state !== "idle" && audioStatus.state !== "error";
  const radioLoading = audioStatus.state === "loading";
  const radioPlaying = audioStatus.state === "playing";
  const radioSelected = playingRadioSurah === radioSurah;
  const selectedSurahLoading = radioSelected && radioLoading;
  const selectedSurahPlaying = radioSelected && radioPlaying;
  const radioLoadingLabel = tr("Loading…", "جارٍ التحميل…");
  const radioPlayLabel = tr("Play", "تشغيل");
  const radioPauseLabel = tr("Pause", "إيقاف مؤقت");
  const radioSurahButtonLabel = selectedSurahLoading ? radioLoadingLabel : selectedSurahPlaying ? radioPauseLabel : radioPlayLabel;
  const radioStatusLabel = radioLoading ? tr("LOADING AUDIO", "جارٍ تحميل الصوت") :
    radioPlaying ? tr("NOW PLAYING", "يعمل الآن") :
    audioStatus.state === "paused" ? tr("PAUSED", "متوقف مؤقتاً") :
    audioStatus.state === "completed" ? tr("FINISHED", "انتهى التشغيل") : tr("HASSOUN QUR’AN AUDIO", "صوت القرآن • حسّون");
  const toggleRadioSurah = () => {
    if (selectedSurahLoading) return;
    if (selectedSurahPlaying) QuranAudio.pause();
    else if (radioSelected && audioStatus.state === "paused") QuranAudio.resume();
    else playQueue(getSurahAyahs(radioSurah), false, true);
  };
  const loopRadioSurah = () => {
    if (selectedSurahLoading) return;
    if (radioSelected && (radioPlaying || audioStatus.state === "paused")) QuranAudio.setRepeat(!repeatQueue);
    else playQueue(getSurahAyahs(radioSurah), true, true);
  };
  const radioProgress = audioStatus.durationMs > 0 ? Math.min(1, Math.max(0, audioStatus.positionMs / audioStatus.durationMs)) : 0;
  const radioRemaining = Math.max(0, audioStatus.durationMs - audioStatus.positionMs);

  const radioScreen = (
    <ScrollView style={styles.flex} contentContainerStyle={styles.radioContent} showsVerticalScrollIndicator={false}>
      {topBar(tr("Qur’an Radio", "إذاعة القرآن"), tr("A richer continuous listening studio", "استماع قرآني متواصل وتحكم كامل"))}

      <View style={styles.radioStudioHero}>
        <View style={styles.radioStudioTop}>
          <View style={styles.radioStudioBadge}><Text style={styles.radioStudioBadgeIcon}>{radioAudioActive ? "🎧" : "📻"}</Text></View>
          <View style={styles.topCopy}>
            <Text style={[styles.radioStudioEyebrow, ar && styles.rtl]}>{radioStatusLabel}</Text>
            <Text numberOfLines={1} style={[styles.radioStudioTitle, ar && styles.rtl]}>{radioAudioActive ? (audioStatus.title || tr("Qur’an playback", "تشغيل القرآن")) : tr("Your Qur’an listening studio", "استوديو الاستماع للقرآن")}</Text>
            <Text numberOfLines={1} style={[styles.radioStudioMeta, ar && styles.rtl]}>{radioAudioActive ? (audioStatus.subtitle || (ar ? activeReciter.ar : activeReciter.en)) : tr("Choose a reciter, Surah, playlist, or continuous range.", "اختر القارئ أو السورة أو قائمة تشغيل أو نطاقاً متواصلاً.")}</Text>
          </View>
          {radioAudioActive ? <Pressable onPress={stopAudio} style={styles.radioHeroStop}><Text style={styles.radioHeroStopText}>■</Text></Pressable> : null}
        </View>

        {radioAudioActive ? (
          <>
            <View style={styles.radioProgressTrack}><View style={[styles.radioProgressFill, { width: `${Math.max(2, radioProgress * 100)}%` }]} /></View>
            <View style={styles.radioTimeRow}><Text style={styles.radioTimeText}>{formatTime(audioStatus.positionMs)}</Text><Text style={styles.radioTimeText}>−{formatTime(radioRemaining)}</Text></View>
            <View style={styles.radioTransportRow}>
              <Pressable onPress={previousAudio} style={styles.radioTransportSide}><Text style={styles.radioTransportArrow}>‹</Text></Pressable>
              <Pressable onPress={() => QuranAudio?.seekBy(-10000)} style={styles.radioTransportMini}><Text style={styles.radioTransportMiniText}>−10</Text></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={radioLoading ? radioLoadingLabel : radioPlaying ? radioPauseLabel : radioPlayLabel} accessibilityState={{ busy: radioLoading, disabled: radioLoading }} disabled={radioLoading} onPress={togglePlayerPlayback} style={styles.radioTransportMain}>
                {radioLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.radioTransportMainText}>{radioPlaying ? "Ⅱ" : "▶"}</Text>}
              </Pressable>
              <Pressable onPress={() => QuranAudio?.seekBy(10000)} style={styles.radioTransportMini}><Text style={styles.radioTransportMiniText}>+10</Text></Pressable>
              <Pressable onPress={nextAudio} style={styles.radioTransportSide}><Text style={styles.radioTransportArrow}>›</Text></Pressable>
            </View>
            <View style={styles.radioQuickRow}>
              <Pressable onPress={() => { const next = !repeatQueue; setRepeatQueue(next); QuranAudio?.setRepeat(next); }} style={[styles.radioQuickPill, repeatQueue && styles.radioQuickPillActive]}><Text style={[styles.radioQuickText, repeatQueue && styles.radioQuickTextActive]}>∞ {tr("Loop", "تكرار")}</Text></Pressable>
              <Pressable onPress={() => updateSpeed(audioPrefs.speed >= 2 ? 0.5 : audioPrefs.speed + 0.1)} style={styles.radioQuickPill}><Text style={styles.radioQuickText}>{audioPrefs.speed.toFixed(1)}× {tr("Speed", "السرعة")}</Text></Pressable>
              <View style={styles.radioQueuePill}><Text style={styles.radioQueueText}>{audioStatus.queueSize ?? audioQueue.length} {tr("items", "مقطع")}</Text></View>
            </View>
          </>
        ) : null}
      </View>

      <View style={styles.radioSectionHead}><View><Text style={styles.radioSectionKicker}>{tr("VOICE", "الصوت")}</Text><Text style={styles.radioSectionTitle}>{tr("Choose your reciter", "اختر القارئ")}</Text></View><Text style={styles.radioGalleryHint}>{tr("Swipe for more ›", "اسحب للمزيد ‹")}</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.radioReciterGallery}>
        {RECITERS.map((item) => {
          const selected = audioPrefs.reciter === item.id;
          const name = ar ? item.ar : item.en;
          const portrait = reciterPortraits[item.id];
          return (
            <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected }}
              testID={'radio-reciter-' + item.id} onPress={() => updateReciter(item.id)}
              style={[styles.radioReciterCard, selected && styles.radioReciterCardSelected]}>
              <View style={styles.radioReciterPhotoFrame}>
                {portrait ?
                  <Image accessible={false} source={portrait.source} style={styles.radioReciterPhoto} resizeMode="cover" /> :
                  <View style={styles.radioReciterFallback}><Text style={styles.radioReciterFallbackText}>♫</Text></View>}
                {selected && <View style={styles.radioReciterCheck}><Text style={styles.radioReciterCheckText}>✓</Text></View>}
              </View>
              <Text style={[styles.radioReciterName, selected && styles.radioReciterNameSelected]}>{name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: radioCreditsOpen }}
        onPress={() => setRadioCreditsOpen((open) => !open)} style={styles.radioCreditsButton}>
        <Text style={styles.radioCreditsText}>{tr("Photo credits", "مصادر الصور")} {radioCreditsOpen ? "⌃" : "⌄"}</Text>
      </Pressable>
      {radioCreditsOpen && <View style={styles.radioCreditsPanel}>
        {RECITERS.map((item) => {
          const portrait = reciterPortraits[item.id];
          if (!portrait) return null;
          const license = portrait.license;
          const name = ar ? item.ar : item.en;
          return <View key={item.id}>
            <Text style={styles.radioCreditsText}>{name} · {portrait.credit}{portrait.modified ? tr(" · Cropped/resized", " · مقصوصة أو معدّلة الحجم") : ""}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              <Pressable accessibilityRole="link" accessibilityLabel={`${name}: ${tr("Photo source", "مصدر الصورة")}`}
                onPress={() => { void Linking.openURL(portrait.url).catch(() => undefined); }} style={styles.radioCreditsButton}>
                <Text style={styles.radioCreditsText}>{tr("Source ↗", "المصدر ↗")}</Text>
              </Pressable>
              {license ? <Pressable accessibilityRole="link" accessibilityLabel={`${name}: ${tr("Photo license", "ترخيص الصورة")}`}
                onPress={() => { void Linking.openURL(license).catch(() => undefined); }} style={styles.radioCreditsButton}>
                <Text style={styles.radioCreditsText}>{tr("License ↗", "الترخيص ↗")}</Text>
              </Pressable> : null}
            </View>
          </View>;
        })}
      </View>}

      <View style={styles.radioStudioCard}>
        <View style={styles.radioCardHeader}><View style={styles.radioCardIconWrap}><Text style={styles.radioCardIconText}>▶</Text></View><View style={styles.topCopy}><Text style={styles.radioStudioCardTitle}>{tr("Play a Surah", "تشغيل سورة")}</Text><Text style={styles.radioStudioCardMeta}>{tr("Listen once, keep it looping, or save it to your queue.", "استمع مرة أو كرر السورة أو أضفها إلى قائمتك.")}</Text></View></View>
        {surahStepper(radioSurah, setRadioSurah)}
        {radioSelected && audioStatus.state === "error" ? <Text accessibilityRole="alert" style={styles.radioStudioCardMeta}>{tr("Couldn’t play this Surah. Check your connection and try again.", "تعذر تشغيل السورة. تحقق من اتصالك وحاول مرة أخرى.")}</Text> : null}
        <View style={styles.radioPillActions}>
          <Pressable accessibilityRole="button" accessibilityLabel={radioSurahButtonLabel} accessibilityState={{ busy: selectedSurahLoading, disabled: selectedSurahLoading }} disabled={selectedSurahLoading} onPress={toggleRadioSurah} style={styles.radioPrimaryPill}>
            {selectedSurahLoading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.radioPrimaryPillIcon}>{selectedSurahPlaying ? "Ⅱ" : "▶"}</Text>}
            <Text style={styles.radioPrimaryPillText}>{radioSurahButtonLabel}</Text>
          </Pressable>
          <Pressable disabled={selectedSurahLoading} accessibilityRole="button" accessibilityState={{ selected: radioSelected && repeatQueue, disabled: selectedSurahLoading }} onPress={loopRadioSurah} style={styles.radioGlassPill}><Text style={styles.radioGlassPillText}>∞ {tr("Loop", "تكرار")}</Text></Pressable>
          <Pressable onPress={() => { if (!radioPlaylist.includes(radioSurah)) persistPlaylist([...radioPlaylist, radioSurah]); }} style={styles.radioGlassPill}><Text style={styles.radioGlassPillText}>＋ {tr("Queue", "القائمة")}</Text></Pressable>
        </View>
      </View>

      <View style={styles.radioStudioCard}>
        <View style={styles.radioCardHeader}><View style={styles.radioCardIconWrap}><Text style={styles.radioCardIconText}>♫</Text></View><View style={styles.topCopy}><Text style={styles.radioStudioCardTitle}>{tr("My listening queue", "قائمة الاستماع")}</Text><Text style={styles.radioStudioCardMeta}>{radioPlaylist.length ? tr(`${radioPlaylist.length} Surahs ready to play`, `${num(radioPlaylist.length)} سور جاهزة للتشغيل`) : tr("Build a playlist from the Surah player above.", "أضف سوراً من المشغل أعلاه لإنشاء قائمتك.")}</Text></View>{radioPlaylist.length ? <Pressable onPress={() => persistPlaylist([])} style={styles.clearPill}><Text style={styles.clearPillText}>{tr("Clear", "مسح")}</Text></Pressable> : null}</View>
        {radioPlaylist.length ? <View style={styles.playlistWrap}>{radioPlaylist.map((surahNumber, index) => { const surah = getSurah(surahNumber); return <View key={`${surahNumber}-${index}`} style={styles.playlistItem}><View style={styles.playlistNumber}><Text style={styles.playlistNumberText}>{index + 1}</Text></View><View style={styles.topCopy}><Text style={styles.playlistTitle}>{ar ? surah?.nameArabic : surah?.nameTransliterated}</Text><Text style={styles.playlistMeta}>{tr(`Surah ${surahNumber}`, `سورة ${num(surahNumber)}`)}</Text></View><Pressable onPress={() => persistPlaylist(radioPlaylist.filter((_item, itemIndex) => itemIndex !== index))} style={styles.removePlaylist}><Text style={styles.removePlaylistText}>×</Text></Pressable></View>; })}</View> : <View style={styles.radioEmptyQueue}><Text style={styles.radioEmptyQueueIcon}>🎵</Text><Text style={styles.radioEmptyQueueText}>{tr("Your queue is empty", "قائمة التشغيل فارغة")}</Text></View>}
        <View style={styles.radioPillActions}>
          <Pressable disabled={!radioPlaylist.length} onPress={() => playPlaylist(false)} style={[styles.radioPrimaryPill, !radioPlaylist.length && styles.disabled]}><Text style={styles.radioPrimaryPillIcon}>▶</Text><Text style={styles.radioPrimaryPillText}>{tr("Play queue", "تشغيل القائمة")}</Text></Pressable>
          <Pressable disabled={!radioPlaylist.length} onPress={() => playPlaylist(true)} style={[styles.radioGlassPill, !radioPlaylist.length && styles.disabled]}><Text style={styles.radioGlassPillText}>∞ {tr("Loop", "تكرار")}</Text></Pressable>
        </View>
      </View>

      <View style={[styles.radioStudioCard, styles.radioContinuousCard]}>
        <View style={styles.radioCardHeader}><View style={[styles.radioCardIconWrap, styles.radioMoonWrap]}><Text style={styles.radioCardIconText}>☾</Text></View><View style={styles.topCopy}><Text style={styles.radioStudioCardTitle}>{tr("Continuous Qur’an", "القرآن المتواصل")}</Text><Text style={styles.radioStudioCardMeta}>{tr("Start anywhere and let Hassoun continue through the Qur’an, even with the screen locked.", "ابدأ من أي سورة ودع حسّون يواصل التلاوة حتى مع قفل الشاشة.")}</Text></View></View>
        <Text style={styles.radioFieldLabel}>{tr("START FROM", "ابدأ من")}</Text>
        {surahStepper(radioStartSurah, (next) => { setRadioStartSurah(next); if (radioEndSurah < next) setRadioEndSurah(next); })}
        <View style={styles.ongoingRow}><View style={styles.topCopy}><Text style={styles.ongoingTitle}>{tr("Continue to the end", "الاستمرار إلى النهاية")}</Text><Text style={styles.ongoingText}>{tr("Turn this off if you want a specific ending Surah.", "أوقفه إذا أردت تحديد سورة للنهاية.")}</Text></View><Switch value={radioOngoing} onValueChange={setRadioOngoing} /></View>
        {!radioOngoing ? <><Text style={styles.radioFieldLabel}>{tr("STOP AFTER", "توقف بعد")}</Text>{surahStepper(radioEndSurah, (next) => setRadioEndSurah(Math.max(radioStartSurah, next)))}</> : null}
        <View style={styles.radioPillActions}>
          <Pressable onPress={() => playFullQuranRange(false)} style={styles.radioPrimaryPill}><Text style={styles.radioPrimaryPillIcon}>▶</Text><Text style={styles.radioPrimaryPillText}>{tr("Start listening", "ابدأ الاستماع")}</Text></Pressable>
          <Pressable onPress={() => playFullQuranRange(true)} style={styles.radioGlassPill}><Text style={styles.radioGlassPillText}>∞ {tr("Loop range", "تكرار النطاق")}</Text></Pressable>
        </View>
      </View>
    </ScrollView>
  );

  const renderMushafPage = (page: number) => {
    const segments = pageSegmentsFor(page, pages).filter(segment => focusedSurah === null || segment.surah === focusedSurah);
    const pageStart = pages[page - 1];
    const pageJuz = pageStart ? juzForAyah(pageStart.surah, pageStart.ayah) ?? currentJuz : currentJuz;
    const firstSurah = segments[0] ? getSurah(segments[0].surah) : undefined;
    return (
      <View style={[styles.mushafPage, { backgroundColor: quranPageBackground(appearance.pageTheme) }]}>
        <View style={styles.pageTopLine}><Text style={styles.pageMeta}>{firstSurah?.nameArabic ?? ""}</Text><Text style={styles.pageMeta}>{tr(`Juz ${pageJuz}`, `الجزء ${num(pageJuz)}`)}</Text></View>
        {segments.map((segment) => {
          const segmentSurah = getSurah(segment.surah);
          const beginsSurah = segment.ayahs[0]?.ayah === 1;
          const showStandaloneBasmala = beginsSurah && segment.surah !== 1 && segment.surah !== 9 && (appearance.tajweed || appearance.font === "qpc-hafs");
          const textColor = appearance.pageTheme === "dark" && appearance.textColor === "#111111" ? "#f2efe7" : appearance.textColor;
          return (
            <View key={`${page}-${segment.surah}`}>
              {beginsSurah ? (
                <View style={styles.surahFrame}>
                  <View style={styles.surahFrameInner}>
                    <View style={styles.surahFrameSide}>
                      <View style={styles.surahFrameDiamond} />
                      <View style={styles.surahFrameLine} />
                      <View style={styles.surahFrameDiamondSmall} />
                    </View>
                    <Text
                      style={styles.surahFrameText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.72}
                    >{`سورة ${segmentSurah?.nameArabic ?? ""}`}</Text>
                    <View style={styles.surahFrameSide}>
                      <View style={styles.surahFrameDiamondSmall} />
                      <View style={styles.surahFrameLine} />
                      <View style={styles.surahFrameDiamond} />
                    </View>
                  </View>
                </View>
              ) : null}
              {showStandaloneBasmala ? <Text style={[styles.basmala, { color: textColor, fontSize: Math.max(21, appearance.fontSize - 3), lineHeight: Math.round(Math.max(21, appearance.fontSize - 3) * appearance.lineHeightMultiplier) }]}>بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</Text> : null}
              <QuranPageText key={`${page}-${segment.surah}-${appearance.font}-${appearance.tajweed ? "tajweed" : "plain"}`} page={page} ayahs={segment.ayahs} appearance={appearance} locale={locale} selectedKey={selectedAyah ? refKey(selectedAyah) : null} highlightedKey={audioPrefs.highlightAudio && activeAyah ? refKey(activeAyah) : null} bookmarkedKeys={bookmarks} onPressAyah={(ayah) => { setSelectedAyah((current) => current?.surah === ayah.surah && current?.ayah === ayah.ayah ? null : ayah); persistLast({ surah: ayah.surah, ayah: ayah.ayah }); }} />
            </View>
          );
        })}
        <View style={styles.pageBottom}><Text style={styles.pageNumber}>{num(page)}</Text></View>
      </View>
    );
  };

  const spreadLeftPage = currentPage === 1 ? null : currentPage % 2 === 0 ? currentPage : currentPage - 1;
  const spreadRightPage = currentPage === 1 ? 1 : Math.min(604, (spreadLeftPage ?? 1) + 1);
  const previousBookPage = spreadMode ? Math.max(1, (spreadLeftPage ?? 2) - 2) : currentPage - 1;
  const nextBookPage = spreadMode ? Math.min(604, (spreadLeftPage ?? 0) + 2) : currentPage + 1;

  const reader = readerSurah ? (
    <View style={styles.flex}>
      {topBar(ar ? readerSurah.nameArabic : readerSurah.nameTransliterated, tr(`Page ${currentPage} • Juz ${currentJuz}`, `الصفحة ${num(currentPage)} • الجزء ${num(currentJuz)}`))}
      {(audioPrefs.readerMode === "mushaf" || layoutOverride !== null) ? (
        <View
          style={styles.readerBody}
          onTouchStart={(event) => { handleReaderSurfaceTouchStart(event); if (appearance.browseMode === "vertical") handleVerticalTouchStart(event); }}
          onTouchEnd={(event) => { handleReaderSurfaceTouchEnd(event); if (appearance.browseMode === "vertical") handleVerticalTouchEnd(event); }}
          {...readerPanResponder.panHandlers}
        >
          <ScrollView
            key={`mushaf-${currentPage}-${focusedSurah ?? "all"}-${appearance.browseMode}`}
            style={styles.flex}
            contentContainerStyle={[styles.bookCanvas, spreadMode && styles.bookCanvasSpread]}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
            scrollEventThrottle={16}
            onLayout={({ nativeEvent }) => {
              readerViewportHeight.current = nativeEvent.layout.height;
              readerAtBottom.current = readerContentHeight.current <= nativeEvent.layout.height + 12;
            }}
            onContentSizeChange={(_width, height) => {
              readerContentHeight.current = height;
              readerAtBottom.current = height <= readerViewportHeight.current + 12;
            }}
            onScroll={({ nativeEvent }) => {
              readerViewportHeight.current = nativeEvent.layoutMeasurement.height;
              readerContentHeight.current = nativeEvent.contentSize.height;
              const y = nativeEvent.contentOffset.y;
              if (y > readerLastScrollY.current + 1) readerScrollDirection.current = "down";
              else if (y < readerLastScrollY.current - 1) readerScrollDirection.current = "up";
              readerLastScrollY.current = y;
              readerAtTop.current = y <= 8;
              readerAtBottom.current = y + nativeEvent.layoutMeasurement.height >= nativeEvent.contentSize.height - 8;
            }}
            onScrollEndDrag={() => {
              // Page turns from vertical scrolling are allowed only in Vertical browse mode.
              // Horizontal mode must be exclusive: vertical movement may never change pages.
              if (appearance.browseMode !== "vertical") {
                readerScrollDirection.current = null;
                return;
              }
              const contentFits = readerContentHeight.current <= readerViewportHeight.current + 12;
              if (readerScrollDirection.current === "down" && (readerAtBottom.current || contentFits)) {
                turnReaderPage(1);
              } else if (readerScrollDirection.current === "up" && (readerAtTop.current || contentFits)) {
                turnReaderPage(-1);
              }
              readerScrollDirection.current = null;
            }}
          >
            {spreadMode ? <View style={styles.bookSpread}>{spreadLeftPage && pageInFocus(spreadLeftPage) ? <View style={styles.bookPageSlot}>{renderMushafPage(spreadLeftPage)}</View> : <View style={[styles.bookPageSlot, styles.blankBookPage]} /> }<View style={styles.bookGutter} /><View style={styles.bookPageSlot}>{pageInFocus(spreadRightPage) ? renderMushafPage(spreadRightPage) : <View style={styles.blankBookPage} />}</View></View> : renderMushafPage(currentPage)}
            {focusedSurah !== null && focusedSurah < 114 && visibleReaderPages.includes(lastFocusedPage) ? (
              <Pressable accessibilityRole="button" onPress={() => openReader(focusedSurah + 1, 1)} style={styles.primary}>
                <Text style={[styles.primaryText, ar && styles.rtl]}>{tr("Next surah: " + (getSurah(focusedSurah + 1)?.nameTransliterated ?? "") + " →", "← السورة التالية: " + (getSurah(focusedSurah + 1)?.nameArabic ?? ""))}</Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      ) : (
        <ScrollView style={styles.flex} contentContainerStyle={styles.studyWrap} showsVerticalScrollIndicator={false}><View style={styles.studySurahHeader}><Text style={styles.studySurahArabic}>{readerSurah.nameArabic}</Text>{!ar ? <Text style={styles.studySurahEnglish}>{readerSurah.nameTransliterated} • {readerSurah.nameEnglish}</Text> : null}</View>{readerAyahs.map((ayah) => { const playing = activeAyah?.surah === ayah.surah && activeAyah?.ayah === ayah.ayah && audioPrefs.highlightAudio; return <Pressable key={refKey(ayah)} onPress={() => { setSelectedAyah(ayah); persistLast({ surah: ayah.surah, ayah: ayah.ayah }); }} style={[styles.studyAyah, playing && styles.studyPlaying]}><View style={styles.studyTop}><View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Text style={styles.ayahPill}>{num(ayah.ayah)}</Text>{bookmarks.includes(refKey(ayah)) ? <Text style={{ fontSize: 16 }}>🔖</Text> : null}</View><Pressable onPress={() => playAyah(ayah)} style={styles.smallPlay}><Text>▶️</Text></Pressable></View><Text style={[styles.studyArabic, { fontSize: appearance.fontSize, lineHeight: Math.round(appearance.fontSize * appearance.lineHeightMultiplier) }]}>{ayah.text}</Text></Pressable>; })}</ScrollView>
      )}
      {selectedAyah ? (
        <View style={styles.ayahActions}>
          <View style={styles.actionHeader}>
            <View style={styles.actionDot} />
            <Text style={styles.actionRef} numberOfLines={1}>{ar ? getSurah(selectedAyah.surah)?.nameArabic : getSurah(selectedAyah.surah)?.nameTransliterated} • {tr("Ayah", "الآية")} {num(selectedAyah.ayah)}</Text>
            <Pressable onPress={() => setSelectedAyah(null)} style={styles.actionClose}><Text style={styles.actionCloseText}>×</Text></Pressable>
          </View>
          <View style={styles.actionTransport}>
            <Pressable onPress={() => toggleSelectedPlayback(selectedAyah)} style={[styles.actionCircle, styles.actionCircleMain]}>
              <Text style={styles.actionCircleMainIcon}>{selectedIsPlaying ? "Ⅱ" : "▶"}</Text>
              <Text style={styles.actionCircleMainLabel}>{selectedIsPlaying ? tr("Pause", "إيقاف مؤقت") : selectedIsPaused ? tr("Resume", "متابعة") : tr("Play", "تشغيل")}</Text>
            </Pressable>
            <Pressable disabled={!selectedIsActive} onPress={stopSelectedPlayback} style={[styles.actionCircle, !selectedIsActive && styles.actionDisabled]}>
              <Text style={styles.actionCircleIcon}>■</Text><Text style={styles.actionCircleLabel}>{tr("Stop", "إيقاف")}</Text>
            </Pressable>
            <Pressable onPress={() => replaySelected(selectedAyah)} style={styles.actionCircle}>
              <Text style={styles.actionCircleIcon}>↻</Text><Text style={styles.actionCircleLabel}>{tr("Replay", "إعادة")}</Text>
            </Pressable>
            <Pressable onPress={() => toggleSelectedLoop(selectedAyah)} style={[styles.actionCircle, selectedIsLooping && styles.actionCircleActive]}>
              <Text style={styles.actionCircleIcon}>∞</Text><Text style={styles.actionCircleLabel}>{selectedIsLooping ? tr("Loop on", "تكرار مفعل") : tr("Loop", "تكرار")}</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.actionTools}>
            <Pressable onPress={() => translateSelectedText(selectedAyah)} style={styles.actionTool}><Text style={styles.actionToolIcon}>文</Text><Text style={styles.actionToolLabel}>{tr("Translate", "ترجمة")}</Text></Pressable>
            <Pressable onPress={() => copySelectedText(selectedAyah)} style={[styles.actionTool, copiedSelection && styles.actionToolActive]}><Text style={styles.actionToolIcon}>⧉</Text><Text style={[styles.actionToolLabel, copiedSelection && styles.actionToolLabelActive]}>{copiedSelection ? tr("Copied", "تم النسخ") : tr("Copy", "نسخ")}</Text></Pressable>
            <Pressable onPress={() => toggleBookmark(selectedAyah)} style={[styles.actionTool, selectedIsBookmarked && styles.actionToolActive]}><Text style={styles.actionToolIcon}>{selectedIsBookmarked ? "🔖" : "♡"}</Text><Text style={[styles.actionToolLabel, selectedIsBookmarked && styles.actionToolLabelActive]}>{selectedIsBookmarked ? tr("Saved", "محفوظ") : tr("Bookmark", "علامة")}</Text></Pressable>
            <Pressable onPress={() => startMemorizing(selectedAyah)} style={styles.actionTool}><Text style={styles.actionToolIcon}>◌</Text><Text style={styles.actionToolLabel}>{tr("Memorize", "حفظ")}</Text></Pressable>
          </ScrollView>
        </View>
      ) : null}
    </View>
  ) : null;

  const memorize = memorizeRange ? (
    <ScrollView style={styles.flex} contentContainerStyle={styles.memoryWrap} showsVerticalScrollIndicator={false}>{topBar(tr("Memorize", "الحفظ"), `${ar ? getSurah(memorizeRange.surah)?.nameArabic : getSurah(memorizeRange.surah)?.nameTransliterated} • ${num(memorizeRange.start)}–${num(memorizeRange.end)}`)}<View style={styles.memoryControls}><Pressable onPress={() => playQueue(getSurahAyahs(memorizeRange.surah).slice(memorizeRange.start - 1, memorizeRange.end), true)} style={styles.memoryButton}><Text style={styles.memoryButtonText}>🔁 {tr("Repeat selection", "تكرار المقطع")}</Text></Pressable><Pressable onPress={() => setMemorizeHidden((value) => !value)} style={styles.memoryButton}><Text style={styles.memoryButtonText}>{memorizeHidden ? `👁️ ${tr("Reveal", "إظهار")}` : `🙈 ${tr("Hide Arabic", "إخفاء النص")}`}</Text></Pressable></View>{getSurahAyahs(memorizeRange.surah).slice(memorizeRange.start - 1, memorizeRange.end).map((ayah) => <View key={refKey(ayah)} style={styles.memoryCard}><Text style={styles.bookmarkRef}>{num(ayah.ayah)}</Text><Text style={[styles.memoryArabic, memorizeHidden && styles.hidden]}>{memorizeHidden ? "••••••••••••••••" : ayah.text}</Text></View>)}</ScrollView>
  ) : <View style={styles.centered}><Text style={styles.big}>📿</Text><Text style={styles.centerTitle}>{tr("Choose an ayah first", "اختر آية أولاً")}</Text><Pressable onPress={() => setScreen("surahs")} style={styles.primary}><Text style={styles.primaryText}>{tr("Choose Surah", "اختر سورة")}</Text></Pressable></View>;

  const reciterResults = reciterPickerOpen ? filterReciters(reciterQuery) : [];
  const inlineReciterPicker = (
    <View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: reciterPickerOpen }}
        accessibilityLabel={tr("Choose a reciter", "اختر قارئاً")}
        onPress={() => { setReciterQuery(""); setReciterPickerOpen(open => !open); }} style={styles.menuSettingRow}>
        <View style={styles.topCopy}>
          <Text style={[styles.menuSettingMeta, ar && styles.rtl]}>{tr("Reciter", "القارئ")}</Text>
          <Text style={[styles.menuSettingTitle, ar && styles.rtl]}>{ar ? activeReciter.ar : activeReciter.en}</Text>
        </View>
        <Text accessible={false} style={styles.menuChevron}>{reciterPickerOpen ? "▴" : "▾"}</Text>
      </Pressable>
      {reciterPickerOpen ? (
        <View style={styles.inlineReciterList}>
          <TextInput accessibilityLabel={tr("Search reciters", "البحث عن قارئ")}
            placeholder={tr("Search reciters", "البحث عن قارئ")} placeholderTextColor="#53635b"
            autoCorrect={false} autoCapitalize="none" value={reciterQuery} onChangeText={setReciterQuery}
            style={[styles.inlineReciterSearch, ar && styles.rtl]} />
          {reciterResults.map(item => {
            const selected = item.id === audioPrefs.reciter;
            return <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected }}
              onPress={() => { if (!selected) updateReciter(item.id); setReciterPickerOpen(false); setReciterQuery(""); }}
              style={[styles.inlineReciterChoice, selected && styles.inlineReciterSelected]}>
              <Text style={[styles.menuSettingTitle, styles.topCopy, ar && styles.rtl]}>{ar ? item.ar : item.en}</Text>
              {selected ? <Text accessible={false} style={styles.menuChevron}>✓</Text> : null}
            </Pressable>;
          })}
          {!reciterResults.length ? <Text style={[styles.menuSettingMeta, ar && styles.rtl]}>{tr("No matching reciters", "لم يُعثر على قارئ مطابق")}</Text> : null}
        </View>
      ) : null}
    </View>
  );

  const menu = (
    <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
      <Pressable style={styles.menuBackdrop} onPress={() => setMenuOpen(false)}>
        <Pressable style={styles.menuSheet} onPress={(event) => event.stopPropagation()}>
          <View style={styles.menuHero}><View style={styles.menuMoon}><Text style={styles.menuMoonText}>☾</Text></View><View style={styles.topCopy}><Text style={[styles.menuTitle, ar && styles.rtl]}>{tr("Qur’an Menu", "قائمة القرآن")}</Text><Text style={[styles.menuSubtitle, ar && styles.rtl]}>{tr("Read, listen and navigate", "قراءة واستماع وتنقل")}</Text></View><Pressable onPress={() => setMenuOpen(false)} style={styles.menuClose}><Text style={styles.menuCloseText}>×</Text></Pressable></View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.menuContent} keyboardShouldPersistTaps="handled">
            <Text style={styles.menuSectionLabel}>{tr("QUICK ACCESS", "وصول سريع")}</Text>
            <View style={styles.menuQuickGrid}><Pressable onPress={() => { setScreen("surahs"); setMenuOpen(false); }} style={styles.menuQuickCard}><Text style={styles.menuQuickIcon}>🕋</Text><Text style={styles.menuQuickTitle}>{tr("Surahs", "السور")}</Text></Pressable><Pressable onPress={() => { setScreen("search"); setMenuOpen(false); }} style={styles.menuQuickCard}><Text style={styles.menuQuickIcon}>⌕</Text><Text style={styles.menuQuickTitle}>{tr("Search", "بحث")}</Text></Pressable><Pressable onPress={() => { setScreen("bookmarks"); setMenuOpen(false); }} style={styles.menuQuickCard}><Text style={styles.menuQuickIcon}>🔖</Text><Text style={styles.menuQuickTitle}>{tr("Bookmarks", "العلامات")}</Text></Pressable><Pressable onPress={() => { setScreen("radio"); setMenuOpen(false); }} style={[styles.menuQuickCard, styles.menuQuickRadio]}><Text style={styles.menuQuickIcon}>📻</Text><Text style={styles.menuQuickTitle}>{tr("Qur’an Radio", "إذاعة القرآن")}</Text></Pressable></View>

            <View style={styles.menuElegantCard}><View style={styles.menuCardHeader}><View style={styles.menuCardIcon}><Text>🎧</Text></View><View style={styles.topCopy}><Text style={styles.menuCardTitle}>{tr("Listening", "الاستماع")}</Text><Text style={styles.menuCardSubtitle}>{ar ? activeReciter.ar : activeReciter.en} · {audioPrefs.speed.toFixed(1)}×</Text></View></View>{inlineReciterPicker}<View style={styles.speedRow}><Text style={styles.speedLabel}>{tr("Speed", "السرعة")}</Text><Pressable onPress={() => updateSpeed(audioPrefs.speed - 0.1)} style={styles.speedButton}><Text style={styles.speedButtonText}>−</Text></Pressable><Text style={styles.speedValue}>{audioPrefs.speed.toFixed(1)}×</Text><Pressable onPress={() => updateSpeed(audioPrefs.speed + 0.1)} style={styles.speedButton}><Text style={styles.speedButtonText}>+</Text></Pressable></View>{activeAyah ? <View style={styles.transport}><Pressable onPress={() => QuranAudio?.seekBy(-10000)} style={styles.transportButton}><Text>↩ 10</Text></Pressable><Pressable onPress={() => audioStatus.state === "playing" ? QuranAudio?.pause() : QuranAudio?.resume()} style={styles.transportMain}><Text>{audioStatus.state === "playing" ? "⏸" : "▶"}</Text></Pressable><Pressable onPress={() => QuranAudio?.seekBy(10000)} style={styles.transportButton}><Text>10 ↪</Text></Pressable><Pressable onPress={stopAudio} style={styles.transportButton}><Text>⏹</Text></Pressable></View> : null}</View>

            <View style={styles.menuElegantCard}><View style={styles.menuCardHeader}><View style={styles.menuCardIcon}><Text>📖</Text></View><View style={styles.topCopy}><Text style={styles.menuCardTitle}>{tr("Reading Layout", "تخطيط القراءة")}</Text><Text style={styles.menuCardSubtitle}>{appearance.font === "qcf-v2" ? "King Fahad Complex V2" : appearance.font === "qcf-v1" ? "King Fahad Complex V1" : "QPC Uthmani Hafs"}</Text></View></View><Pressable onPress={() => { setMenuOpen(false); setTimeout(() => setAppearanceOpen(true), 100); }} style={styles.menuSettingRow}><View style={styles.settingGlyph}><Text style={styles.settingGlyphText}>Aa</Text></View><View style={styles.topCopy}><Text style={styles.menuSettingTitle}>{tr("Font, Tajweed & page style", "الخط والتجويد وشكل الصفحة")}</Text><Text style={styles.menuSettingMeta}>{appearance.fontSize} · {appearance.tajweed ? tr("Tajweed on", "التجويد مفعّل") : tr("Tajweed off", "التجويد متوقف")} · {spreadMode ? tr("Open book", "كتاب مفتوح") : tr("Single page", "صفحة واحدة")} · {appearance.browseMode === "horizontal" ? tr("Swipe", "سحب أفقي") : tr("Scroll", "تمرير رأسي")}</Text></View><Text style={styles.menuChevron}>{ar ? "‹" : "›"}</Text></Pressable><View style={styles.readerModeRow}><Pressable onPress={() => persistAudioPrefs({ readerMode: "mushaf" })} style={[styles.readerModeButton, audioPrefs.readerMode === "mushaf" && styles.readerModeButtonActive]}><Text style={[styles.readerModeText, audioPrefs.readerMode === "mushaf" && styles.readerModeTextActive]}>📖 {tr("Mushaf", "المصحف")}</Text></Pressable><Pressable onPress={() => persistAudioPrefs({ readerMode: "study" })} style={[styles.readerModeButton, audioPrefs.readerMode === "study" && styles.readerModeButtonActive]}><Text style={[styles.readerModeText, audioPrefs.readerMode === "study" && styles.readerModeTextActive]}>📿 {tr("Study", "الدراسة")}</Text></Pressable></View><View style={styles.highlightRow}><View style={styles.topCopy}><Text style={styles.highlightTitle}>{tr("Follow recitation", "متابعة التلاوة")}</Text><Text style={styles.highlightMeta}>{tr("Highlight the ayah being recited", "تمييز الآية التي تتم تلاوتها")}</Text></View><Switch value={audioPrefs.highlightAudio} onValueChange={(value) => persistAudioPrefs({ highlightAudio: value })} /></View></View>

            <View style={styles.menuElegantCard}><Text style={styles.menuCardTitle}>🧭 {tr("Go to Mushaf page", "الذهاب إلى صفحة المصحف")}</Text><View style={styles.jumpRow}><TextInput value={pageJump} onChangeText={setPageJump} keyboardType="number-pad" placeholder="1–604" style={styles.pageInput} /><Pressable onPress={() => { const page = clamp(Number(pageJump) || 1, 1, 604); const start = pages[page - 1]; if (start) openReader(start.surah, start.ayah, screen); setMenuOpen(false); }} style={styles.jumpButton}><Text style={styles.jumpButtonText}>{tr("Go", "اذهب")}</Text></Pressable></View></View>

            <Pressable onPress={() => { setMenuOpen(false); onBackHome(); }} style={styles.returnWopt}><Text style={styles.returnWoptText}>⌂ {tr("Return to Hassoun Home", "العودة إلى الرئيسية")}</Text></Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );

  let body = home;
  if (screen === "surahs") body = surahList;
  else if (screen === "juz") body = juzList;
  else if (screen === "pages") body = pageList;
  else if (screen === "search") body = search;
  else if (screen === "bookmarks") body = bookmarkScreen;
  else if (screen === "radio") body = radioScreen;
  else if (screen === "reader" && reader) body = reader;
  else if (screen === "memorize") body = <SmartMemorize locale={locale} initialRange={memorizeRange} onBack={() => setScreen(memorizeRange ? "reader" : "home")} />;

  return (
    <View style={styles.flex} onTouchStart={revealAppNav} onTouchMove={revealAppNav}>
      {body}
      {bookmarkNotice ? (
        <View pointerEvents="none" style={{ position: "absolute", top: 88, left: 20, right: 20, alignItems: "center", zIndex: 80 }}>
          <View style={{ maxWidth: 440, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 11, backgroundColor: "rgba(13,86,69,.97)", borderWidth: 1, borderColor: "#d9bd70", shadowColor: "#000", shadowOpacity: .2, shadowRadius: 8, elevation: 12 }}>
            <Text style={{ color: "#fff", fontWeight: "800", textAlign: "center" }}>🔖 {bookmarkNotice}</Text>
          </View>
        </View>
      ) : null}
      {screen === "reader" && playerVisible && !selectedAyah && !menuOpen && !appearanceOpen ? miniPlayer : null}
      {menu}
      <Modal visible={layoutPickerSurah !== null} transparent animationType="fade" onRequestClose={() => setLayoutPickerSurah(null)}>
        <SafeAreaProvider>
          <SafeAreaView edges={["top", "bottom", "left", "right"]} style={styles.sharedSheetShade}>
            <View style={styles.sharedSheetCard}>
              <View style={styles.sharedSheetHandle} />
              <Text accessibilityRole="header" style={[styles.sharedSheetTitle, ar && styles.rtl]}>{tr("Shared Mushaf pages", "صفحات المصحف المشتركة")}</Text>
              {layoutPickerSurah ? <ScrollView style={styles.sharedSheetChoices} keyboardShouldPersistTaps="handled">
                {(sharedPageIndex.get(layoutPickerSurah.number) ?? []).map(choice => {
                  const name = (surah: number) => {
                    const info = getSurah(surah);
                    return (ar ? info?.nameArabic : info?.nameTransliterated) ?? num(surah);
                  };
                  const open = (layout: "mushaf" | "focused") => {
                    setLayoutPickerSurah(null);
                    openReader(layoutPickerSurah.number, choice.firstAyah, "surahs", layout);
                  };
                  return <View key={choice.page} style={{ marginBottom: 18 }}>
                    <Text style={[styles.rowTitle, ar && styles.rtl]}>{tr("Page " + choice.page, "صفحة " + num(choice.page))}</Text>
                    <Text style={[styles.rowMeta, ar && styles.rtl]}>{[layoutPickerSurah.number, ...choice.companions].map(name).join(ar ? "، " : ", ")}</Text>
                    <Pressable accessibilityRole="button" style={styles.primary} onPress={() => open("focused")}><Text style={styles.primaryText}>{tr(`Read ${name(layoutPickerSurah.number)} only`, `قراءة سورة ${name(layoutPickerSurah.number)} فقط`)}</Text></Pressable>
                    <Pressable accessibilityRole="button" style={styles.readerPlayChooserCancel} onPress={() => open("mushaf")}><Text style={styles.readerPlayChooserCancelText}>{tr("Open the shared Mushaf page", "فتح صفحة المصحف المشتركة")}</Text></Pressable>
                  </View>;
                })}
                <Text style={[styles.rowMeta, ar && styles.rtl]}>{tr("Applies to this opening only.", "ينطبق على هذه القراءة فقط.")}</Text>
              </ScrollView> : null}
              <Pressable testID="shared-mushaf-cancel" accessibilityRole="button" onPress={() => setLayoutPickerSurah(null)} style={[styles.readerPlayChooserCancel, styles.sharedSheetFooter]}><Text style={styles.readerPlayChooserCancelText}>{tr("Cancel", "إلغاء")}</Text></Pressable>
            </View>
          </SafeAreaView>
        </SafeAreaProvider>
      </Modal>
      <Modal visible={readerPlayChooserOpen} transparent animationType="fade" onRequestClose={() => setReaderPlayChooserOpen(false)}>
        <View style={styles.readerPlayChooserShade}>
          <View style={styles.readerPlayChooserCard}>
            <View style={styles.readerPlayChooserHeader}>
              <BrandMark size={44} />
              <View style={styles.topCopy}>
                <Text style={[styles.readerPlayChooserEyebrow, ar && styles.rtl]}>HASSOUN • {tr("QUR’AN PLAYBACK", "تشغيل القرآن")}</Text>
                <Text style={[styles.readerPlayChooserTitle, ar && styles.rtl]}>{tr("Which Surah do you want to play?", "أي سورة تريد تشغيلها؟")}</Text>
                <Text style={[styles.readerPlayChooserNote, ar && styles.rtl]}>{tr("This page contains more than one Surah. Choose one and Hassoun will continue it to the end, even across following pages.", "هذه الصفحة تحتوي على أكثر من سورة. اختر سورة وسيواصل حسّون تشغيلها حتى نهايتها حتى لو امتدت إلى صفحات تالية.")}</Text>
              </View>
            </View>
            <ScrollView style={styles.readerPlayChooserList} showsVerticalScrollIndicator={false}>
              {visibleReaderSurahChoices.map((choice) => (
                <Pressable key={`reader-play-${choice.surah}`} onPress={() => playReaderSurahFromVisibleAyah(choice.surah, choice.startAyah, false)} style={styles.readerPlayChooserOption}>
                  <View style={styles.readerPlayChooserNumber}><Text style={styles.readerPlayChooserNumberText}>{num(choice.surah)}</Text></View>
                  <View style={styles.topCopy}>
                    <Text style={[styles.readerPlayChooserArabic, ar && styles.rtl]}>{choice.surahInfo?.nameArabic ?? `سورة ${num(choice.surah)}`}</Text>
                    <Text style={[styles.readerPlayChooserEnglish, ar && styles.rtl]}>{choice.surahInfo?.nameTransliterated ?? tr(`Surah ${choice.surah}`, `سورة ${num(choice.surah)}`)}</Text>
                    <Text style={[styles.readerPlayChooserStart, ar && styles.rtl]}>
                      {choice.startAyah === 1
                        ? tr("Play from the beginning • continue to end of Surah", "تشغيل من البداية • متابعة حتى نهاية السورة")
                        : tr(`Start at visible Ayah ${choice.startAyah} • continue to end of Surah`, `ابدأ من الآية الظاهرة ${num(choice.startAyah)} • متابعة حتى نهاية السورة`)}
                    </Text>
                  </View>
                  <Text style={styles.readerPlayChooserPlay}>▶</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable onPress={() => setReaderPlayChooserOpen(false)} style={styles.readerPlayChooserCancel}><Text style={styles.readerPlayChooserCancelText}>{tr("Cancel", "إلغاء")}</Text></Pressable>
          </View>
        </View>
      </Modal>
      <ReaderSettingsSheet visible={appearanceOpen} locale={locale} appearance={appearance} setAppearance={setAppearance} reset={resetAppearance} onDone={() => setAppearanceOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  radioGalleryHint: { fontSize: 11, fontWeight: "700", color: "#0b654f" },
  radioReciterGallery: { gap: 9, paddingHorizontal: 14, paddingBottom: 3 },
  radioReciterCard: { width: 106, padding: 6, backgroundColor: "#fff", borderRadius: 17, borderWidth: 1, borderColor: "#ddd9ce" },
  radioReciterCardSelected: { backgroundColor: "#e9f3ee", borderColor: "#0b654f", borderWidth: 2, padding: 5 },
  radioReciterPhotoFrame: { height: 82, borderRadius: 11, backgroundColor: "#edf0e8", overflow: "hidden" },
  radioReciterPhoto: { width: "100%", height: "100%" },
  radioReciterFallback: { flex: 1, alignItems: "center", justifyContent: "center" },
  radioReciterFallbackText: { fontSize: 30, color: "#0b654f" },
  radioReciterCheck: { position: "absolute", top: 5, right: 5, borderRadius: 11, backgroundColor: "#0b654f", width: 22, height: 22, alignItems: "center", justifyContent: "center" },
  radioReciterCheckText: { color: "#fff", fontWeight: "900", fontSize: 13 },
  radioReciterName: { flex: 1, fontSize: 11, fontWeight: "700", color: "#23463d", textAlign: "center", paddingHorizontal: 2, paddingVertical: 7, minHeight: 41, textAlignVertical: "center" },
  radioReciterNameSelected: { color: "#075440" },
  radioCreditsButton: { paddingVertical: 7, paddingHorizontal: 15, alignSelf: "flex-start" },
  radioCreditsText: { fontSize: 11, color: "#47655b", textDecorationLine: "underline" },
  radioCreditsPanel: { marginHorizontal: 14, borderRadius: 12, backgroundColor: "#fff" },

  inlineReciterList: { padding: 8, borderRadius: 12, gap: 3, backgroundColor: "#f5f8f4" },
  inlineReciterSearch: { minHeight: 45, borderRadius: 10, paddingHorizontal: 12, backgroundColor: "#e8f2ed", color: "#173f35", fontSize: 16 },
  inlineReciterChoice: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 9 },
  inlineReciterSelected: { borderRadius: 10, backgroundColor: "#e4f1e9" },

  searchCountCard: { backgroundColor: "#0b654f", borderRadius: 18, padding: 14, marginBottom: 8 },
  searchCountSource: { color: "#e1f5ea", fontSize: 12, fontWeight: "600" },
  searchCountValue: { color: "#fff", fontSize: 22, fontWeight: "800", marginVertical: 5 },
  searchSectionTitle: { color: "#17483c", fontSize: 14, fontWeight: "800", marginVertical: 6 },
  searchInsightText: { color: "#254d43", fontSize: 13, lineHeight: 20 },
  searchResultLink: { color: "#0b654f", fontWeight: "800", fontSize: 13, paddingVertical: 6 },
  searchTranslation: { borderTopWidth: 1, borderTopColor: "#e5e4d9", marginTop: 8, paddingTop: 9 },
  searchTranslationSource: { color: "#786136", fontSize: 9, fontWeight: "800", marginBottom: 4 },
  searchTranslationText: { color: "#173f35", fontSize: 13, lineHeight: 19, textAlign: "left", writingDirection: "ltr" },
  flex: { flex: 1, backgroundColor: "#f6f3eb" },
  readerPlayChooserShade: { flex: 1, backgroundColor: "rgba(0,25,20,.56)", justifyContent: "center", padding: 20 },
  readerPlayChooserCard: { width: "100%", maxWidth: 520, maxHeight: "78%", alignSelf: "center", borderRadius: 28, backgroundColor: "#fffdf8", borderWidth: 1, borderColor: "#d8c99d", padding: 16, shadowColor: "#000", shadowOpacity: .24, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 16 },
  readerPlayChooserHeader: { flexDirection: "row", alignItems: "center", gap: 11, marginBottom: 12 },
  surahIndexRow: { gap: 8, paddingHorizontal: 10 },
  sharedChipColumn: { width: 110, flexShrink: 0, alignItems: "stretch" },
  sharedChipColumnCompact: { width: 98 },
  surahArabicColumn: { width: 76, flexShrink: 0 },
  surahArabicColumnCompact: { width: 56 },
  surahArabicColumnText: { textAlign: "right" },
  sharedChipTarget: { minHeight: 44, justifyContent: "center", flexShrink: 0 },
  sharedChip: { minHeight: 28, width: "100%", paddingHorizontal: 5, borderRadius: 10, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#f4f3ef", borderWidth: 1, borderColor: "#d4d3ce" },
  sharedChipRtl: { flexDirection: "row-reverse" },
  sharedChipLabel: { flexShrink: 1, fontWeight: "800", fontSize: 10, color: "#111111" },
  sharedChevron: { fontSize: 16, lineHeight: 20, fontWeight: "700", color: "#111111" },
  sharedBook: { flexDirection: "row", width: 15, height: 13, alignItems: "center" },
  sharedBookLeaf: { width: 8, height: 11, borderWidth: 1, borderColor: "#111111" },
  sharedBookLeft: { borderTopLeftRadius: 3, borderBottomLeftRadius: 2 },
  sharedBookRight: { marginLeft: -1, borderTopRightRadius: 3, borderBottomRightRadius: 2 },
  sharedSheetShade: { flex: 1, justifyContent: "flex-end", alignItems: "center", backgroundColor: "rgba(15,32,27,.45)" },
  sharedSheetCard: { width: "100%", maxWidth: 530, maxHeight: "86%", backgroundColor: "#fffdf8", borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 11, paddingBottom: 12 },
  sharedSheetChoices: { maxHeight: 460, flexGrow: 0, flexShrink: 1 },
  sharedSheetFooter: { flexShrink: 0, marginTop: 12, paddingVertical: 8, paddingHorizontal: 12 },
  sharedSheetHandle: { alignSelf: "center", width: 48, height: 4, marginBottom: 16, borderRadius: 2, backgroundColor: "#cfd5cc" },
  sharedSheetTitle: { color: "#173f35", fontSize: 21, fontWeight: "900", marginBottom: 12 },
  readerPlayChooserEyebrow: { color: "#a17825", fontSize: 7.5, fontWeight: "900", letterSpacing: 1 },
  readerPlayChooserTitle: { color: "#173f35", fontSize: 19, fontWeight: "900", marginTop: 2 },
  readerPlayChooserNote: { color: "#738079", fontSize: 8.5, lineHeight: 13, marginTop: 4 },
  readerPlayChooserList: { maxHeight: 390 },
  readerPlayChooserOption: { minHeight: 84, borderRadius: 20, backgroundColor: "#f8f5ed", borderWidth: 1, borderColor: "#e1d8c5", padding: 11, marginBottom: 8, flexDirection: "row", alignItems: "center", gap: 10 },
  readerPlayChooserNumber: { width: 42, height: 42, borderRadius: 14, backgroundColor: "#0b654f", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#d9bd70" },
  readerPlayChooserNumberText: { color: "#fff", fontSize: 10, fontWeight: "900" },
  readerPlayChooserArabic: { color: "#173f35", fontSize: 18, fontWeight: "800", writingDirection: "rtl" },
  readerPlayChooserEnglish: { color: "#355d51", fontSize: 10, fontWeight: "900", marginTop: 1 },
  readerPlayChooserStart: { color: "#8b7958", fontSize: 7.5, lineHeight: 11, marginTop: 3 },
  readerPlayChooserPlay: { width: 36, height: 36, borderRadius: 18, overflow: "hidden", textAlign: "center", textAlignVertical: "center", backgroundColor: "#0b654f", color: "#fff", fontSize: 13, fontWeight: "900" },
  readerPlayChooserCancel: { minHeight: 44, borderRadius: 15, backgroundColor: "#edf2ee", alignItems: "center", justifyContent: "center", marginTop: 4 },
  readerPlayChooserCancelText: { color: "#31564b", fontSize: 10, fontWeight: "900" },
  rtl: { textAlign: "right", writingDirection: "rtl" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 28, backgroundColor: "#f6f3eb" },
  big: { fontSize: 46 }, centerTitle: { color: "#173f35", fontSize: 20, fontWeight: "900", marginTop: 10 },
  primary: { marginTop: 18, backgroundColor: "#0b654f", borderRadius: 15, paddingHorizontal: 20, paddingVertical: 13 }, primaryText: { color: "#fff", fontWeight: "900" },
  topBar: { minHeight: 67, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#e7e2d8" },
  topCopy: { flex: 1 }, topTitle: { color: "#173f35", fontSize: 18, fontWeight: "900" }, topSubtitle: { color: "#7d8984", fontSize: 9, marginTop: 2 },
  iconButton: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "#fff", borderWidth: 1, borderColor: "#ded9cf" }, back: { fontSize: 31, color: "#17483c", lineHeight: 32 },
  topMenuButton: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "#edf5f1" }, topMenuIcon: { color: "#0b654f", fontSize: 18, fontWeight: "900" },
  homeContent: { padding: 17, paddingBottom: 30 }, heroHeader: { flexDirection: "row", gap: 11, alignItems: "center", marginBottom: 16 }, eyebrow: { color: "#a17c36", fontSize: 9, fontWeight: "900", letterSpacing: .8 }, heroTitle: { color: "#173f35", fontSize: 29, fontWeight: "900" }, heroSub: { color: "#7c8782", fontSize: 10, marginTop: 2 }, verifiedBadge: { borderRadius: 99, paddingHorizontal: 9, paddingVertical: 6, backgroundColor: "#e7f4ee" }, verifiedText: { color: "#0b6a51", fontSize: 9, fontWeight: "900" },
  searchBox: { height: 58, borderRadius: 20, backgroundColor: "#fff", borderWidth: 1, borderColor: "#dedad1", flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 15 }, searchIcon: { color: "#0b654f", fontSize: 22, fontWeight: "900" }, searchPlaceholder: { color: "#74817c", flex: 1, fontSize: 10.5 }, searchFilter: { color: "#0b654f", fontSize: 18 },
  homeShortcutRow: { flexDirection: "row", gap: 6, marginTop: 10 }, homeShortcut: { flex: 1, minHeight: 47, borderRadius: 18, backgroundColor: "#fbfaf6", borderWidth: 1, borderColor: "#e3d8bf", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingHorizontal: 5 }, homeShortcutIcon: { fontSize: 13 }, homeShortcutText: { color: "#244b40", fontSize: 8, fontWeight: "900" },
  continueCard: { marginTop: 14, minHeight: 150, borderRadius: 27, backgroundColor: "#075a46", padding: 15, flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: "#287a64" }, continueIllustration: { width: 77, height: 102, borderRadius: 26, backgroundColor: "rgba(255,255,255,.08)", alignItems: "center", justifyContent: "center", position: "relative" }, continueIcon: { fontSize: 42 }, continueMoon: { position: "absolute", top: 6, right: 9, color: "#e5c66e", fontSize: 18 }, continueEyebrow: { color: "#e1c66e", fontSize: 7.5, fontWeight: "900", letterSpacing: .7 }, continueTitleRow: { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 4 }, continueTitle: { color: "#fff", fontSize: 24, fontWeight: "900" }, continueArabic: { color: "#e5c66e", fontSize: 18, writingDirection: "rtl" }, continueMeta: { color: "#d0e1db", fontSize: 9, marginTop: 3 }, readingTrack: { height: 5, borderRadius: 4, backgroundColor: "rgba(255,255,255,.15)", marginTop: 10, overflow: "hidden" }, readingFill: { height: 5, borderRadius: 4, backgroundColor: "#e4bd63" }, readingProgress: { color: "#c7dcd5", fontSize: 7.5, marginTop: 4 }, lightArrow: { color: "#fff", fontSize: 28 },
  sectionHeading: { color: "#173f35", fontSize: 19, fontWeight: "900", marginTop: 22, marginBottom: 10 }, featureGrid: { flexDirection: "row", flexWrap: "wrap", gap: 7 }, featureCard: { width: "31.8%", minHeight: 126, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e1ddd4", borderRadius: 21, padding: 11, justifyContent: "center" }, radioFeatureCard: { backgroundColor: "#f6f1e6", borderColor: "#e3d7bf" }, featureIcon: { width: 41, height: 41, borderRadius: 14, backgroundColor: "#edf5f1", alignItems: "center", justifyContent: "center" }, gridEmoji: { fontSize: 21 }, featureTitle: { color: "#173f35", fontSize: 12, fontWeight: "900", marginTop: 9 }, featureMeta: { color: "#89928e", fontSize: 7.5, lineHeight: 11, marginTop: 2 }, radioGridIcon: { backgroundColor: "#fff7e5" },
  recentCard: { marginTop: 14, borderRadius: 21, backgroundColor: "#eef4ef", borderWidth: 1, borderColor: "#d8e4dc", padding: 11 }, recentHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, recentTitle: { color: "#17483c", fontSize: 11, fontWeight: "900" }, recentViewAll: { color: "#648078", fontSize: 7.5, fontWeight: "800" }, recentRow: { flexDirection: "row", gap: 6, marginTop: 9 }, recentItem: { flex: 1, minHeight: 72, borderRadius: 15, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e0e4df", padding: 8, justifyContent: "center" }, recentIcon: { fontSize: 16 }, recentItemTitle: { color: "#204a3f", fontSize: 8.5, fontWeight: "900", marginTop: 4 }, recentItemMeta: { color: "#89938f", fontSize: 6.8, marginTop: 2 },
  infoCard: { marginTop: 14, borderRadius: 20, padding: 14, flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: "#075a46", borderWidth: 1, borderColor: "#287a64" }, infoIcon: { width: 34, height: 34, textAlign: "center", textAlignVertical: "center", borderRadius: 17, backgroundColor: "#e4bd63", color: "#17483c", fontSize: 18, fontWeight: "900" }, infoTitle: { color: "#fff", fontSize: 12, fontWeight: "900" }, infoText: { color: "#c8ded6", fontSize: 8.5, lineHeight: 13, marginTop: 3 },
  listContent: { padding: 12, paddingBottom: 28 }, row: { minHeight: 76, borderRadius: 19, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e2ded5", padding: 12, marginBottom: 8, flexDirection: "row", alignItems: "center", gap: 11 }, numberBadge: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "#edf5f1" }, numberText: { color: "#0b654f", fontWeight: "900", fontSize: 11 }, rowTitle: { color: "#173f35", fontSize: 14, fontWeight: "900" }, rowMeta: { color: "#85908b", fontSize: 9, marginTop: 3 }, rowArabic: { color: "#0b654f", fontSize: 18, writingDirection: "rtl" },
  juzRow: { minHeight: 72, borderRadius: 18, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e2ded5", padding: 11, marginBottom: 7, flexDirection: "row", alignItems: "center", gap: 10 }, juzBadge: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#0b654f", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#d9bd70" }, juzBadgeText: { color: "#fff", fontSize: 11, fontWeight: "900" }, juzPage: { color: "#8b7958", fontSize: 8, fontWeight: "800" },
  pageSearchRow: { flexDirection: "row", gap: 7, padding: 12, paddingBottom: 5 }, pageSearchInput: { flex: 1, minHeight: 48, borderRadius: 15, backgroundColor: "#fff", borderWidth: 1, borderColor: "#ded9cf", paddingHorizontal: 12, color: "#173f35", fontSize: 10 }, pageGo: { width: 72, borderRadius: 15, backgroundColor: "#0b654f", alignItems: "center", justifyContent: "center" }, pageGoText: { color: "#fff", fontSize: 9, fontWeight: "900" }, pageGrid: { padding: 10, paddingBottom: 30 }, pageGridRow: { gap: 5, marginBottom: 5 }, pageTile: { flex: 1, minHeight: 45, borderRadius: 12, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e1ddd4", alignItems: "center", justifyContent: "center" }, pageTileText: { color: "#17483c", fontSize: 9, fontWeight: "900" },
  searchInputWrap: { padding: 12 }, searchInput: { minHeight: 52, borderRadius: 17, backgroundColor: "#fff", borderWidth: 1, borderColor: "#ddd8ce", paddingHorizontal: 14, color: "#173f35" }, searchQuickRow: { flexDirection: "row", gap: 6, marginTop: 8 }, searchQuick: { flex: 1, minHeight: 58, borderRadius: 15, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e1ddd4", alignItems: "center", justifyContent: "center", padding: 5 }, searchQuickIcon: { fontSize: 17 }, searchQuickText: { color: "#244b40", fontSize: 7.5, fontWeight: "900", marginTop: 3 }, empty: { textAlign: "center", color: "#7b8782", padding: 30 }, searchResult: { backgroundColor: "#fff", borderRadius: 18, borderWidth: 1, borderColor: "#e1ddd4", padding: 13, marginBottom: 8 }, resultTitle: { color: "#17483c", fontSize: 11, fontWeight: "900" }, resultArabic: { color: "#203f37", fontSize: 21, lineHeight: 34, textAlign: "right", writingDirection: "rtl", marginTop: 6 },
  bookmarkCard: { backgroundColor: "#fff", borderRadius: 18, borderWidth: 1, borderColor: "#e1ddd4", padding: 14, marginBottom: 8 }, bookmarkRef: { color: "#9a7838", fontSize: 9, fontWeight: "900" }, bookmarkArabic: { fontSize: 23, lineHeight: 38, color: "#183e34", textAlign: "right", writingDirection: "rtl", marginTop: 8 },
  radioContent: { paddingBottom: 34 },
  radioStudioHero: { margin: 14, marginBottom: 8, padding: 16, borderRadius: 28, backgroundColor: "#103f35", borderWidth: 1, borderColor: "#285b4e", shadowColor: "#000", shadowOpacity: .16, shadowRadius: 9, shadowOffset: { width: 0, height: 5 }, elevation: 8 },
  radioStudioTop: { flexDirection: "row", alignItems: "center", gap: 11 },
  radioStudioBadge: { width: 52, height: 52, borderRadius: 18, backgroundColor: "rgba(255,255,255,.11)", alignItems: "center", justifyContent: "center" },
  radioStudioBadgeIcon: { fontSize: 25 },
  radioStudioEyebrow: { color: "#e0bd68", fontSize: 7, fontWeight: "900", letterSpacing: 1.2 },
  radioStudioTitle: { color: "#fff", fontSize: 17, fontWeight: "900", marginTop: 3 },
  radioStudioMeta: { color: "#b8d2c9", fontSize: 8, marginTop: 3 },
  radioHeroStop: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,.10)", alignItems: "center", justifyContent: "center" },
  radioHeroStopText: { color: "#f1d7cf", fontSize: 11, fontWeight: "900" },
  radioProgressTrack: { height: 4, borderRadius: 4, backgroundColor: "rgba(255,255,255,.13)", overflow: "hidden", marginTop: 15 },
  radioProgressFill: { height: 4, borderRadius: 4, backgroundColor: "#e1bd66" },
  radioTimeRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  radioTimeText: { color: "#a9c8be", fontSize: 7, fontWeight: "800" },
  radioTransportRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 9 },
  radioTransportSide: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,.08)", alignItems: "center", justifyContent: "center" },
  radioTransportArrow: { color: "#fff", fontSize: 26, lineHeight: 28, fontWeight: "700" },
  radioTransportMini: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,.08)", alignItems: "center", justifyContent: "center" },
  radioTransportMiniText: { color: "#dceae5", fontSize: 8, fontWeight: "900" },
  radioTransportMain: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: .18, shadowRadius: 5, shadowOffset: { width: 0, height: 3 }, elevation: 5 },
  radioTransportMainText: { color: "#0b654f", fontSize: 19, fontWeight: "900" },
  radioQuickRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 11 },
  radioQuickPill: { minHeight: 31, borderRadius: 16, paddingHorizontal: 10, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,.08)", borderWidth: 1, borderColor: "rgba(255,255,255,.08)" },
  radioQuickPillActive: { backgroundColor: "#e4c46f", borderColor: "#e4c46f" },
  radioQuickText: { color: "#d8e7e1", fontSize: 7, fontWeight: "900" },
  radioQuickTextActive: { color: "#173f35" },
  radioQueuePill: { minHeight: 31, borderRadius: 16, paddingHorizontal: 10, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,.12)" },
  radioQueueText: { color: "#b9d4ca", fontSize: 7, fontWeight: "900" },
  radioSectionHead: { marginHorizontal: 16, marginTop: 14, marginBottom: 7, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  radioSectionKicker: { color: "#a17c36", fontSize: 7, fontWeight: "900", letterSpacing: 1.1 },
  radioSectionTitle: { color: "#173f35", fontSize: 15, fontWeight: "900", marginTop: 2 },
  radioSectionHint: { fontSize: 20 },
  radioStudioCard: { marginHorizontal: 14, marginTop: 11, borderRadius: 24, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e1ddd4", padding: 14, shadowColor: "#493d2e", shadowOpacity: .045, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  radioContinuousCard: { backgroundColor: "#fbfaf6", borderColor: "#ded7c9" },
  radioCardIconWrap: { width: 40, height: 40, borderRadius: 14, backgroundColor: "#e9f4ef", alignItems: "center", justifyContent: "center" },
  radioMoonWrap: { backgroundColor: "#f4edda" },
  radioCardIconText: { color: "#0b654f", fontSize: 17, fontWeight: "900" },
  radioStudioCardTitle: { color: "#173f35", fontSize: 14, fontWeight: "900" },
  radioStudioCardMeta: { color: "#7f8c87", fontSize: 8, lineHeight: 12, marginTop: 3 },
  radioPillActions: { flexDirection: "row", gap: 7, marginTop: 11 },
  radioPrimaryPill: { flex: 1.2, minHeight: 46, borderRadius: 16, backgroundColor: "#0b654f", flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", paddingHorizontal: 9 },
  radioPrimaryPillIcon: { color: "#fff", fontSize: 14, fontWeight: "900" },
  radioPrimaryPillText: { color: "#fff", fontSize: 8, fontWeight: "900", textAlign: "center" },
  radioGlassPill: { flex: 1, minHeight: 46, borderRadius: 16, backgroundColor: "#edf5f1", alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  radioGlassPillText: { color: "#245044", fontSize: 8, fontWeight: "900", textAlign: "center" },
  radioEmptyQueue: { minHeight: 88, marginTop: 10, borderRadius: 18, backgroundColor: "#f7f6f2", borderWidth: 1, borderColor: "#eeebe4", alignItems: "center", justifyContent: "center" },
  radioEmptyQueueIcon: { fontSize: 22, opacity: .65 },
  radioEmptyQueueText: { color: "#8c9691", fontSize: 8, fontWeight: "800", marginTop: 4 }, radioHero: { margin: 14, marginBottom: 5, padding: 16, borderRadius: 24, backgroundColor: "#0a634d", flexDirection: "row", alignItems: "center", gap: 12 }, radioHeroIcon: { width: 58, height: 58, borderRadius: 19, backgroundColor: "rgba(255,255,255,.13)", alignItems: "center", justifyContent: "center" }, radioHeroEmoji: { fontSize: 29 }, radioHeroTitle: { color: "#fff", fontSize: 18, fontWeight: "900" }, radioHeroText: { color: "#cee2da", fontSize: 9, lineHeight: 14, marginTop: 4 }, radioSectionLabel: { color: "#97783d", fontSize: 9, fontWeight: "900", letterSpacing: 1, marginHorizontal: 16, marginTop: 14, marginBottom: 8 }, reciterRow: { gap: 7, paddingHorizontal: 14, paddingBottom: 3 }, reciterChip: { borderRadius: 99, borderWidth: 1, borderColor: "#d8d3c9", backgroundColor: "#fff", paddingHorizontal: 11, paddingVertical: 9 }, reciterChipActive: { backgroundColor: "#0b654f", borderColor: "#0b654f" }, reciterChipText: { color: "#53645e", fontSize: 9, fontWeight: "800" }, reciterChipTextActive: { color: "#fff" },
  radioCard: { marginHorizontal: 14, marginTop: 12, borderRadius: 23, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e1ddd4", padding: 15 }, radioCardHeader: { flexDirection: "row", alignItems: "center", gap: 10 }, radioCardTitle: { color: "#173f35", fontSize: 15, fontWeight: "900" }, radioCardHint: { color: "#7b8782", fontSize: 9, lineHeight: 14, marginTop: 4 }, radioFieldLabel: { color: "#8d743d", fontSize: 8, fontWeight: "900", letterSpacing: .7, marginTop: 14, marginBottom: 7 }, surahStepper: { minHeight: 68, borderRadius: 18, backgroundColor: "#f6f5f0", flexDirection: "row", alignItems: "center", gap: 9, padding: 9, marginTop: 12 }, stepperButton: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: "#e7f2ed" }, stepperButtonText: { color: "#0b654f", fontSize: 26, fontWeight: "700" }, surahStepperCopy: { flex: 1, alignItems: "center" }, surahStepperNumber: { color: "#8a918e", fontSize: 8, fontWeight: "800" }, surahStepperName: { color: "#173f35", fontSize: 15, fontWeight: "900", marginTop: 2 }, radioActionRow: { flexDirection: "row", gap: 7, marginTop: 11 }, radioAction: { flex: 1, minHeight: 66, borderRadius: 16, backgroundColor: "#edf5f1", alignItems: "center", justifyContent: "center", padding: 6 }, radioActionIcon: { fontSize: 18 }, radioActionText: { color: "#31564b", fontSize: 8, fontWeight: "900", textAlign: "center", marginTop: 3 }, clearPill: { borderRadius: 99, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: "#f2eee5" }, clearPillText: { color: "#7a6950", fontSize: 8, fontWeight: "900" }, playlistWrap: { marginTop: 10, gap: 6 }, playlistItem: { minHeight: 58, borderRadius: 16, backgroundColor: "#f8f7f3", flexDirection: "row", alignItems: "center", gap: 9, padding: 9 }, playlistNumber: { width: 34, height: 34, borderRadius: 11, backgroundColor: "#e7f2ed", alignItems: "center", justifyContent: "center" }, playlistNumberText: { color: "#0b654f", fontSize: 9, fontWeight: "900" }, playlistTitle: { color: "#173f35", fontSize: 11, fontWeight: "900" }, playlistMeta: { color: "#8a938f", fontSize: 8, marginTop: 2 }, removePlaylist: { width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: "#f1ece6" }, removePlaylistText: { color: "#8a5d55", fontSize: 20 }, emptyPlaylist: { minHeight: 62, marginTop: 10, borderRadius: 16, backgroundColor: "#f8f7f3", alignItems: "center", justifyContent: "center", padding: 12 }, emptyPlaylistText: { color: "#8a938f", fontSize: 9, textAlign: "center" }, twoActionRow: { flexDirection: "row", gap: 8, marginTop: 11 }, radioPrimary: { flex: 1, minHeight: 47, borderRadius: 15, backgroundColor: "#0b654f", alignItems: "center", justifyContent: "center", paddingHorizontal: 10 }, radioPrimaryText: { color: "#fff", fontSize: 9, fontWeight: "900", textAlign: "center" }, radioSecondary: { flex: 1, minHeight: 47, borderRadius: 15, backgroundColor: "#edf5f1", alignItems: "center", justifyContent: "center", paddingHorizontal: 10 }, radioSecondaryText: { color: "#0b654f", fontSize: 9, fontWeight: "900", textAlign: "center" }, ongoingRow: { marginTop: 12, borderRadius: 17, backgroundColor: "#f3f6f4", padding: 12, flexDirection: "row", alignItems: "center", gap: 10 }, ongoingTitle: { color: "#244b40", fontSize: 10, fontWeight: "900" }, ongoingText: { color: "#83908a", fontSize: 8, marginTop: 2 },
  readerBody: { flex: 1, backgroundColor: "#e9e5dc" }, bookCanvas: { padding: 8, paddingBottom: 12 }, bookCanvasSpread: { flexGrow: 1, justifyContent: "center" }, bookSpread: { flexDirection: "row", alignItems: "stretch", justifyContent: "center", gap: 0 }, bookPageSlot: { flex: 1, minWidth: 0 }, blankBookPage: { backgroundColor: "#e0d9ca", borderRadius: 14, opacity: .55, margin: 3 }, bookGutter: { width: 12, backgroundColor: "#d2cab9", borderLeftWidth: 1, borderRightWidth: 1, borderColor: "#c4bba8" }, mushafPage: { minHeight: 650, borderRadius: 13, borderWidth: 1, borderColor: "#d8d0c0", paddingHorizontal: 14, paddingTop: 11, paddingBottom: 12, shadowColor: "#342d23", shadowOpacity: .08, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 2 }, pageTopLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 24, borderBottomWidth: 1, borderBottomColor: "#e2dbc9", marginBottom: 8 }, pageMeta: { color: "#70736e", fontSize: 8, fontWeight: "800" }, surahFrame: { marginVertical: 12, paddingVertical: 3, paddingHorizontal: 3, borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#0b7a5d", backgroundColor: "rgba(11,122,93,.025)" }, surahFrameInner: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingHorizontal: 6 }, surahFrameSide: { flex: 1, minWidth: 34, flexDirection: "row", alignItems: "center", gap: 4 }, surahFrameLine: { flex: 1, height: 1, backgroundColor: "#0b7a5d", opacity: .8 }, surahFrameDiamond: { width: 10, height: 10, borderWidth: 1.5, borderColor: "#0b7a5d", transform: [{ rotate: "45deg" }] }, surahFrameDiamondSmall: { width: 6, height: 6, borderWidth: 1, borderColor: "#0b7a5d", transform: [{ rotate: "45deg" }] }, surahFrameText: { minWidth: 118, maxWidth: "60%", flexShrink: 1, color: "#173f35", fontSize: 22, lineHeight: 32, fontWeight: "700", textAlign: "center", writingDirection: "rtl", includeFontPadding: false }, basmala: { textAlign: "center", writingDirection: "rtl", marginVertical: 9 }, pageBottom: { alignItems: "center", marginTop: 8 }, pageNumber: { color: "#6b706d", fontSize: 10, fontWeight: "800" }, bookNav: { minHeight: 55, flexDirection: "row", alignItems: "center", gap: 7, padding: 7, backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: "#ded9cf" }, bookNavButton: { flex: 1, minHeight: 42, borderRadius: 13, backgroundColor: "#edf5f1", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingHorizontal: 6 }, bookNavArrow: { color: "#0b654f", fontSize: 18, fontWeight: "900" }, bookNavText: { color: "#0b654f", fontSize: 8, fontWeight: "900", textAlign: "center" }, pageCenterPill: { minWidth: 72, minHeight: 42, borderRadius: 13, backgroundColor: "#0b654f", alignItems: "center", justifyContent: "center" }, pageCenterText: { color: "#fff", fontSize: 9, fontWeight: "900" },
  studyWrap: { padding: 11, paddingBottom: 20 }, studySurahHeader: { borderRadius: 20, backgroundColor: "#efe8d9", borderWidth: 1, borderColor: "#dfd2bb", padding: 16, alignItems: "center", marginBottom: 10 }, studySurahArabic: { color: "#173f35", fontSize: 28, fontWeight: "900", writingDirection: "rtl" }, studySurahEnglish: { color: "#7d776d", fontSize: 9, marginTop: 3 }, studyAyah: { backgroundColor: "#fff", borderRadius: 20, borderWidth: 1, borderColor: "#e1ddd4", padding: 15, marginBottom: 9 }, studyPlaying: { borderColor: "#0b8b69", borderWidth: 2, backgroundColor: "#f5fff9" }, studyTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, ayahPill: { minWidth: 34, textAlign: "center", backgroundColor: "#edf5f1", color: "#0b654f", padding: 7, borderRadius: 11, fontWeight: "900" }, smallPlay: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "#edf5f1" }, studyArabic: { color: "#173f35", textAlign: "right", writingDirection: "rtl", marginTop: 9 },
  ayahActions: { backgroundColor: "#103f35", borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 10, paddingTop: 8, paddingBottom: 9, shadowColor: "#000", shadowOpacity: .18, shadowRadius: 8, shadowOffset: { width: 0, height: -2 }, elevation: 12 }, actionHeader: { minHeight: 24, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 3, marginBottom: 5 }, actionDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#e6c76e" }, actionRef: { flex: 1, color: "#d7e7e1", fontSize: 8, fontWeight: "900" }, actionClose: { width: 24, height: 24, borderRadius: 12, backgroundColor: "rgba(255,255,255,.09)", alignItems: "center", justifyContent: "center" }, actionCloseText: { color: "#d7e7e1", fontSize: 17, lineHeight: 19, fontWeight: "700" }, actionTransport: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 }, actionCircle: { flex: 1, minHeight: 48, borderRadius: 15, backgroundColor: "rgba(255,255,255,.09)", alignItems: "center", justifyContent: "center", paddingHorizontal: 4 }, actionCircleMain: { backgroundColor: "#f7faf8" }, actionCircleActive: { backgroundColor: "#d8bd68" }, actionDisabled: { opacity: .32 }, actionCircleIcon: { color: "#f3f8f6", fontSize: 16, fontWeight: "900" }, actionCircleLabel: { color: "#d5e5df", fontSize: 6.5, fontWeight: "900", marginTop: 2, textAlign: "center" }, actionCircleMainIcon: { color: "#0b654f", fontSize: 17, fontWeight: "900" }, actionCircleMainLabel: { color: "#0b654f", fontSize: 6.5, fontWeight: "900", marginTop: 2, textAlign: "center" }, actionTools: { gap: 6, paddingTop: 7, paddingRight: 4 }, actionTool: { minWidth: 78, height: 34, borderRadius: 17, paddingHorizontal: 10, backgroundColor: "rgba(255,255,255,.08)", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 }, actionToolActive: { backgroundColor: "#e4cf8b" }, actionToolIcon: { color: "#f4f8f6", fontSize: 12, fontWeight: "900" }, actionToolLabel: { color: "#d8e7e2", fontSize: 7, fontWeight: "900" }, actionToolLabelActive: { color: "#173f35" },
  memoryWrap: { paddingBottom: 22 }, memoryControls: { flexDirection: "row", gap: 8, margin: 12 }, memoryButton: { flex: 1, minHeight: 46, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "#edf5f1" }, memoryButtonText: { color: "#31564b", fontSize: 9, fontWeight: "900" }, memoryCard: { backgroundColor: "#fff", borderRadius: 19, borderWidth: 1, borderColor: "#e0ddd4", padding: 15, marginHorizontal: 12, marginBottom: 8 }, memoryArabic: { color: "#183e34", fontSize: 28, lineHeight: 48, textAlign: "right", writingDirection: "rtl", marginTop: 7 }, hidden: { color: "#9ca6a1", textAlign: "center", letterSpacing: 3 },
  miniPlayer: { position: "absolute", left: 48, right: 48, bottom: 18, minHeight: 56, borderRadius: 28, backgroundColor: "rgba(16,63,53,.96)", paddingHorizontal: 9, paddingVertical: 6, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderColor: "rgba(255,255,255,.12)", shadowColor: "#000", shadowOpacity: .22, shadowRadius: 9, shadowOffset: { width: 0, height: 4 }, elevation: 12, zIndex: 50 }, playerHeader: { flexDirection: "row", alignItems: "center", gap: 9 }, playerBadge: { width: 36, height: 36, borderRadius: 13, backgroundColor: "rgba(255,255,255,.1)", alignItems: "center", justifyContent: "center" }, playerBadgeText: { fontSize: 17 }, miniCopy: { flex: 1 }, miniEyebrow: { color: "#b8d7ce", fontSize: 7, fontWeight: "900" }, miniTitle: { color: "#fff", fontSize: 11, fontWeight: "900", marginTop: 2 }, miniMeta: { color: "#a9c7be", fontSize: 7, marginTop: 2 }, playerMore: { width: 34, height: 34, borderRadius: 12, backgroundColor: "rgba(255,255,255,.08)", alignItems: "center", justifyContent: "center" }, playerMoreText: { color: "#d5e5df", fontSize: 13, fontWeight: "900" }, playerTransport: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 }, playerControl: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,.09)", alignItems: "center", justifyContent: "center" }, playerControlDisabled: { opacity: .35 }, playerControlText: { color: "#e4efeb", fontSize: 9, fontWeight: "900" }, playerControlArrow: { color: "#fff", fontSize: 25, lineHeight: 27, fontWeight: "700" }, playerMain: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" }, playerMainText: { color: "#0b654f", fontSize: 17, fontWeight: "900" }, playerSpeedPill: { minWidth: 42, height: 38, borderRadius: 19, backgroundColor: "#dcebe5", alignItems: "center", justifyContent: "center", paddingHorizontal: 6 }, playerSpeedText: { color: "#17483c", fontSize: 8, fontWeight: "900" },
  quranDock: { minHeight: 58, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: "#ddd9d0" }, quranDockIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: "#0b654f", alignItems: "center", justifyContent: "center" }, quranDockIconText: { color: "#fff", fontSize: 17, fontWeight: "900" }, quranDockText: { flex: 1, color: "#173f35", fontSize: 12, fontWeight: "900" }, quranDockArrow: { color: "#0b654f", fontSize: 25 },
  menuBackdrop: { flex: 1, backgroundColor: "rgba(20,29,26,.48)", justifyContent: "flex-end" }, menuSheet: { maxHeight: "90%", backgroundColor: "#f8f6f0", borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: "hidden" }, menuHero: { minHeight: 82, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, backgroundColor: "#0b654f" }, menuMoon: { width: 48, height: 48, borderRadius: 17, backgroundColor: "rgba(255,255,255,.12)", alignItems: "center", justifyContent: "center" }, menuMoonText: { color: "#f1d58d", fontSize: 29 }, menuTitle: { color: "#fff", fontSize: 21, fontWeight: "900" }, menuSubtitle: { color: "#c8e0d8", fontSize: 9, marginTop: 3 }, menuClose: { width: 40, height: 40, borderRadius: 14, backgroundColor: "rgba(255,255,255,.12)", alignItems: "center", justifyContent: "center" }, menuCloseText: { color: "#fff", fontSize: 24, lineHeight: 26 }, menuContent: { padding: 15, paddingBottom: 28 }, menuSectionLabel: { color: "#997b43", fontSize: 8, fontWeight: "900", letterSpacing: 1, marginBottom: 8 }, menuQuickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, menuQuickCard: { width: "48%", minHeight: 78, borderRadius: 18, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e1ddd4", padding: 12, justifyContent: "center" }, menuQuickRadio: { backgroundColor: "#f4efe2", borderColor: "#e1d5bd" }, menuQuickIcon: { fontSize: 21 }, menuQuickTitle: { color: "#173f35", fontSize: 11, fontWeight: "900", marginTop: 5 }, menuElegantCard: { marginTop: 10, borderRadius: 21, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e1ddd4", padding: 13 }, menuCardHeader: { flexDirection: "row", alignItems: "center", gap: 10 }, menuCardIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: "#edf5f1", alignItems: "center", justifyContent: "center" }, menuCardTitle: { color: "#173f35", fontSize: 13, fontWeight: "900" }, menuCardSubtitle: { color: "#83908a", fontSize: 8, marginTop: 2 }, speedRow: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 11 }, speedLabel: { flex: 1, color: "#53645e", fontSize: 9, fontWeight: "900" }, speedButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: "#edf5f1", alignItems: "center", justifyContent: "center" }, speedButtonText: { color: "#0b654f", fontSize: 20, fontWeight: "900" }, speedValue: { minWidth: 46, textAlign: "center", color: "#173f35", fontSize: 10, fontWeight: "900" }, transport: { flexDirection: "row", gap: 6, marginTop: 10 }, transportButton: { flex: 1, minHeight: 41, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "#edf5f1" }, transportMain: { width: 50, minHeight: 41, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "#0b654f" }, menuSettingRow: { minHeight: 64, marginTop: 10, borderRadius: 16, backgroundColor: "#f5f5f1", flexDirection: "row", alignItems: "center", gap: 10, padding: 10 }, settingGlyph: { width: 41, height: 41, borderRadius: 13, backgroundColor: "#0b654f", alignItems: "center", justifyContent: "center" }, settingGlyphText: { color: "#fff", fontSize: 13, fontWeight: "900" }, menuSettingTitle: { color: "#173f35", fontSize: 10, fontWeight: "900" }, menuSettingMeta: { color: "#84908b", fontSize: 8, marginTop: 2 }, menuChevron: { color: "#0b654f", fontSize: 23 }, readerModeRow: { flexDirection: "row", gap: 7, marginTop: 9 }, readerModeButton: { flex: 1, minHeight: 42, borderRadius: 13, backgroundColor: "#f4f4f0", alignItems: "center", justifyContent: "center" }, readerModeButtonActive: { backgroundColor: "#0b654f" }, readerModeText: { color: "#53645e", fontSize: 9, fontWeight: "900" }, readerModeTextActive: { color: "#fff" }, highlightRow: { flexDirection: "row", alignItems: "center", gap: 9, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#ece8df" }, highlightTitle: { color: "#244b40", fontSize: 9, fontWeight: "900" }, highlightMeta: { color: "#84908b", fontSize: 7, marginTop: 2 }, jumpRow: { flexDirection: "row", gap: 8, marginTop: 9 }, pageInput: { flex: 1, height: 45, borderRadius: 13, borderWidth: 1, borderColor: "#ded9cf", backgroundColor: "#f9f8f5", paddingHorizontal: 12 }, jumpButton: { width: 80, height: 45, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: "#0b654f" }, jumpButtonText: { color: "#fff", fontWeight: "900" }, returnWopt: { minHeight: 48, marginTop: 12, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: "#ebe7dd" }, returnWoptText: { color: "#53645e", fontSize: 10, fontWeight: "900" },
  disabled: { opacity: .35 }
});
