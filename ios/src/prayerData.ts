import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import bundledSchedule from "../assets/windsor_islamic_association_2026_prayer_times.json";
import { CITY_LABEL, PRAYER_API_URL, STORAGE_KEYS, WINDSOR_TIME_ZONE } from "./config";
import type { PrayerFile, PrayerTimes } from "./types";
import { windsorDateKey } from "./time";
import { calculateLocalWindow } from "./localPrayerCalculation";
import { loadPrayerCalculationPreferences, normalizePrayerCalculation, type PrayerCalculationPreferences } from "./prayerCalculationSettings";

export type PrayerLocation = {
  latitude: number;
  longitude: number;
  timezone: string;
  label: string;
  source: "windsor_islamic_association" | "aladhan" | "saved" | "local_calculation";
};

export type LoadedPrayerTimes = {
  prayerTimes: PrayerTimes;
  live: boolean;
  location: PrayerLocation;
};

type PrayerApiResponse = {
  prayer_times?: PrayerTimes;
  source?: "windsor_islamic_association" | "aladhan";
  sourceLabel?: string;
  location?: { label?: string; city?: string; region?: string; country?: string };
  latitude?: number;
  longitude?: number;
};

type CachedLocationPayload = {
  prayerTimes: PrayerTimes;
  location: PrayerLocation;
  savedAt: string;
};

