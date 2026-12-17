type DisplayMode = "tablet" | "tv";

/** Adapt only an already open display. Compact landscape keeps the current display. */
export function displayViewportTarget(location: URL, width: number, height: number): URL | null {
  if (location.pathname.replace(/\/+$/, "") !== "/masjid-tv") return null;
  const mode = location.searchParams.get("mode");
  if (mode !== null && mode !== "tablet" && mode !== "tv") return null;
  if (location.searchParams.has("preview") || location.searchParams.has("studio")) return null;
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  const current: DisplayMode = mode === "tablet" ? "tablet" : "tv";
  const next: DisplayMode = height > width ? "tablet" :
    width >= 1000 && height >= 500 && width >= height * 1.4 ? "tv" : current;
  if (current === next) return null;
  const url = new URL(location);
  url.searchParams.set("mode", next);
  return url;
}

/** A fresh display URL may still be explicitly opened from the website later. */
export function exitDisplayToWebsite() {
  try { sessionStorage.setItem("hassoun-web-force-website-session", "1"); } catch { /* navigation still works */ }
  window.location.assign("/?mode=web");
}
