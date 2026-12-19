import type { PrayerDay, PrayerTimes } from "./types";
import type { PrayerCalculationPreferences } from "./prayerCalculationSettings";

function methodAngles(method: number) {
  const table: Record<number, { fajr: number; isha?: number; ishaMinutes?: number }> = {
    1: { fajr: 18, isha: 18 },
    2: { fajr: 15, isha: 15 },
    3: { fajr: 18, isha: 17 },
    4: { fajr: 18.5, ishaMinutes: 90 },
    5: { fajr: 19.5, isha: 17.5 },
    7: { fajr: 17.7, isha: 14 },
    8: { fajr: 19.5, ishaMinutes: 90 },
    9: { fajr: 18, isha: 17.5 },
    10: { fajr: 18, ishaMinutes: 90 },
    11: { fajr: 20, isha: 18 },
    12: { fajr: 12, isha: 12 },
    13: { fajr: 18, isha: 17 },
    14: { fajr: 16, isha: 15 }
  };
  return table[method] || table[3];
}

function dayOfYear(date: Date) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  return Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - start) / 86400000);
}

function solarInfo(date: Date, longitude: number) {
  const n = dayOfYear(date);
  const gamma = 2 * Math.PI / 365 * (n - 1);
  const eqtime = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
  const decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma) - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
  const solarNoonUtcMinutes = 720 - 4 * longitude - eqtime;
  return { decl, solarNoonUtcMinutes };
}

function hourAngle(latitude: number, declination: number, altitudeDeg: number) {
  const lat = latitude * Math.PI / 180;
  const altitude = altitudeDeg * Math.PI / 180;
  const cosH = (Math.sin(altitude) - Math.sin(lat) * Math.sin(declination)) / (Math.cos(lat) * Math.cos(declination));
  if (cosH <= -1 || cosH >= 1) return null;
  return Math.acos(cosH) * 180 / Math.PI * 4;
}

function asrMinutesFromNoon(latitude: number, declination: number, shadowFactor: number) {
  const lat = latitude * Math.PI / 180;
  const angle = Math.atan(1 / (shadowFactor + Math.tan(Math.abs(lat - declination)))) * 180 / Math.PI;
  return hourAngle(latitude, declination, angle);
}

function timezoneOffsetMinutes(date: Date, timezone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
    }).formatToParts(date);
    const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value || 0);
    const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
    return Math.round((asUtc - date.getTime()) / 60000);
  } catch {
    return -date.getTimezoneOffset();
  }
}

function clock(minutes: number) {
  const normalized = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`;
}

function applyTune(time: string, offset = 0) {
  const [h, m] = time.split(":").map(Number);
  return clock(h * 60 + m + offset);
}

export function localPrayerDay(date: Date, latitude: number, longitude: number, timezone: string, preferences: PrayerCalculationPreferences): PrayerDay | null {
  const method = preferences.method;
  const angles = methodAngles(method);
  const { decl, solarNoonUtcMinutes } = solarInfo(date, longitude);
  const offset = timezoneOffsetMinutes(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12)), timezone);
  const noon = solarNoonUtcMinutes + offset;
  const sunriseHa = hourAngle(latitude, decl, -0.833);
  const asrHa = asrMinutesFromNoon(latitude, decl, preferences.school === 1 ? 2 : 1);
  // Do not claim a custom timetable where daylight geometry is undefined.
  if (sunriseHa === null || asrHa === null) return null;
  const night = 1440 - 2 * sunriseHa;
  const fajrLimit = sunriseHa + (angles.fajr / 60) * night;
  const ishaLimit = sunriseHa + ((angles.isha ?? 18) / 60) * night;
  const fajrHa = Math.min(hourAngle(latitude, decl, -angles.fajr) ?? fajrLimit, fajrLimit);
  const ishaHa = angles.isha ? Math.min(hourAngle(latitude, decl, -angles.isha) ?? ishaLimit, ishaLimit) : ishaLimit;
  const sunset = noon + sunriseHa;
  const offsets = preferences.offsets || {};
  return {
    fajr: applyTune(clock(noon - fajrHa), Number(offsets.fajr || 0)),
    dhuhr: applyTune(clock(noon), Number(offsets.dhuhr || 0)),
    asr: applyTune(clock(noon + asrHa), Number(offsets.asr || 0)),
    maghrib: applyTune(clock(sunset), Number(offsets.maghrib || 0)),
    isha: applyTune(clock(angles.ishaMinutes ? sunset + angles.ishaMinutes : noon + ishaHa), Number(offsets.isha || 0))
  };
}

export function calculateLocalWindow(latitude: number, longitude: number, timezone: string, preferences: PrayerCalculationPreferences) {
  const prayerTimes: PrayerTimes = {};
  const today = new Date();
  const local = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(today);
  const part = (key: string) => Number(local.find((p) => p.type === key)?.value);
  for (let offset = -1; offset <= 45; offset += 1) {
    const date = new Date(Date.UTC(part("year"), part("month") - 1, part("day") + offset, 12));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
    const day = localPrayerDay(date, latitude, longitude, timezone, preferences);
    if (day) prayerTimes[key] = day;
  }
  return prayerTimes;
}