function isPrayerTimes(value: unknown): value is PrayerTimes {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function mergePrayerTimes(...sets: PrayerTimes[]) {
  return Object.assign({}, ...sets) as PrayerTimes;
}

function monthPair(timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit" }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === "year")?.value ?? new Date().getFullYear());
  const month = Number(parts.find((part) => part.type === "month")?.value ?? new Date().getMonth() + 1);
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  return [{ year, month }, { year: nextYear, month: nextMonth }];
}

async function locationLabel(latitude: number, longitude: number) {
  try {
    const places = await Location.reverseGeocodeAsync({ latitude, longitude });
    const place = places[0];
    const parts = [place?.city || place?.subregion, place?.region, place?.country].filter(Boolean);
    return parts.length ? parts.join(", ") : "Current location";
  } catch {
    return "Current location";
  }
}

async function fetchMonth(latitude: number, longitude: number, timezone: string, year: number, month: number) {
  const url = new URL(PRAYER_API_URL);
  url.searchParams.set("lat", String(latitude));
  url.searchParams.set("lng", String(longitude));
  url.searchParams.set("timezone", timezone);
  url.searchParams.set("year", String(year));
  url.searchParams.set("month", String(month));
  url.searchParams.set("method", "3");
  url.searchParams.set("school", "0");
  const response = await fetch(url.toString(), { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Prayer API failed: ${response.status}`);
  const data = await response.json() as PrayerApiResponse;
  if (!isPrayerTimes(data.prayer_times)) throw new Error("Prayer API response is invalid");
  return data;
}

async function cachedLocation() {
  const saved = await AsyncStorage.getItem(STORAGE_KEYS.locationSchedule);
  if (!saved) return null;
  try {
    const parsed = JSON.parse(saved) as Partial<CachedLocationPayload>;
    if (!isPrayerTimes(parsed.prayerTimes) || !parsed.location) return null;
    return parsed as CachedLocationPayload;
  } catch {
    await AsyncStorage.removeItem(STORAGE_KEYS.locationSchedule);
    return null;
  }
}

/** Fast, network-free startup data. Use this before requesting GPS/network. */
export async function loadInitialPrayerTimes(): Promise<LoadedPrayerTimes> {
  const cached = await cachedLocation();
  if (cached) {
    const cachedLabel = cached.location.label === "Current location" && cached.location.source === "windsor_islamic_association"
      ? "Windsor, Ontario"
      : cached.location.label;
    return {
      prayerTimes: cached.prayerTimes,
      live: false,
      location: { ...cached.location, label: cachedLabel, source: "saved" }
    };
  }
  const bundled = bundledSchedule as PrayerFile;
  return {
    prayerTimes: bundled.prayer_times,
    live: false,
    location: {
      latitude: 42.3149,
      longitude: -83.0364,
      timezone: WINDSOR_TIME_ZONE,
      label: "Windsor, Ontario",
      source: "saved"
    }
  };
}

/** Refresh GPS and live prayer data. Safe to run after the UI is already visible. */
export async function loadPrayerTimes(requested?: PrayerCalculationPreferences | null): Promise<LoadedPrayerTimes> {
  const fallback = await loadInitialPrayerTimes();
  const explicit = requested !== undefined;
  const prefs = explicit ? (requested === null ? null : normalizePrayerCalculation(requested)) : await loadPrayerCalculationPreferences();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || fallback.location.timezone || WINDSOR_TIME_ZONE;

  try {
    const existingPermission = await Location.getForegroundPermissionsAsync();
    const permission = existingPermission.granted || explicit ? existingPermission : await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return fallback;

    let position: Location.LocationObject;
    try {
      position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    } catch {
      const last = await Location.getLastKnownPositionAsync();
      if (!last) return fallback;
      position = last;
    }

    const latitude = position.coords.latitude;
    const longitude = position.coords.longitude;
    const months = monthPair(timezone);
    const nearWindsor = distanceFromWindsorKm(latitude, longitude) <= 35;
    // The published Windsor schedule is authoritative. If the next month has
    // not been published yet, keep the current month live instead of discarding
    // valid data and falling back to an older bundled schedule.
    const [current, next] = await Promise.allSettled(months.map(({ year, month }) => fetchMonth(latitude, longitude, timezone, year, month)));
    if (current.status !== "fulfilled" || !current.value.prayer_times || !Object.keys(current.value.prayer_times).length) {
      if (prefs && !nearWindsor) {
        const calculated = await localSchedule(latitude, longitude, timezone, prefs, fallback);
        if (calculated) {
          if (!explicit) await cachePrayerTimes(calculated);
          return calculated;
        }
      }
      throw new Error("Current prayer month unavailable");
    }
    const currentData = current.value;
    if (prefs && (currentData.source === "aladhan" || (!currentData.source && !nearWindsor))) {
      const calculated = await localSchedule(latitude, longitude, timezone, prefs, fallback);
      if (calculated) {
        if (!explicit) await cachePrayerTimes(calculated);
        return calculated;
      }
      return fallback;
    }
    const nextData = next.status === "fulfilled" ? next.value.prayer_times || {} : {};
    const prayerTimes = mergePrayerTimes(currentData.prayer_times || {}, nextData);
    const apiLabel = currentData.location?.label && currentData.location.label !== "Current location" ? currentData.location.label : null;
    const label = apiLabel || await locationLabel(latitude, longitude);
    const location: PrayerLocation = {
      latitude,
      longitude,
      timezone,
      label: currentData.source === "windsor_islamic_association" && label === "Current location" ? "Windsor, Ontario" : label,
      source: currentData.source || "aladhan"
    };
    if (!explicit) await cachePrayerTimes({ prayerTimes, live: true, location });
    return { prayerTimes, live: true, location };
  } catch {
    return fallback;
  }
}

function distanceFromWindsorKm(latitude: number, longitude: number) {
  const radians = Math.PI / 180;
  const a = Math.sin((latitude - 42.3149) * radians / 2) ** 2 +
    Math.cos(latitude * radians) * Math.cos(42.3149 * radians) * Math.sin((longitude + 83.0364) * radians / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
}

async function localSchedule(latitude: number, longitude: number, timezone: string, prefs: PrayerCalculationPreferences, previous: LoadedPrayerTimes): Promise<LoadedPrayerTimes | null> {
  const prayerTimes = calculateLocalWindow(latitude, longitude, timezone, prefs);
  if (!prayerTimes[windsorDateKey(new Date(), timezone)]) return null;
  const sameLocation = Math.abs(latitude - previous.location.latitude) < 0.09 && Math.abs(longitude - previous.location.longitude) < 0.09;
  const label = sameLocation ? previous.location.label : await Promise.race([
    locationLabel(latitude, longitude),
    new Promise<string>((resolve) => setTimeout(() => resolve("Current location"), 1800))
  ]);
  return { prayerTimes, live: true, location: { latitude, longitude, timezone, label, source: "local_calculation" } };
}

export async function cachePrayerTimes({ prayerTimes, location }: LoadedPrayerTimes) {
  await AsyncStorage.setItem(STORAGE_KEYS.locationSchedule, JSON.stringify({ prayerTimes, location, savedAt: new Date().toISOString() } satisfies CachedLocationPayload));
}
