import bundleJson from "./generated/quran-data.json";
import englishBundle from "./generated/quran-english-pickthall.json";

export type QuranLocale = "en" | "ar";

export type QuranAyah = {
  surah: number;
  ayah: number;
  text: string;
  searchText: string;
};

export type QuranSurah = {
  number: number;
  startIndex: number;
  ayahCount: number;
  revelationOrder: number;
  rukus: number;
  nameArabic: string;
  nameTransliterated: string;
  nameEnglish: string;
  revelationType: "Meccan" | "Medinan" | string;
};

export type QuranPage = { page: number; surah: number; ayah: number };
export type QuranJuz = { juz: number; surah: number; ayah: number };

export type QuranBundle = {
  source: {
    name: string;
    script: string;
    version: string;
    license: string;
    upstream: string;
    mirror: string;
    mirrorCommit: string;
    generatedAt: string | null;
    verifiedCounts: { surahs: number; ayahs: number; pages: number; juz: number };
  };
  surahs: QuranSurah[];
  pages: QuranPage[];
  juz: QuranJuz[];
  ayahs: QuranAyah[];
};

const bundle = bundleJson as QuranBundle;

const ayahsBySurah = new Map<number, QuranAyah[]>();
for (const ayah of bundle.ayahs) {
  const group = ayahsBySurah.get(ayah.surah) ?? [];
  group.push(ayah);
  ayahsBySurah.set(ayah.surah, group);
}

const surahByNumber = new Map(bundle.surahs.map((surah) => [surah.number, surah]));

export function quranReady() {
  return bundle.surahs.length === 114 && bundle.ayahs.length === 6236;
}

export function quranSource() {
  return bundle.source;
}

export function allSurahs() {
  return bundle.surahs;
}

export function allPages() {
  return bundle.pages;
}

export function allJuz() {
  return bundle.juz;
}

export function getSurah(number: number) {
  return surahByNumber.get(number);
}

export function getSurahAyahs(number: number) {
  return ayahsBySurah.get(number) ?? [];
}

export function getAyah(surah: number, ayah: number) {
  const info = surahByNumber.get(surah);
  if (!info) return undefined;
  return bundle.ayahs[info.startIndex + ayah - 1];
}

export function absoluteIndex(surah: number, ayah: number) {
  const info = surahByNumber.get(surah);
  if (!info) return -1;
  return info.startIndex + Math.max(0, ayah - 1);
}

