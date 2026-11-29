const revision = "307f7eeace9eaf29a127e7391c44697557cfcc7c";
const root = "https://raw.githubusercontent.com/Hassoun911/HASSOUN/" + revision + "/";
const audio = "mobile/modules/prayer-audio/android/src/main/res/raw/";
export const assets = {
  fajr: root + audio + "fajr_adhan.mp3",
  adhan: root + audio + "azan9.mp3",
  dua: root + audio + "dua_after_azan.mp3",
  logo: root + "mobile/assets/hassoun-logo.png"
};
export const downloads = {
  android: "https://play.google.com/store/apps/details?id=ca.wopt.windsorprayertimes",
  ios: "https://apps.apple.com/ca/app/hassoun/id6804563934"
};
function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {status, headers: {"Content-Type":"application/json","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
function coordinate(value: unknown, limit: number): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  if (typeof value === "string" && !value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) && Math.abs(n) <= limit ? Math.round(n * 100) / 100 : null;
}
export function location(cf: Record<string, unknown> | undefined) {
  const latitude = coordinate(cf?.latitude, 90), longitude = coordinate(cf?.longitude, 180);
  const clean = (v: unknown) => typeof v === "string" ? v.trim().slice(0, 128) : "";
  const city = clean(cf?.city), region = clean(cf?.region), country = clean(cf?.country), timezone = clean(cf?.timezone);
  let validZone = false;
  try { if (timezone) { new Intl.DateTimeFormat("en", {timeZone:timezone}).format(); validZone = true; } } catch {}
  if (!city || !/^[A-Z]{2}$/.test(country) || country === "XX" || country === "T1" || !validZone || latitude === null || longitude === null)
    return json({ok:false,error:"Approximate location unavailable",fallback:"manual"},503);
  return json({ok:true,city,region,country,timezone,latitude,longitude,source:"network-approximate"});
}
export function handleIptv(request: Request): Response {
  const path = new URL(request.url).pathname;
  if (request.method !== "GET") return new Response(null,{status:405,headers:{Allow:"GET","Cache-Control":"no-store"}});
  if (path === "/iptv/location") return location(request.cf as Record<string, unknown> | undefined);
  if (path === "/iptv/config") return json({ok:true,version:1,locationPath:"/iptv/location",assets,downloads,playback:{fajr:["fajr"],dhuhr:["adhan","dua"],asr:["adhan","dua"],maghrib:["adhan","dua"],isha:["adhan","dua"]}});
  return json({ok:false,error:"Not found"},404);
}
