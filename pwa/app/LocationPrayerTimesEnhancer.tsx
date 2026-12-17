"use client";

import { nextScheduleDay, upcomingPrayer } from "./homePrayerDisplay";
import { publishNearbyMosques, requestNearbyMosquesEvent, savedMosquesNear, type NearbyMosque } from "./homeNearbyMosques";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

type PrayerKey = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";
type PrayerDay = Record<PrayerKey, string>;
type PrayerTimes = Record<string, PrayerDay>;

type CachedLocation = {
  latitude: number;
  longitude: number;
  accuracy?: number;
  timezone: string;
  savedAt: number;
};

type LocalPrayerCache = {
  location: CachedLocation;
  prayerTimes: PrayerTimes;
  sourceLabel: string;
  placeLabel: string;
  mosqueName?: string;
  savedAt: number;
};

type AlAdhanDay = {
  timings?: Record<string, string>;
  date?: { gregorian?: { date?: string } };
};

type AlAdhanResponse = { code?: number; data?: AlAdhanDay[] };

type OverpassElement = {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
};

const WINDSOR_DATA_URL = "https://raw.githubusercontent.com/Hassoun911/HASSOUN/main/windsor_islamic_association_2026_prayer_times.json";
const LOCATION_KEY = "hassoun-web-prayer-location-v2";
const LOCATION_TIMES_KEY = "hassoun-web-location-prayer-times-v2";
const LEGACY_TIMES_KEY = "wpt-prayer-times";
const CACHE_MAX_AGE = 12 * 60 * 60 * 1000;
const LOCATION_MAX_AGE = 30 * 60 * 1000;
const WINDSOR = { latitude: 42.3149, longitude: -83.0364 };
const WINDSOR_RADIUS_KM = 35;
const PRAYERS: PrayerKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
const PRAYER_LABELS: Record<PrayerKey, { en: string; ar: string }> = {
  fajr: { en: "Fajr", ar: "الفجر" },
  dhuhr: { en: "Dhuhr", ar: "الظهر" },
  asr: { en: "Asr", ar: "العصر" },
  maghrib: { en: "Maghrib", ar: "المغرب" },
  isha: { en: "Isha", ar: "العشاء" },
};