function startAtOrBefore<T extends { surah: number; ayah: number }>(items: T[], surah: number, ayah: number) {
  const target = absoluteIndex(surah, ayah);
  if (target < 0 || !items.length) return undefined;
  let low = 0;
  let high = items.length - 1;
  let answer = items[0];
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const item = items[mid];
    if (!item) break;
    const itemIndex = absoluteIndex(item.surah, item.ayah);
    if (itemIndex <= target) {
      answer = item;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return answer;
}

export function pageForAyah(surah: number, ayah: number) {
  return startAtOrBefore(bundle.pages, surah, ayah)?.page;
}

export function juzForAyah(surah: number, ayah: number) {
  return startAtOrBefore(bundle.juz, surah, ayah)?.juz;
}

export type QuranSearchResult = {
  surah: QuranSurah;
  ayah?: QuranAyah;
  kind: "ayah" | "surah";
  englishText?: string;
};

function normalizeArabic(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/[ٱأإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ـ/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const englishVerses: Readonly<Record<string, string>> = englishBundle.verses;

export function quranEnglishSource() {
  return englishBundle.source;
}

function normalizeEnglish(value: string) {
  return value.toLowerCase()
    .replace(/\bflesh\s+of\s+(?:a\s+)?(?:swine|pigs?)\b/g, "pork")
    .replace(/\b(?:pigs?|swine(?:flesh)?)\b/g, "pork")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const englishSearch = new Map(Object.entries(englishVerses).map(([key, text]) => [key, normalizeEnglish(text)]));


export const quranMercyInsight = {
  root: "ر ح م",
  meaningEn: "Mercy or compassion. The precise meaning depends on the verse.",
  meaningAr: "رحمة أو رأفة. يتحدد المعنى الدقيق بحسب سياق الآية.",
  source: "https://corpus.quran.com/qurandictionary.jsp?q=rHm",
  related: [
    { surah: 85, ayah: 14, en: "Forgiveness", ar: "المغفرة" },
    { surah: 16, ayah: 90, en: "Kindness", ar: "الإحسان" },
  ],
} as const;

function exactArabicText(value: string) {
  // Preserve letters and attached prefixes. Ignore vowel marks, Qur’anic
  // annotations and elongation; treat initial waṣla as its plain alif.
  return value.normalize("NFC").replace(/ٱ/g, "ا").replace(/[\p{M}ـ]/gu, "");
}

function exactTokens(value: string, language: "ar" | "en") {
  return language === "ar"
    ? exactArabicText(value).match(/[\u0621-\u063A\u0641-\u064A]+/g) ?? []
    : value.toLowerCase().match(/[a-z]+(?:['’][a-z]+)*/g)?.map(word => word.replace(/’/g, "'")) ?? [];
}

const exactVerseTokens: Partial<Record<"ar" | "en", string[][]>> = {};

export function quranExactSearch(query: string) {
  const clean = query.trim();
  if (!clean || clean.length > 200 || /[\d٠-٩۰-۹]/.test(clean)) return null;
  const hasArabic = /\p{Script=Arabic}/u.test(clean);
  const hasEnglish = /[a-z]/i.test(clean);
  if (hasArabic === hasEnglish) return null;
  const language = hasArabic ? "ar" : "en";
  const words = exactTokens(clean, language);
  if (!words.length) return null;
  const verses = exactVerseTokens[language] ??= bundle.ayahs.map(ayah =>
    exactTokens(language === "ar" ? ayah.text : englishVerses[ayah.surah + ":" + ayah.ayah] ?? "", language));
  let occurrences = 0;
  const results: QuranSearchResult[] = [];
  verses.forEach((tokens, verseIndex) => {
    let hits = 0;
    for (let from = 0; from <= tokens.length - words.length; from += 1) {
      if (words.every((word, offset) => tokens[from + offset] === word)) hits += 1;
    }
    if (!hits) return;
    const ayah = bundle.ayahs[verseIndex];
    const surah = surahByNumber.get(ayah.surah);
    if (!surah) return;
    const englishText = englishVerses[ayah.surah + ":" + ayah.ayah];
    occurrences += hits;
    results.push({ surah, ayah, kind: "ayah", englishText });
  });
  const insight = words.length === 1 && ["mercy", "الرحمة", "رحمة"].includes(words[0]) ? quranMercyInsight : null;
  return { language, isPhrase: words.length > 1, occurrences, verseCount: results.length, results, insight };
}

export function searchQuran(query: string, limit = 60): QuranSearchResult[] {
  const clean = query.trim();
  if (!clean || !Number.isFinite(limit) || limit < 1) return [];
  limit = Math.floor(limit);
  const ref = clean.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15)).match(/^(\d{1,3})\s*:\s*(\d{1,3})$/);
  if (ref) {
    const [, s, a] = ref;
    const surah = getSurah(Number(s));
    const verse = Number(a);
    const ayah = surah && verse >= 1 && verse <= surah.ayahCount ? getAyah(surah.number, verse) : undefined;
    return surah && ayah ? [{ surah, ayah, kind: "ayah", englishText: englishVerses[`${surah.number}:${verse}`] }] : [];
  }
  const english = /^[a-z\d\s\p{P}]+$/iu.test(clean) && /[a-z]/i.test(clean) ? normalizeEnglish(clean) : "";
  const lower = clean.toLocaleLowerCase("en");
  const arabic = normalizeArabic(clean);
  const results: QuranSearchResult[] = [];

  for (const surah of bundle.surahs) {
    if (
      arabic && (surah.nameArabic.includes(clean) ||
      normalizeArabic(surah.nameArabic).includes(arabic) ||
      surah.nameTransliterated.toLocaleLowerCase("en").includes(lower) ||
      surah.nameEnglish.toLocaleLowerCase("en").includes(lower) ||
      String(surah.number) === clean)
    ) {
      results.push({ surah, kind: "surah" });
      if (results.length >= limit) return results;
    }
  }

  for (const ayah of bundle.ayahs) {
    const key = `${ayah.surah}:${ayah.ayah}`;
    const englishText = englishVerses[key];
    const englishMatch = english && ` ${englishSearch.get(key) ?? ""} `.includes(` ${english} `);
    const matches = Boolean(arabic && (ayah.searchText.includes(clean) || normalizeArabic(ayah.searchText).includes(arabic))) || englishMatch;
    if (!matches) continue;
    const surah = surahByNumber.get(ayah.surah);
    if (!surah) continue;
    results.push({ surah, ayah, kind: "ayah", englishText: englishText || undefined });
    if (results.length >= limit) break;
  }

  return results;
}

export function ayahsInRange(startSurah: number, startAyah: number, endSurah: number, endAyah: number) {
  const start = absoluteIndex(startSurah, startAyah);
  const end = absoluteIndex(endSurah, endAyah);
  if (start < 0 || end < start) return [];
  return bundle.ayahs.slice(start, end + 1);
}
