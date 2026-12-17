"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { searchWholeQuran, sharedPageAyahs, type Pickthall, type QuranCorpus, type QuranIndex, type SharedPage } from "./quranWebSearch";

type Chapter = {
  id: number;
  name_simple: string;
  name_arabic: string;
  translated_name?: { name?: string };
  verses_count: number;
  pages?: number[];
};

type QuranWord = {
  id?: number;
  position?: number;
  text_uthmani?: string;
  text?: string;
  transliteration?: { text?: string };
  translation?: { text?: string };
  audio_url?: string;
};

type Translation = { id?: number; text?: string; resource_name?: string };

type Verse = {
  id: number;
  verse_number: number;
  verse_key: string;
  text_uthmani?: string;
  page_number?: number;
  juz_number?: number;
  words?: QuranWord[];
  translations?: Translation[];
};

type AudioFile = { verse_key?: string; url?: string; audio_url?: string };
type Reciter = { id: number; reciter_name: string; style?: string };
type SearchSummary = ReturnType<typeof searchWholeQuran>;
type ReadingLayout = "mushaf" | "surah";
const QURAN_ASSETS = "/quran-assets";
const SEARCH_BATCH = 30;
let corpusPromise: Promise<QuranCorpus> | undefined;
let englishPromise: Promise<Pickthall> | undefined;
async function asset<T>(name: string): Promise<T> {
  const response = await fetch(`${QURAN_ASSETS}/${name}.json`);
  if (!response.ok) throw new Error("Qur’an data unavailable");
  return response.json();
}
function loadCorpus() {
  return corpusPromise ??= asset<QuranCorpus>("tanzil-uthmani").then(data => {
    if (data.ayahs?.length !== 6236) throw new Error("Incomplete Arabic corpus");
    return data;
  }).catch(error => { corpusPromise = undefined; throw error; });
}
function loadEnglish() {
  return englishPromise ??= asset<Pickthall>("pickthall-en").then(data => {
    if (Object.keys(data.verses ?? {}).length !== 6236) throw new Error("Incomplete English corpus");
    return data;
  }).catch(error => { englishPromise = undefined; throw error; });
}
type LastRead = { chapterId: number; verseKey: string; page?: number; word?: number; savedAt: number };
type Bookmark = LastRead & { label: string };

type ReaderSettings = {
  showTranslation: boolean;
  showTransliteration: boolean;
  fontSize: number;
  lineHeight: number;
  theme: "paper" | "night" | "sepia";
};

type CoachResult = { score: number; matched: number; total: number; missed: string[]; heard: string } | null;

const API = "https://api.quran.com/api/v4";
const AUDIO_CDN = "https://verses.quran.com/";
const DEFAULT_RECITER = 7;
const STORAGE = {
  last: "wopt-quran-last-read",
  bookmarks: "wopt-quran-bookmarks",
  settings: "wopt-quran-reader-settings",
  memorized: "wopt-quran-memorize-selection",
  readingLayout: "hassoun:quran:web-reading-layout:v1",
};

function stripHtml(value = "") {
  return value.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}

function arabicNumber(value: number) {
  return String(value).replace(/\d/g, (digit) => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]);
}

