const revision = "307f7eeace9eaf29a127e7391c44697557cfcc7c";
const root = "https://raw.githubusercontent.com/Hassoun911/HASSOUN/" + revision + "/";
const audio = "mobile/modules/prayer-audio/android/src/main/res/raw/";
export const assets = {
  fajr: root + audio + "fajr_adhan.mp3",
  adhan: root + audio + "azan9.mp3",
  dua: root + audio + "dua_after_azan.mp3",
  logo: root + "mobile/assets/hassoun-logo.png"
};
// SHA-256 and byte length calculated from decoded pinned GitHub blobs. MIME denotes expected media type, not CDN response header.
export const assetMetadata = {
  "fajr": {
    "sha256": "73415aeb4b699991a1c58edb20ff126922bd603952b8ac705ce9c745612c8b5e",
    "mimeType": "audio/mpeg",
    "sizeBytes": 495158
  },
  "adhan": {
    "sha256": "b7f20c4045f633b27f62e7a8928c823f9ea560cdf925d3671bee3c7578542354",
    "mimeType": "audio/mpeg",
    "sizeBytes": 681548
  },
  "dua": {
    "sha256": "f80fd2995b435e4377387bd0604a93e3fe821ce37526f3b7e052568e970eb361",
    "mimeType": "audio/mpeg",
    "sizeBytes": 277528
  },
  "logo": {
    "sha256": "99a6a15937b5c485ac3e0cca43ad063555b9cea1157dde5ad5a89b3f213f1ce2",
    "mimeType": "image/png",
    "sizeBytes": 663860
  }
} as const;
const androidRoot = "https://raw.githubusercontent.com/Hassoun911/HASSOUN/ba454eb89c9fa114133a05ff151690b9b91ccad2/push-server/media/android-v1/";
export const androidAssets = {...assets, adhan:androidRoot+"adhan-android.mp3", dua:androidRoot+"dua-android.mp3"};
export const androidAssetMetadata = {...assetMetadata,
  adhan:{sha256:"6799e1d180d7f9fd59473ba2713b4be632425e95330ad0075dd26e619a468b7e",sizeBytes:3634616,mimeType:"audio/mpeg"},
  dua:{sha256:"1f608bb9c57df14f5904c9d4f0267124330776fef5943ba0e571b24696d6646d",sizeBytes:277567,mimeType:"audio/mpeg"}
} as const;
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
  const url = new URL(request.url);
  const path = url.pathname;
  if (request.method !== "GET") return new Response(null,{status:405,headers:{Allow:"GET","Cache-Control":"no-store"}});
  if (path === "/iptv/location") return location(request.cf as Record<string, unknown> | undefined);
  if (path === "/iptv/config") {
    const platform = url.searchParams.get("platform");
    if (platform !== null && platform !== "android" && platform !== "original") return json({ok:false,error:"Unsupported platform"},400);
    const android = platform === "android";
    return json({ok:true,version:1,locationPath:"/iptv/location",assets:android?androidAssets:assets,assetMetadata:android?androidAssetMetadata:assetMetadata,...(android?{mediaProfile:"android-v1",listeningApprovalRequired:true}:{}),downloads,playback:{fajr:["fajr"],dhuhr:["adhan","dua"],asr:["adhan","dua"],maghrib:["adhan","dua"],isha:["adhan","dua"]}});
  }
  return json({ok:false,error:"Not found"},404);
}
