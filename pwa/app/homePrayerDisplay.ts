type Locale = "en" | "ar";
const ORDER = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
type Key = (typeof ORDER)[number];
type Times = Record<Key, string>;

const MONTHS = {
  en: ["Muharram", "Safar", "Rabiʻ I", "Rabiʻ II", "Jumada I", "Jumada II", "Rajab", "Shaʻban", "Ramadan", "Shawwal", "Dhu al-Qiʻdah", "Dhu al-Hijjah"],
  ar: ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"],
};

export function formatHijriDate(dateKey: string, locale: Locale) {
  const date = new Date(dateKey + "T12:00:00Z");
  if (!Number.isFinite(date.getTime())) return "";
  // Use numeric Islamic fields only: some browser locale data renders Gregorian
  // month and era names for these fields (e.g. July and BC for Rajab and AH).
  const fmt = new Intl.DateTimeFormat("en", {
    calendar: "islamic-umalqura", numberingSystem: "latn", timeZone: "UTC",
    year: "numeric", month: "numeric", day: "numeric",
  });
  if (fmt.resolvedOptions().calendar !== "islamic-umalqura") return "";
  const parts = fmt.formatToParts(date);
  const value = (kind: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === kind)?.value);
  const month = MONTHS[locale][value("month") - 1];
  const day = value("day");
  const year = value("year");
  if (!month || !Number.isInteger(day) || day < 1 || day > 30 || !Number.isInteger(year) || year < 1) return "";
  if (locale === "en") return month + " " + day + ", " + year + " AH";
  const n = new Intl.NumberFormat("ar", { numberingSystem: "arab", useGrouping: false });
  return n.format(day) + " " + month + " " + n.format(year) + " هـ";
}

export function nextScheduleDay(dateKey: string) {
  const date = new Date(dateKey + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function secondsOf(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 3600 + m * 60;
}

export function upcomingPrayer(times: Times, tomorrow: Times | undefined, elapsed: number) {
  for (const key of ORDER) {
    const time = times[key];
    const seconds = secondsOf(time) - elapsed;
    if (seconds > 0) return { key, time, seconds, dayOffset: 0 };
  }
  const time = tomorrow?.fajr ?? null;
  return { key: "fajr" as const, time, seconds: time === null ? null : 86400 - elapsed + secondsOf(time), dayOffset: 1 };
}