function normalizeArabic(value: string) {
  return value
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\u0621-\u063A\u0641-\u064A\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compareRecitation(target: string, heard: string): CoachResult {
  const expected = normalizeArabic(target).split(" ").filter(Boolean);
  const spoken = normalizeArabic(heard).split(" ").filter(Boolean);
  if (!expected.length) return null;
  let cursor = 0;
  let matched = 0;
  const missed: string[] = [];
  for (const word of expected) {
    let found = -1;
    for (let i = cursor; i < Math.min(spoken.length, cursor + 5); i += 1) {
      if (spoken[i] === word) { found = i; break; }
    }
    if (found >= 0) {
      matched += 1;
      cursor = found + 1;
    } else {
      missed.push(word);
    }
  }
  return {
    score: Math.round((matched / expected.length) * 100),
    matched,
    total: expected.length,
    missed: missed.slice(0, 16),
    heard,
  };
}

function safeJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const value = window.localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

function verseText(verse: Verse) {
  if (verse.words?.length) {
    return verse.words.map((word) => word.text_uthmani || word.text || "").filter(Boolean).join(" ");
  }
  return verse.text_uthmani || "";
}

function verseTransliteration(verse: Verse) {
  if (!verse.words?.length) return "";
  return verse.words.map((word) => word.transliteration?.text || "").filter(Boolean).join(" ");
}

function audioUrl(file?: AudioFile) {
  const raw = file?.url || file?.audio_url;
  if (!raw) return null;
  if (/^https?:\/\//.test(raw)) return raw;
  return `${AUDIO_CDN}${raw.replace(/^\/+/, "")}`;
}

export default function QuranPage() {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapterId, setChapterId] = useState(1);
  const [verses, setVerses] = useState<Verse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [searchSummary, setSearchSummary] = useState<SearchSummary | null>(null);
  const [searchError, setSearchError] = useState("");
  const [shown, setShown] = useState(SEARCH_BATCH);
  const [readingLayout, setReadingLayout] = useState<ReadingLayout>("mushaf");
  const [quranIndex, setQuranIndex] = useState<QuranIndex | null>(null);
  const [sharedPicker, setSharedPicker] = useState<number | null>(null);
  const [sharedRead, setSharedRead] = useState<SharedPage | null>(null);
  const [sharedSegments, setSharedSegments] = useState<ReturnType<typeof sharedPageAyahs> | null>(null);
  const [sharedError, setSharedError] = useState(false);
  const searchRequest = useRef(0);
  const pendingAyah = useRef<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [reciters, setReciters] = useState<Reciter[]>([]);
  const [reciterId, setReciterId] = useState(DEFAULT_RECITER);
  const [audioFiles, setAudioFiles] = useState<AudioFile[]>([]);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [repeatCount, setRepeatCount] = useState(1);
  const [settings, setSettings] = useState<ReaderSettings>({ showTranslation: false, showTransliteration: false, fontSize: 42, lineHeight: 2.05, theme: "paper" });
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [lastRead, setLastRead] = useState<LastRead | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [memorizeOpen, setMemorizeOpen] = useState(false);
  const [memorizeStep, setMemorizeStep] = useState<"read" | "first" | "hidden">("read");
  const [coachListening, setCoachListening] = useState(false);
  const [coachResult, setCoachResult] = useState<CoachResult>(null);
  const [drawer, setDrawer] = useState<"surahs" | "bookmarks" | "settings" | null>(null);
  const [selectedVerse, setSelectedVerse] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const repeatRef = useRef(0);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const chapter = chapters.find((item) => item.id === chapterId);
  const selectedVerses = useMemo(() => verses.filter((verse) => selectedKeys.includes(verse.verse_key)), [verses, selectedKeys]);
  const focusVerses = selectedVerses.length ? selectedVerses : verses.slice(0, Math.min(3, verses.length));
  const focusArabic = useMemo(() => focusVerses.map(verseText).join(" "), [focusVerses]);

  useEffect(() => {
    setSettings(safeJson(STORAGE.settings, settings));
    setBookmarks(safeJson(STORAGE.bookmarks, [] as Bookmark[]));
    const savedLayout = safeJson<ReadingLayout>(STORAGE.readingLayout, "mushaf");
    if (savedLayout === "surah") setReadingLayout(savedLayout);
    const savedLast = safeJson<LastRead | null>(STORAGE.last, null);
    setLastRead(savedLast);
    if (savedLast?.chapterId) setChapterId(savedLast.chapterId);
    setSelectedKeys(safeJson(STORAGE.memorized, [] as string[]));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    window.localStorage.setItem(STORAGE.settings, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE.bookmarks, JSON.stringify(bookmarks));
  }, [bookmarks]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE.memorized, JSON.stringify(selectedKeys));
  }, [selectedKeys]);

  useEffect(() => {
    let active = true;
    void asset<QuranIndex>("shared-index").then(data => { if (active) setQuranIndex(data); }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!sharedRead) return;
    let active = true;
    void loadCorpus().then(data => { if (active) setSharedSegments(sharedPageAyahs(data, sharedRead)); }).catch(() => { if (active) setSharedError(true); });
    return () => { active = false; };
  }, [sharedRead]);

  useEffect(() => {
    Promise.all([
      fetch(`${API}/chapters?language=en`).then((r) => r.json()),
      fetch(`${API}/resources/recitations?language=en`).then((r) => r.json()),
    ]).then(([chapterData, reciterData]) => {
      setChapters(chapterData.chapters || []);
      setReciters(reciterData.recitations || []);
    }).catch(() => setError("Unable to load Qur’an resources right now."));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setAudioFiles([]);
    setPlayingKey(null);
    const url = `${API}/verses/by_chapter/${chapterId}?language=en&words=true&translations=131&fields=text_uthmani,page_number,juz_number&word_fields=text_uthmani,translation,transliteration,audio&per_page=300`;
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error("reader");
        return r.json();
      })
      .then((data) => {
        if (cancelled) return;
        setVerses(data.verses || []);
        setLoading(false);
        window.setTimeout(() => {
          const saved = safeJson<LastRead | null>(STORAGE.last, null);
          if (cancelled) return;
          const requested = pendingAyah.current?.startsWith(`${chapterId}:`) ? pendingAyah.current : null;
          const target = requested || (saved?.chapterId === chapterId ? saved.verseKey : `${chapterId}:1`);
          document.getElementById(`ayah-${target.replace(":", "-")}`)?.scrollIntoView({ block: "center" });
          if (requested) pendingAyah.current = null;
        }, 250);
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
          setError("The Qur’an text service could not be reached. Your saved reading position and bookmarks are still safe.");
        }
      });
    return () => { cancelled = true; };
  }, [chapterId]);

  useEffect(() => {
    observerRef.current?.disconnect();
    if (!verses.length) return;
    observerRef.current = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const key = visible.target.getAttribute("data-verse-key");
      const page = Number(visible.target.getAttribute("data-page") || 0) || undefined;
      if (!key) return;
      const state: LastRead = { chapterId, verseKey: key, page, savedAt: Date.now() };
      setLastRead(state);
      window.localStorage.setItem(STORAGE.last, JSON.stringify(state));
    }, { threshold: [0.45, 0.7] });
    document.querySelectorAll("[data-verse-key]").forEach((element) => observerRef.current?.observe(element));
    return () => observerRef.current?.disconnect();
  }, [verses, chapterId]);

  const loadAudio = async () => {
    if (audioFiles.length) return audioFiles;
    const response = await fetch(`${API}/recitations/${reciterId}/by_chapter/${chapterId}?per_page=300&segments=true`);
    if (!response.ok) throw new Error("audio");
    const data = await response.json();
    const files = data.audio_files || data.audio_file ? (data.audio_files || [data.audio_file]) : [];
    setAudioFiles(files);
    return files as AudioFile[];
  };

  const playVerse = async (key: string, repeats = repeatCount) => {
    try {
      const files = await loadAudio();
      const file = files.find((item) => item.verse_key === key) || files[Number(key.split(":")[1]) - 1];
      const src = audioUrl(file);
      if (!src) throw new Error("audio");
      if (!audioRef.current) audioRef.current = new Audio();
      audioRef.current.pause();
      audioRef.current.src = src;
      repeatRef.current = Math.max(1, repeats);
      setPlayingKey(key);
      audioRef.current.onended = () => {
        repeatRef.current -= 1;
        if (repeatRef.current > 0 && audioRef.current) {
          audioRef.current.currentTime = 0;
          void audioRef.current.play();
        } else {
          setPlayingKey(null);
        }
      };
      await audioRef.current.play();
    } catch {
      setError("Audio is temporarily unavailable for this reciter. Try another reciter.");
    }
  };

  const playSelection = async () => {
    if (!focusVerses.length) return;
    let index = 0;
    const files = await loadAudio().catch(() => [] as AudioFile[]);
    if (!files.length) return;
    if (!audioRef.current) audioRef.current = new Audio();
    const playNext = () => {
      const verse = focusVerses[index];
      if (!verse) { setPlayingKey(null); return; }
      const file = files.find((item) => item.verse_key === verse.verse_key) || files[verse.verse_number - 1];
      const src = audioUrl(file);
      if (!src) { index += 1; playNext(); return; }
      setPlayingKey(verse.verse_key);
      audioRef.current!.src = src;
      audioRef.current!.onended = () => { index += 1; playNext(); };
      void audioRef.current!.play();
    };
    playNext();
  };

  const stopAudio = () => {
    audioRef.current?.pause();
    if (audioRef.current) audioRef.current.currentTime = 0;
    setPlayingKey(null);
  };

  function changeReadingLayout(layout: ReadingLayout) {
    setReadingLayout(layout);
    try { window.localStorage.setItem(STORAGE.readingLayout, JSON.stringify(layout)); } catch {}
  }

  function openAyah(key: string) {
    const target = Number(key.split(":")[0]);
    setDrawer(null);
    setSharedPicker(null);
    setSharedRead(null);
    if (target !== chapterId || loading) {
      pendingAyah.current = key;
      setChapterId(target);
    } else {
      requestAnimationFrame(() => document.getElementById(`ayah-${key.replace(":", "-")}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
    }
  }

  function openSharedPage(page: SharedPage) {
    changeReadingLayout("mushaf");
    setDrawer(null);
    setSharedPicker(null);
    setSharedSegments(null);
    setSharedError(false);
    setSharedRead(page);
  }

  const performSearch = async () => {
    const query = search.trim();
    if (!query) return;
    const request = ++searchRequest.current;
    setSearching(true);
    setSearchSummary(null);
    setSearchError("");
    setShown(SEARCH_BATCH);
    try {
      const [corpus, english] = await Promise.all([loadCorpus(), loadEnglish()]);
      if (request === searchRequest.current) setSearchSummary(searchWholeQuran(query, corpus, english));
    } catch {
      if (request === searchRequest.current) setSearchError("The full Qur’an search index could not load. Try again when connected.");
    } finally {
      if (request === searchRequest.current) setSearching(false);
    }
  };

  const clearSearch = () => {
    searchRequest.current++;
    setSearchSummary(null);
    setSearchError("");
    setSearching(false);
  };

  const toggleSelection = (key: string) => {
    if (!selectionMode) {
      setSelectedVerse(key);
      return;
    }
    setSelectedKeys((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key].sort((a, b) => Number(a.split(":")[1]) - Number(b.split(":")[1])));
  };

  const saveBookmark = (verse: Verse, word?: number) => {
    const item: Bookmark = {
      chapterId,
      verseKey: verse.verse_key,
      page: verse.page_number,
      word,
      savedAt: Date.now(),
      label: `${chapter?.name_simple || "Surah"} ${verse.verse_key}`,
    };
    setBookmarks((current) => [item, ...current.filter((bookmark) => bookmark.verseKey !== item.verseKey)].slice(0, 100));
  };

  const updateExactPosition = (verse: Verse, word: number) => {
    const state: LastRead = { chapterId, verseKey: verse.verse_key, page: verse.page_number, word, savedAt: Date.now() };
    setLastRead(state);
    window.localStorage.setItem(STORAGE.last, JSON.stringify(state));
  };

  const resumeReading = () => {
    if (!lastRead) return;
    if (lastRead.chapterId !== chapterId) setChapterId(lastRead.chapterId);
    window.setTimeout(() => {
      const target = document.getElementById(`ayah-${lastRead.verseKey.replace(":", "-")}`);
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (lastRead.word) target?.querySelector(`[data-word-position="${lastRead.word}"]`)?.classList.add("resume-word-flash");
    }, lastRead.chapterId === chapterId ? 50 : 850);
  };

  const startCoach = () => {
    const Recognition = (window as typeof window & { webkitSpeechRecognition?: new () => any; SpeechRecognition?: new () => any }).SpeechRecognition
      || (window as typeof window & { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
    if (!Recognition) {
      setError("Recitation listening is not supported by this browser. Chrome on Android is recommended.");
      return;
    }
    const recognition = new Recognition();
    recognition.lang = "ar-SA";
    recognition.interimResults = true;
    recognition.continuous = true;
    let finalText = "";
    recognition.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const text = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) finalText += ` ${text}`;
        else interim += ` ${text}`;
      }
      setCoachResult(compareRecitation(focusArabic, `${finalText} ${interim}`));
    };
    recognition.onerror = () => setCoachListening(false);
    recognition.onend = () => setCoachListening(false);
    setCoachResult(null);
    setCoachListening(true);
    recognition.start();
    (window as typeof window & { __woptRecognition?: any }).__woptRecognition = recognition;
  };

  const stopCoach = () => {
    (window as typeof window & { __woptRecognition?: any }).__woptRecognition?.stop?.();
    setCoachListening(false);
  };

  const currentTranslation = selectedVerse ? verses.find((verse) => verse.verse_key === selectedVerse) : null;

  return (
    <main className={`quran-app quran-theme-${settings.theme}`}>
      <style id="hassoun-responsive-quran-index">{`/* Fullscreen index only. Keep the reader and shared-page dialog independent. */
.wopt-qindex.open .wopt-qindex-shell{box-sizing:border-box;width:min(1720px,calc(100% - 64px))!important;max-width:none!important}
.wopt-qindex.open .wopt-qindex-filter{width:100%;font-size:16px!important}
.wopt-qindex.open .wopt-qindex-surahs{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;align-items:stretch;overflow:visible;background:transparent;border:0;box-shadow:none!important}
.wopt-qindex.open .wopt-qindex-row{display:grid;grid-template-columns:minmax(0,1fr) 74px;align-items:center;min-width:0;gap:5px;padding-inline-end:9px;border:1px solid #d9e6de;background:#fff;border-radius:16px;box-sizing:border-box}
.wopt-qindex.open .wopt-qindex-surah{grid-template-columns:35px minmax(0,1fr) minmax(59px,auto)!important;gap:10px!important;min-height:86px!important;width:100%;min-width:0;padding:12px 0 12px 12px!important;background:transparent!important;border-radius:15px;font-family:inherit;cursor:pointer}
.wopt-qindex.open .wopt-qindex-surah>span{min-width:0}
.wopt-qindex.open .wopt-qindex-surah>span:nth-child(2){overflow-wrap:anywhere}
.wopt-qindex.open .wopt-qindex-surah strong{font-size:clamp(17px,1.18vw,20px)!important;line-height:1.15}
.wopt-qindex.open .wopt-qindex-num{display:grid;place-items:center;min-height:31px;padding:2px;border-radius:9px;color:#265848;background:#eef6f0;font-size:13px!important;font-weight:750}
.wopt-qindex.open .wopt-qindex-meta{display:block;font-size:13px!important;line-height:1.35;color:#476359;margin-top:4px!important}
.wopt-qindex.open .wopt-qindex-ar{font-size:clamp(23px,1.63vw,29px)!important;line-height:1.15;padding:0!important;text-align:right;white-space:normal;overflow-wrap:normal}
.wopt-qindex.open .wopt-qindex-shared{margin:0;min-height:44px;width:100%;padding:6px 2px;border-radius:10px;font-size:12px;font-family:inherit;cursor:pointer}
.wopt-qindex.open .wopt-qindex-row:hover{border-color:#a5c7b7;background:#f9fcfa}
.wopt-qindex.open :is(.wopt-qindex-surah,.wopt-qindex-shared):focus-visible{outline:2px solid #16664f;outline-offset:2px}
.wopt-qindex.open .wopt-qindex-surahs>.wopt-qindex-empty{grid-column:1 / -1}
@media(min-width:860px){.wopt-qindex.open .wopt-qindex-surahs{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.wopt-qindex.open .wopt-qindex-row{grid-template-columns:minmax(0,1fr) 84px;gap:8px;padding-inline-end:11px}}
@media(min-width:1450px){.wopt-qindex.open .wopt-qindex-surahs{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:650px){
 .wopt-qindex.open .wopt-qindex-shell{width:100%!important;padding-inline:12px!important}
 .wopt-qindex.open .wopt-qindex-surah{grid-template-columns:27px minmax(0,1fr) minmax(38px,auto)!important;min-height:77px!important;gap:6px!important;padding:10px 0 10px 6px!important}
 .wopt-qindex.open .wopt-qindex-row{grid-template-columns:minmax(0,1fr) 62px;gap:4px;padding-inline-end:6px;border-radius:12px}
 .wopt-qindex.open .wopt-qindex-surah strong{font-size:16px!important}
 .wopt-qindex.open .wopt-qindex-meta{font-size:12px!important}
 .wopt-qindex.open .wopt-qindex-ar{font-size:22px!important}
 .wopt-qindex.open .wopt-qindex-shared{font-size:11px}
}
@media(max-width:350px){.wopt-qindex.open .wopt-qindex-surah{grid-template-columns:24px minmax(0,1fr) minmax(33px,auto)!important;gap:5px!important}.wopt-qindex.open .wopt-qindex-row{grid-template-columns:minmax(0,1fr) 57px}.wopt-qindex.open .wopt-qindex-ar{font-size:20px!important}}
`}</style>
      <style>{`.quran-app .hassoun-surah-row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:6px}.quran-app .surah-list .hassoun-surah-row>button:first-child{width:100%;min-width:0}.quran-app .surah-list .hassoun-surah-row>.hassoun-shared-chip{display:flex !important;align-items:center;gap:4px;min-height:44px;width:auto;padding:5px 7px;font-size:.75rem;text-align:center}.quran-app .hassoun-shared-sheet{max-height:85dvh;overflow-y:auto}.quran-app .hassoun-shared-choices{display:grid;gap:8px;margin:8px 0}.quran-app .hassoun-shared-choices button{min-height:44px}.quran-app .hassoun-shared-text{margin:1em 0;text-align:right}.quran-app .hassoun-shared-text p{line-height:2.2;font-size:clamp(1.35rem,4vw,2.15rem);margin:.4em 0;overflow-wrap:anywhere}`}</style>
      <header className="quran-topbar">
        <a className="quran-brand" href="/" aria-label="Back to prayer times"><span>و</span><div><strong>Windsor Qur’an</strong><small>Read · Listen · Memorize</small></div></a>
        <div className="quran-top-actions">
          <button type="button" onClick={() => setDrawer("surahs")}>Surahs</button>
          <button type="button" onClick={() => setDrawer("bookmarks")}>Bookmarks</button>
          <button type="button" onClick={() => setDrawer("settings")}>Aa</button>
        </div>
      </header>

      <section className="quran-command-zone">
        <div className="quran-heading-block">
          <p className="quran-kicker">THE HOLY QUR’AN</p>
          <h1>{chapter?.name_arabic || "القرآن الكريم"}</h1>
          <div className="quran-title-line"><strong>{chapter?.name_simple || "Qur’an"}</strong><span>{chapter?.translated_name?.name || ""}</span></div>
          {chapter && <p>{chapter.verses_count} verses{chapter.pages?.length ? ` · pages ${chapter.pages[0]}–${chapter.pages[chapter.pages.length - 1]}` : ""}</p>}
        </div>

        <div className="quran-search-wrap">
          <form className="quran-search-box" onSubmit={event => { event.preventDefault(); void performSearch(); }}>
            <span aria-hidden="true">⌕</span>
            <input type="search" aria-label="Search Qur’an in Arabic or English" value={search} onChange={event => { setSearch(event.target.value); clearSearch(); }} dir="auto" placeholder="Search Arabic or English…" />
            <button type="submit" disabled={searching || !search.trim()}>{searching ? "Searching…" : "Search"}</button>
          </form>
          {searchError && <p role="status">{searchError}</p>}
          {searchSummary && (
            <div className="quran-search-results">
              <div className="search-results-head"><strong role="status">{searchSummary.occurrences.toLocaleString()} {searchSummary.occurrences === 1 ? "occurrence" : "occurrences"} in {searchSummary.verses.length.toLocaleString()} {searchSummary.verses.length === 1 ? "verse" : "verses"}</strong><button type="button" onClick={clearSearch}>Close</button></div>
              <p style={{padding:"0 12px",margin:"4px 0 9px",fontSize:"0.8em"}}>{searchSummary.arabic ? "Tanzil Arabic text, without diacritics. Word forms are counted as written, not by root." : "English wording in the Pickthall translation, not Arabic word counts."}{searchSummary.related.length ? " Includes related wording: " + searchSummary.related.join(", ") + "." : ""} Meanings below are from <a href="https://www.gutenberg.org/ebooks/16955" target="_blank" rel="noreferrer">Pickthall</a>. Arabic: <a href="https://tanzil.net" target="_blank" rel="noreferrer">Tanzil</a>.</p>
              {!searchSummary.verses.length && <p style={{padding:"0 12px"}}>No matching verses. Try a different spelling or phrase.</p>}
              {searchSummary.verses.slice(0, shown).map(({ verse, key, occurrences, meaning }) => (
                <button className="quran-search-result" type="button" key={key} onClick={() => { clearSearch(); setSearch(""); openAyah(key); }}>
                  <span>{key}</span>
                  <div><p dir="rtl" lang="ar">{verse.text}</p><small>{meaning}</small>{occurrences > 1 && <small style={{display:"block"}}>{occurrences} matches in this verse</small>}</div>
                </button>
              ))}
              {shown < searchSummary.verses.length && <button type="button" style={{margin:"8px 12px"}} onClick={() => setShown(value => value + SEARCH_BATCH)}>Show more verses ({Math.min(shown, searchSummary.verses.length)} of {searchSummary.verses.length})</button>}
            </div>
          )}
        </div>

        {lastRead && (
          <button className="continue-card" type="button" onClick={resumeReading}>
            <span>Continue reading</span>
            <strong>{chapters.find((item) => item.id === lastRead.chapterId)?.name_simple || `Surah ${lastRead.chapterId}`} · {lastRead.verseKey}{lastRead.word ? ` · word ${lastRead.word}` : ""}</strong>
            <b>→</b>
          </button>
        )}
      </section>

      <section className="quran-reader-toolbar" aria-label="Qur’an reader tools">
        <div className="toolbar-group">
          <button className={settings.showTranslation ? "active" : ""} type="button" onClick={() => setSettings((value) => ({ ...value, showTranslation: !value.showTranslation }))}>Translation</button>
          <button className={settings.showTransliteration ? "active" : ""} type="button" onClick={() => setSettings((value) => ({ ...value, showTransliteration: !value.showTransliteration }))}>Transliteration</button>
          <button className={selectionMode ? "active" : ""} type="button" onClick={() => setSelectionMode((value) => !value)}>{selectionMode ? "Selecting…" : "Select ayat"}</button>
        </div>
        <div className="toolbar-group audio-tools">
          <select value={reciterId} onChange={(event) => { stopAudio(); setReciterId(Number(event.target.value)); setAudioFiles([]); }} aria-label="Choose reciter">
            {(reciters.length ? reciters : [{ id: 7, reciter_name: "Mishary Rashid Alafasy" }, { id: 3, reciter_name: "Abdur-Rahman as-Sudais" }, { id: 1, reciter_name: "AbdulBaset AbdulSamad" }]).map((reciter) => <option key={reciter.id} value={reciter.id}>{reciter.reciter_name}{reciter.style ? ` · ${reciter.style}` : ""}</option>)}
          </select>
          <button type="button" onClick={playingKey ? stopAudio : () => verses[0] && void playVerse(verses[0].verse_key)}>{playingKey ? "■ Stop" : "▶ Listen"}</button>
        </div>
        <button className="memorize-launch" type="button" onClick={() => setMemorizeOpen(true)}>✦ Memorize {selectedKeys.length ? `(${selectedKeys.length})` : ""}</button>
      </section>

      {error && <div className="quran-status-message">{error}<button type="button" onClick={() => setError("")}>×</button></div>}

      <section className="mushaf-shell">
        <div className="mushaf-page-head"><span>{chapter?.name_simple}</span><span>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</span><span>{chapter?.name_arabic}</span></div>
        {loading ? (
          <div className="quran-loading"><div /><p>Loading verified Qur’an text…</p></div>
        ) : (
          <div className="mushaf-text" dir="rtl" style={{ fontSize: `${settings.fontSize}px`, lineHeight: settings.lineHeight }}>
            {verses.map((verse) => {
              const selected = selectedKeys.includes(verse.verse_key);
              const words = verse.words?.length ? verse.words : verseText(verse).split(/\s+/).map((text, index) => ({ position: index + 1, text_uthmani: text }));
              return (
                <span
                  className={`mushaf-ayah ${selected ? "selected" : ""} ${playingKey === verse.verse_key ? "playing" : ""}`}
                  key={verse.verse_key}
                  id={`ayah-${verse.verse_key.replace(":", "-")}`}
                  data-verse-key={verse.verse_key}
                  data-page={verse.page_number || ""}
                  onClick={() => toggleSelection(verse.verse_key)}
                >
                  {words.map((word, index) => (
                    <button
                      className="quran-word"
                      type="button"
                      key={`${verse.verse_key}-${word.position || index}`}
                      data-word-position={word.position || index + 1}
                      onClick={(event) => { event.stopPropagation(); updateExactPosition(verse, word.position || index + 1); if (!selectionMode) setSelectedVerse(verse.verse_key); }}
                      title={word.translation?.text || word.transliteration?.text || ""}
                    >{word.text_uthmani || word.text}</button>
                  ))}
                  <button className="ayah-marker" type="button" onClick={(event) => { event.stopPropagation(); setSelectedVerse(verse.verse_key); }} aria-label={`Verse ${verse.verse_number}`}>۝{arabicNumber(verse.verse_number)}</button>{" "}
                  {settings.showTransliteration && <span className="inline-transliteration" dir="ltr">{verseTransliteration(verse)}</span>}
                  {settings.showTranslation && <span className="inline-translation" dir="ltr">{stripHtml(verse.translations?.[0]?.text || "")}</span>}
                </span>
              );
            })}
          </div>
        )}
        <div className="mushaf-page-foot"><span>Juz {verses[0]?.juz_number || "—"}</span><span>{lastRead?.page ? `Page ${lastRead.page}` : "Hassoun Qur’an Reader"}</span></div>
      </section>

      {selectedVerse && currentTranslation && (
        <aside className="verse-action-dock">
          <div><strong>{currentTranslation.verse_key}</strong><span>Verse tools</span></div>
          <button type="button" onClick={() => void playVerse(currentTranslation.verse_key)}>▶ Play</button>
          <button type="button" onClick={() => saveBookmark(currentTranslation)}>☆ Save</button>
          <button type="button" onClick={() => { setSelectedKeys([currentTranslation.verse_key]); setMemorizeOpen(true); }}>✦ Memorize</button>
          <button type="button" onClick={() => navigator.clipboard.writeText(`${verseText(currentTranslation)}\n${stripHtml(currentTranslation.translations?.[0]?.text || "")}\n${currentTranslation.verse_key}`)}>Copy</button>
          <button className="dock-close" type="button" onClick={() => setSelectedVerse(null)}>×</button>
        </aside>
      )}

      <nav className="quran-mobile-nav" aria-label="Primary navigation">
        <a href="/"><span>◷</span>Today</a>
        <a className="active" href="/quran"><span>۞</span>Qur’an</a>
        <a href="/?open=alerts"><span>◔</span>Alerts</a>
        <a href="/?open=settings"><span>⚙</span>Settings</a>
      </nav>

      {drawer && (
        <div className="quran-drawer-backdrop" onMouseDown={() => setDrawer(null)}>
          <aside className="quran-drawer" onMouseDown={(event) => event.stopPropagation()}>
            <div className="quran-drawer-head"><div><p>QUR’AN</p><h2>{drawer === "surahs" ? "Choose a Surah" : drawer === "bookmarks" ? "Saved places" : "Reading Layout"}</h2></div><button type="button" onClick={() => setDrawer(null)}>×</button></div>
            {drawer === "surahs" && <div className="surah-list">{(chapters.length ? chapters : (quranIndex?.surahs || []).map(item => ({id:item.number,name_simple:item.nameTransliterated,name_arabic:item.nameArabic,translated_name:{name:item.nameEnglish},verses_count:item.ayahCount}))).map(item => {
              const shared = quranIndex?.shared[item.id] || [];
              return <div className="hassoun-surah-row" key={item.id}>
                <button className={item.id === chapterId ? "current" : ""} type="button" onClick={() => { setChapterId(item.id); setDrawer(null); window.scrollTo({top:0, behavior:"smooth"}); }}><span>{item.id}</span><div><strong>{item.name_simple}</strong><small>{item.translated_name?.name} · {item.verses_count} ayat</small></div><b>{item.name_arabic}</b></button>
                {!!shared.length && <button className="hassoun-shared-chip" type="button" aria-label={`Shared Mushaf pages for ${item.name_simple}`} onClick={() => { setDrawer(null); setSharedPicker(item.id); }}><span aria-hidden="true">▤</span>{shared.length === 1 ? `Shared · ${shared[0].page}` : `Shared · ${shared.length} pages`}</button>}
              </div>;
            })}</div>}
            {drawer === "bookmarks" && <div className="bookmark-list">{bookmarks.length ? bookmarks.map((bookmark) => <button type="button" key={`${bookmark.verseKey}-${bookmark.savedAt}`} onClick={() => { setChapterId(bookmark.chapterId); setDrawer(null); window.setTimeout(() => document.getElementById(`ayah-${bookmark.verseKey.replace(":", "-")}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 800); }}><div><strong>{bookmark.label}</strong><small>{bookmark.page ? `Page ${bookmark.page}` : "Saved verse"}{bookmark.word ? ` · word ${bookmark.word}` : ""}</small></div><span>→</span></button>) : <div className="empty-state">Tap a verse, then choose <b>Save</b>. Your bookmarks stay on this device.</div>}</div>}
            {drawer === "settings" && <div className="reader-settings">
              <label>Shared pages<select value={readingLayout} onChange={event => changeReadingLayout(event.target.value === "surah" ? "surah" : "mushaf")}><option value="mushaf">Original Mushaf</option><option value="surah">One Surah at a time</option></select></label>
              <p>For pages shared by multiple Surahs, open the page together or jump directly to just the Surah you want using the Shared button in the index.</p>
              <label><span>Arabic size <b>{settings.fontSize}px</b></span><input type="range" min="28" max="64" value={settings.fontSize} onChange={(event) => setSettings((value) => ({ ...value, fontSize: Number(event.target.value) }))} /></label>
              <label><span>Line spacing <b>{settings.lineHeight.toFixed(1)}</b></span><input type="range" min="1.5" max="2.8" step="0.1" value={settings.lineHeight} onChange={(event) => setSettings((value) => ({ ...value, lineHeight: Number(event.target.value) }))} /></label>
              <div className="theme-buttons"><button className={settings.theme === "paper" ? "active" : ""} onClick={() => setSettings((value) => ({ ...value, theme: "paper" }))}>Paper</button><button className={settings.theme === "sepia" ? "active" : ""} onClick={() => setSettings((value) => ({ ...value, theme: "sepia" }))}>Sepia</button><button className={settings.theme === "night" ? "active" : ""} onClick={() => setSettings((value) => ({ ...value, theme: "night" }))}>Night</button></div>
              <div className="setting-switch"><div><strong>Translation</strong><small>Show English verse meaning beneath each ayah.</small></div><button className={settings.showTranslation ? "on" : ""} onClick={() => setSettings((value) => ({ ...value, showTranslation: !value.showTranslation }))}><span /></button></div>
              <div className="setting-switch"><div><strong>English-letter Arabic</strong><small>Show transliteration from the verified word data.</small></div><button className={settings.showTransliteration ? "on" : ""} onClick={() => setSettings((value) => ({ ...value, showTransliteration: !value.showTransliteration }))}><span /></button></div>
            </div>}
          </aside>
        </div>
      )}

      {(sharedPicker !== null || sharedRead) && <div className="quran-drawer-backdrop" onMouseDown={() => { setSharedPicker(null); setSharedRead(null); }}>
        <aside role="dialog" aria-modal="true" aria-label={sharedRead ? `Mushaf page ${sharedRead.page}` : "Shared Mushaf pages"} className="quran-drawer hassoun-shared-sheet" onMouseDown={event => event.stopPropagation()}>
          <div className="quran-drawer-head"><div><p>READING LAYOUT</p><h2>{sharedRead ? `Mushaf page ${sharedRead.page}` : "Shared Mushaf pages"}</h2></div><button type="button" aria-label="Close shared pages" onClick={() => { setSharedPicker(null); setSharedRead(null); }}>×</button></div>
          {sharedPicker !== null && (quranIndex?.shared[sharedPicker] ?? []).map(page => {
            const original = <button key="mushaf" type="button" onClick={() => openSharedPage(page)}>Read the shared page</button>;
            const oneSurah = page.segments.map(segment => <button type="button" key={segment.surah} onClick={() => { changeReadingLayout("surah"); openAyah(`${segment.surah}:${segment.firstAyah}`); }}>{quranIndex?.surahs.find(surah => surah.number === segment.surah)?.nameTransliterated || `Surah ${segment.surah}`} · Read this Surah only</button>);
            return <section key={page.page}><h3>Page {page.page}</h3><p>{page.segments.map(segment => quranIndex?.surahs.find(surah => surah.number === segment.surah)?.nameTransliterated).filter(Boolean).join(" · ")}</p><div className="hassoun-shared-choices">{readingLayout === "mushaf" ? [original,...oneSurah] : [...oneSurah,original]}</div></section>;
          })}
          {sharedRead && (sharedError ? <p role="status">This page could not load. Close and try again.</p> : !sharedSegments ? <p role="status">Loading the shared Mushaf page…</p> : <div className="hassoun-shared-text" lang="ar" dir="rtl">
            {sharedSegments.map(segment => <section key={segment.surah}><h3>{quranIndex?.surahs.find(surah => surah.number === segment.surah)?.nameArabic}</h3><p>{segment.ayahs.map(verse => <span key={verse.ayah}>{verse.text} ۝{arabicNumber(verse.ayah)} </span>)}</p></section>)}
            <small lang="en" dir="ltr"><a href="https://tanzil.net" target="_blank" rel="noreferrer">Tanzil Quran Text (Uthmani)</a> · Original verse order, adapted for the website.</small>
          </div>)}
        </aside>
      </div>}

      {memorizeOpen && (
        <div className="memorize-overlay">
          <section className="memorize-workspace">
            <header><div><p>SMART STUDY</p><h2>Memorize & Recite</h2><span>{focusVerses.length} ayah{focusVerses.length === 1 ? "" : "s"} selected · {chapter?.name_simple}</span></div><button type="button" onClick={() => { stopCoach(); stopAudio(); setMemorizeOpen(false); }}>×</button></header>
            <div className="memorize-controls">
              <div className="memory-stage"><button className={memorizeStep === "read" ? "active" : ""} onClick={() => setMemorizeStep("read")}>Read</button><button className={memorizeStep === "first" ? "active" : ""} onClick={() => setMemorizeStep("first")}>First-word hints</button><button className={memorizeStep === "hidden" ? "active" : ""} onClick={() => setMemorizeStep("hidden")}>Recall</button></div>
              <div className="memory-audio"><select value={reciterId} onChange={(event) => { setReciterId(Number(event.target.value)); setAudioFiles([]); }}>{reciters.map((reciter) => <option key={reciter.id} value={reciter.id}>{reciter.reciter_name}</option>)}</select><select value={repeatCount} onChange={(event) => setRepeatCount(Number(event.target.value))}><option value="1">Play once</option><option value="2">Repeat ×2</option><option value="3">Repeat ×3</option><option value="5">Repeat ×5</option><option value="10">Repeat ×10</option></select><button onClick={() => void playSelection()}>▶ Play selection</button></div>
            </div>

            <div className={`memorize-text stage-${memorizeStep}`} dir="rtl">
              {focusVerses.map((verse) => {
                const words = verse.words?.length ? verse.words : verseText(verse).split(/\s+/).map((text, index) => ({ position: index + 1, text_uthmani: text }));
                return <div className={playingKey === verse.verse_key ? "playing" : ""} key={verse.verse_key}>
                  <p className="memory-arabic">
                    {memorizeStep === "hidden" ? <button className="reveal-ayah" type="button" onClick={(event) => event.currentTarget.classList.toggle("revealed")}>Tap to reveal {verse.verse_key}<span>{verseText(verse)} ۝{arabicNumber(verse.verse_number)}</span></button> : words.map((word, index) => <span className={memorizeStep === "first" && index > 0 ? "memory-hidden-word" : ""} key={index}>{word.text_uthmani || word.text} </span>)}
                    {memorizeStep !== "hidden" && <b>۝{arabicNumber(verse.verse_number)}</b>}
                  </p>
                  <p className="memory-transliteration" dir="ltr">{verseTransliteration(verse)}</p>
                  <p className="memory-translation" dir="ltr">{stripHtml(verse.translations?.[0]?.text || "")}</p>
                  <div className="memory-verse-actions"><button onClick={() => void playVerse(verse.verse_key, repeatCount)}>▶ Ayah</button><button onClick={() => saveBookmark(verse)}>☆ Save</button></div>
                </div>;
              })}
            </div>

            <section className="recitation-coach">
              <div className="coach-heading"><span>AI RECITATION COACH</span><h3>Recite the selected passage</h3><p>Uses Arabic speech recognition to compare the words and sequence you recite with the selected Qur’an text. It does not alter the Qur’an and is not a replacement for a qualified tajweed teacher.</p></div>
              <div className="coach-action-row"><button className={coachListening ? "recording" : ""} onClick={coachListening ? stopCoach : startCoach}>{coachListening ? "■ Stop listening" : "● Start reciting"}</button>{coachResult && <div className="coach-score"><strong>{coachResult.score}%</strong><span>{coachResult.matched} of {coachResult.total} words matched</span></div>}</div>
              {coachResult && <div className="coach-feedback"><div><strong>What the phone heard</strong><p dir="rtl">{coachResult.heard || "Listening…"}</p></div><div><strong>Words to review</strong><p dir="rtl">{coachResult.missed.length ? coachResult.missed.join(" · ") : "Excellent sequence match."}</p></div></div>}
            </section>
          </section>
        </div>
      )}
    </main>
  );
}