function parseTiming(value: unknown) {
  if (typeof value !== "string") return null;
  const match = value.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function dateKey(value: unknown) {
  if (typeof value !== "string") return null;
  const match = value.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : null;
}

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = (value: number) => value * Math.PI / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function readLocation(): CachedLocation | null {
  try {
    const raw = window.localStorage.getItem(LOCATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedLocation;
    if (!Number.isFinite(parsed.latitude) || !Number.isFinite(parsed.longitude)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function readCache(): LocalPrayerCache | null {
  try {
    const raw = window.localStorage.getItem(LOCATION_TIMES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalPrayerCache;
    if (!parsed?.prayerTimes || !parsed?.location) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveCache(cache: LocalPrayerCache) {
  try {
    window.localStorage.setItem(LOCATION_TIMES_KEY, JSON.stringify(cache));
    window.localStorage.setItem(LOCATION_KEY, JSON.stringify(cache.location));
    window.localStorage.setItem(LEGACY_TIMES_KEY, JSON.stringify(cache.prayerTimes));
  } catch {}
}

function browserLocation(force = false): Promise<CachedLocation> {
  const cached = readLocation();
  if (!force && cached && Date.now() - cached.savedAt < LOCATION_MAX_AGE) return Promise.resolve(cached);
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("Location is not supported on this device."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        savedAt: Date.now(),
      }),
      reject,
      { enableHighAccuracy: false, timeout: 12000, maximumAge: force ? 0 : LOCATION_MAX_AGE },
    );
  });
}

function monthParts(offset: number) {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

async function fetchCalculatedMonth(location: CachedLocation, year: number, month: number) {
  const url = new URL(`https://api.aladhan.com/v1/calendar/${year}/${month}`);
  url.searchParams.set("latitude", String(location.latitude));
  url.searchParams.set("longitude", String(location.longitude));
  url.searchParams.set("method", "3");
  url.searchParams.set("school", "0");
  const response = await fetch(url.toString(), { headers: { Accept: "application/json" }, cache: "no-store" });
  if (!response.ok) throw new Error(`Prayer service returned ${response.status}`);
  const payload = await response.json() as AlAdhanResponse;
  if (payload.code !== 200 || !Array.isArray(payload.data)) throw new Error("Prayer service returned invalid data");
  return payload.data;
}

async function calculatedTimes(location: CachedLocation): Promise<PrayerTimes> {
  const periods = [monthParts(-1), monthParts(0), monthParts(1)];
  const months = await Promise.all(periods.map(({ year, month }) => fetchCalculatedMonth(location, year, month)));
  const prayerTimes: PrayerTimes = {};
  for (const days of months) {
    for (const day of days) {
      const key = dateKey(day.date?.gregorian?.date);
      if (!key) continue;
      const parsed = {
        fajr: parseTiming(day.timings?.Fajr),
        dhuhr: parseTiming(day.timings?.Dhuhr),
        asr: parseTiming(day.timings?.Asr),
        maghrib: parseTiming(day.timings?.Maghrib),
        isha: parseTiming(day.timings?.Isha),
      };
      if (PRAYERS.some((prayer) => !parsed[prayer])) continue;
      prayerTimes[key] = parsed as PrayerDay;
    }
  }
  if (!Object.keys(prayerTimes).length) throw new Error("No local prayer times were returned");
  return prayerTimes;
}

async function windsorTimes(): Promise<PrayerTimes> {
  const response = await fetch(`${WINDSOR_DATA_URL}?v=${Date.now()}`, { cache: "no-store" });
  if (!response.ok) throw new Error("Windsor schedule unavailable");
  const payload = await response.json() as { prayer_times?: PrayerTimes };
  if (!payload.prayer_times) throw new Error("Windsor schedule missing prayer times");
  return payload.prayer_times;
}

async function nearbyMosques(location: CachedLocation): Promise<NearbyMosque[] | null> {
  const area=`${location.latitude.toFixed(3)},${location.longitude.toFixed(3)}`;
  const query=`[out:json][timeout:5];nwr["amenity"="place_of_worship"]["religion"="muslim"](around:15000,${area});out tags center 40;`;
  for(const endpoint of ["https://overpass-api.de/api/interpreter","https://overpass.private.coffee/api/interpreter"]) {
    const controller=new AbortController();
    const timeout=window.setTimeout(()=>controller.abort(),7000);
    try {
      const response=await fetch(`${endpoint}?data=${encodeURIComponent(query)}`,{headers:{Accept:"application/json"},signal:controller.signal});
      if(!response.ok)continue;
      const payload=await response.json() as {elements?:OverpassElement[];remark?:string};
      if(!Array.isArray(payload.elements)||payload.remark)continue;
      const found=payload.elements.flatMap(element=>{
        const latitude=element.lat??element.center?.lat,longitude=element.lon??element.center?.lon;
        const name=(element.tags?.name||element.tags?.["name:en"]||element.tags?.["name:ar"])?.trim();
        if(!name||typeof latitude!=="number"||typeof longitude!=="number"||!Number.isFinite(latitude)||!Number.isFinite(longitude))return [];
        const distance=distanceKm(location.latitude,location.longitude,latitude,longitude);
        if(distance>15.25)return [];
        return [{id:`${element.type}:${element.id}`,name,latitude,longitude,distance,city:element.tags?.["addr:city"]}];
      }).sort((a,b)=>a.distance-b.distance);
      return found.filter((row,i)=>found.findIndex(x=>x.name.toLowerCase()===row.name.toLowerCase()&&distanceKm(x.latitude,x.longitude,row.latitude,row.longitude)<.15)===i);
    }catch {/* Try the next public directory. */}
    finally {window.clearTimeout(timeout);}
  }
  return null;
}

async function reversePlace(location: CachedLocation) {
  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("lat", String(location.latitude));
    url.searchParams.set("lon", String(location.longitude));
    url.searchParams.set("zoom", "10");
    url.searchParams.set("accept-language", "en");
    const response = await fetch(url.toString(), { headers: { Accept: "application/json" } });
    if (!response.ok) return "Your location";
    const payload = await response.json() as { address?: Record<string, string> };
    const address = payload.address ?? {};
    const city = address.city || address.town || address.village || address.municipality || address.county;
    const region = address.state || address.province;
    return [city, region].filter(Boolean).join(", ") || "Your location";
  } catch {
    return "Your location";
  }
}

async function buildLocalCache(location: CachedLocation, mosques: Promise<NearbyMosque[] | null>): Promise<LocalPrayerCache> {
  const isWindsor = distanceKm(location.latitude, location.longitude, WINDSOR.latitude, WINDSOR.longitude) <= WINDSOR_RADIUS_KM;
  const [detectedPlace, mosque] = await Promise.all([reversePlace(location), mosques.then(rows => rows?.[0])]);
  const placeLabel = /^(?:ويندسور|وندسور|ويندزور|وندزور|ويندسر|وِندسور)\s*[,،]/i.test(detectedPlace) ? "Windsor, Ontario" : detectedPlace;
  const prayerTimes = isWindsor ? await windsorTimes() : await calculatedTimes(location);
  const sourceLabel = isWindsor
    ? "Windsor Islamic Association • official Adhan time"
    : mosque
      ? `Local Adhan calculation • nearest masjid: ${mosque.name}`
      : "Local Adhan calculation • device location";
  const cache = { location, prayerTimes, sourceLabel, placeLabel, mosqueName: mosque?.name, savedAt: Date.now() };
  return cache;
}

function dateKeyForTimezone(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)?.value || "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

function clockParts(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { hour: value("hour"), minute: value("minute"), second: value("second") };
}

function formatTime(value: string, withPeriod = true) {
  const [hour, minute] = value.split(":").map(Number);
  const h = hour % 12 || 12;
  return `${h}:${String(minute).padStart(2, "0")}${withPeriod ? (hour < 12 ? " a.m." : " p.m.") : ""}`;
}

function humanCountdown(seconds: number, compact = false) {
  if (compact) return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(value => String(value).padStart(2, "0")).join(":");
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours ? `${hours}h ` : ""}${minutes}m`;
}

function currentPrayerState(cache: LocalPrayerCache, now = new Date()) {
  const timezone = cache.location.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const today = dateKeyForTimezone(now, timezone);
  const times = cache.prayerTimes[today];
  if (!times) return null;
  const current = clockParts(now, timezone);
  const currentSeconds = current.hour * 3600 + current.minute * 60 + current.second;
  return { today, times, ...upcomingPrayer(times, cache.prayerTimes[nextScheduleDay(today)], currentSeconds) };
}

function setText(selector: string, text: string) {
  const node = document.querySelector<HTMLElement>(selector);
  if (node && node.textContent !== text) node.textContent = text;
}

function applyToHome(cache: LocalPrayerCache, offline: boolean) {
  const compact=window.matchMedia("(max-width: 820px)").matches;
  if (compact && document.querySelector('.hassoun-home-apk[data-prayer-date-is-today="false"]')) return;
  const state = currentPrayerState(cache);
  if (!state) return;
  document.documentElement.dataset.hassounPrayerLocation = "device";
  document.documentElement.dataset.hassounPrayerOffline = offline ? "true" : "false";

  const status = offline ? "Offline • saved local schedule" : "Local prayer times active";
  const sync = document.querySelector<HTMLElement>(".sync-pill");
  if (sync) {
    sync.classList.add("live");
    sync.replaceChildren();
    const dot = document.createElement("span");
    sync.append(dot, document.createTextNode(status));
  }

  const arabic=document.documentElement.lang.toLowerCase().startsWith("ar");
  const rawPlace=cache.placeLabel||"Your location";
  const windsorLabel=/windsor/i.test(rawPlace)||(/[؀-ۿ]/.test(rawPlace)&&distanceKm(cache.location.latitude,cache.location.longitude,WINDSOR.latitude,WINDSOR.longitude)<8);
  const localizedPlace=windsorLabel?(arabic?"وندسور، أونتاريو":"Windsor, Ontario"):rawPlace;
  setText(".dashboard .date-column .eyebrow", localizedPlace);

  const source = document.querySelector<HTMLElement>(".source-note");
  if (source) {
    source.replaceChildren();
    const dot = document.createElement("span");
    source.append(dot, document.createTextNode(` ${cache.sourceLabel}${offline ? " • saved offline" : ""}`));
  }

  const cards = Array.from(document.querySelectorAll<HTMLElement>(".prayer-grid .prayer-card"));
  PRAYERS.forEach((key, index) => {
    const card = cards[index];
    if (!card) return;
    const active = key === state.key && (state.dayOffset === 0 || (compact && !!state.time));
    const timeValue = compact && active && state.dayOffset && state.time ? state.time : state.times[key];
    const time = card.querySelector<HTMLElement>("time");
    if (time) {
      time.textContent = formatTime(timeValue, !compact);
      time.setAttribute("datetime", timeValue);
    }
    card.classList.toggle("active", active);
    if (compact) card.dataset.hassounUrgent = String(active && state.seconds !== null && state.seconds <= 600);
    const nextLabel = card.querySelector<HTMLElement>(".next-label");
    if (nextLabel) nextLabel.hidden = !active;
  });

  const prayerLabel = PRAYER_LABELS[state.key];
  setText(".next-prayer-card .hassoun-next-prayer-primary", arabic ? prayerLabel.ar : prayerLabel.en);
  setText(".next-prayer-card .hassoun-next-prayer-secondary", arabic ? prayerLabel.en : prayerLabel.ar);
  const countdownStrong = document.querySelector<HTMLElement>(".next-prayer-card .countdown");
  const hero = countdownStrong?.closest<HTMLElement>(".hassoun-prayer-hero");
  const heroNumeric = compact || hero?.dataset.heroNumeric === "true";
  if (countdownStrong) countdownStrong.textContent = state.seconds === null ? "—" : humanCountdown(state.seconds, heroNumeric);
  if (hero) {
    const parts = state.seconds === null ? ["—", "—", "—"] : humanCountdown(state.seconds, true).split(":");
    hero.querySelectorAll<HTMLElement>(".hassoun-hero-tiles span").forEach((node, i) => { node.textContent = parts[i] || "—"; });
  }
  const begins = document.querySelectorAll<HTMLElement>(".next-prayer-card .countdown-row strong");
  if (begins[0]) begins[0].textContent = state.time ? formatTime(state.time, !compact) : "—";
  const beginsLabel = arabic ? "وقت الأذان" : "Begins at";
  setText(".next-prayer-begins", beginsLabel + (state.dayOffset ? (arabic ? " · غدًا" : " · Tomorrow") : ""));

  const liveClock = document.querySelector<HTMLElement>(".next-prayer-card .live-clock strong");
  if (liveClock) {
    const clock = new Intl.DateTimeFormat("en-CA", { timeZone: cache.location.timezone, hour: "numeric", minute: "2-digit", second: "2-digit", ...(compact ? { hour12: true } : {}) });
    liveClock.textContent = compact ? clock.formatToParts(new Date()).filter(p=>p.type==="hour"||p.type==="minute"||p.type==="second").map(p=>p.value).join(":") : clock.format(new Date());
  }

  const notice = document.querySelector<HTMLElement>(".notice-card");
  if (notice) {
    const strong = notice.querySelector("strong");
    const text = notice.querySelector("p");
    const date = notice.querySelector<HTMLElement>(".verified-date");
    if (strong) strong.textContent = offline ? "Offline local prayer schedule" : "Local Adhan times ready";
    if (text) text.textContent = offline
      ? "Using the last successfully saved local schedule on this device. Hassoun will refresh it automatically when you are online."
      : cache.sourceLabel;
    if (date) date.textContent = offline ? "Saved on device" : "Location synced";
  }
}

function cacheIsUsable(cache: LocalPrayerCache | null) {
  if (!cache) return false;
  const timezone = cache.location.timezone || "UTC";
  const today = dateKeyForTimezone(new Date(), timezone);
  return Boolean(cache.prayerTimes[today]);
}

export default function LocationPrayerTimesEnhancer() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname !== "/" && pathname !== "") return;
    let cancelled = false;
    let activeCache = readCache();
    let refreshSequence = 0;

    const paint = () => {
      if (!cancelled && cacheIsUsable(activeCache)) applyToHome(activeCache!, !navigator.onLine);
    };

    const refresh = async (forceLocation = false) => {
      if (!navigator.onLine) {
        paint();
        if (forceLocation) {
          const previous=readLocation();
          const saved=previous?savedMosquesNear(previous.latitude,previous.longitude):[];
          publishNearbyMosques(saved.length?{status:"ready",rows:saved,source:"windsor"}:{status:"error"});
        }
        return;
      }
      const sequence = ++refreshSequence;
      if (forceLocation) publishNearbyMosques({ status: "loading" });
      let locationObtained = false;
      try {
        const location = await browserLocation(forceLocation);
        locationObtained = true;
        if (cancelled || sequence !== refreshSequence) return;
        const savedRows=savedMosquesNear(location.latitude,location.longitude);
        if(savedRows.length)publishNearbyMosques({status:"ready",rows:savedRows,source:"windsor"});
        const mosques = nearbyMosques(location).then(rows => {
          if (!cancelled && sequence === refreshSequence && (rows?.length || !savedRows.length)) {
            publishNearbyMosques(rows ? { status: "ready", rows, source:"live" } : { status: "error" });
          }
          return rows?.length ? rows : savedRows;
        });
        const next = await buildLocalCache(location, mosques);
        if (cancelled || sequence !== refreshSequence) return;
        activeCache = next;
        saveCache(next);
        applyToHome(next, false);
      } catch (error) {
        console.warn("Hassoun local prayer refresh failed", error);
        if (!cancelled && sequence === refreshSequence) {
          if (!locationObtained) publishNearbyMosques({ status: "location" });
          paint();
        }
      }
    };

    // Paint saved local data immediately, then refresh in the background.
    paint();
    const initialTimer = window.setTimeout(() => void refresh(false), 450);
    const repaintTimer = window.setInterval(paint, 1000);
    const refreshTimer = window.setInterval(() => void refresh(false), 6 * 60 * 60 * 1000);
    const onOnline = () => void refresh(true);
    const onRequestMosques = () => { window.clearTimeout(initialTimer); void refresh(true); };
    if (!navigator.onLine) publishNearbyMosques({ status: "error" });
    const onOffline = () => paint();
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        paint();
        if (activeCache && Date.now() - activeCache.savedAt > CACHE_MAX_AGE) void refresh(false);
      }
    };

    window.addEventListener(requestNearbyMosquesEvent, onRequestMosques);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      window.clearInterval(repaintTimer);
      window.clearInterval(refreshTimer);
      window.removeEventListener(requestNearbyMosquesEvent, onRequestMosques);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisible);
      delete document.documentElement.dataset.hassounPrayerLocation;
      delete document.documentElement.dataset.hassounPrayerOffline;
    };
  }, [pathname]);

  return null;
}
