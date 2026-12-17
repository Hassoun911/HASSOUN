export type CorpusAyah = { surah: number; ayah: number; text: string; searchText?: string };
export type NativeSurah = { number: number; nameArabic: string; nameEnglish: string; nameTransliterated: string; ayahCount: number };
export type SharedPage = { page: number; segments: Array<{ surah: number; firstAyah: number; lastAyah: number }> };
export type QuranIndex = { surahs: NativeSurah[]; shared: Record<string, SharedPage[]> };
export type QuranCorpus = { ayahs: CorpusAyah[] };
export type Pickthall = { verses: Record<string, string> };
export type VerseMatch = { verse: CorpusAyah; key: string; occurrences: number; meaning?: string };

export function normalizeArabicSearch(value: string) {
  return value.normalize("NFKC").replace(/[\u0640\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]/g, "").replace(/[إأآٱ]/g, "ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/ؤ/g,"و").replace(/ئ/g,"ي").replace(/[^\u0621-\u063A\u0641-\u064A\s]/g," ").trim().replace(/\s+/g," ");
}
const ENGLISH_ALIASES = /\b(?:flesh\s+of\s+(?:a\s+)?(?:swine|pigs?)|swine['’]s?\s+flesh|pigs?|swine(?:flesh)?)\b/gi;
function normalizeEnglish(value: string) {
  return value.toLowerCase().replace(ENGLISH_ALIASES,"pork").replace(/[^a-z0-9]+/g," ").trim();
}
function countOccurrences(haystack: string, query: string) {
  const words = haystack.split(" ");
  const term = query.split(" ");
  let hits = 0;
  for (let i = 0; i <= words.length - term.length; i++) {
    if (term.every((part, j) => part === words[i + j])) { hits++; i += term.length - 1; }
  }
  return hits;
}
export function searchWholeQuran(query: string, corpus: QuranCorpus, english: Pickthall) {
  const arabic = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]/.test(query);
  const normalize = arabic ? normalizeArabicSearch : normalizeEnglish;
  const term = normalize(query);
  const verses: VerseMatch[] = [];
  let occurrences = 0;
  if (term) for (const verse of corpus.ayahs) {
    const key = verse.surah + ":" + verse.ayah;
    const meaning = english.verses[key];
    const searchText = arabic ? verse.text : meaning;
    if (!searchText) continue;
    const found = countOccurrences(normalize(searchText), term);
    if (found) { occurrences += found; verses.push({ verse, key, occurrences: found, meaning }); }
  }
  return { term, arabic, occurrences, verses, related: !arabic && term.split(" ").includes("pork") ? ["pork","swine","pig"] : [] };
}

export function sharedPageAyahs(corpus: QuranCorpus, page: SharedPage) {
  return page.segments.map(segment => ({
    ...segment,
    ayahs: corpus.ayahs.filter(verse => verse.surah === segment.surah && verse.ayah >= segment.firstAyah && verse.ayah <= segment.lastAyah),
  }));
}
