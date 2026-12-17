export type SharedReadingLayout = "mushaf" | "single";
const KEY="hassoun:quran:shared-reading-layout:v1";
let volatile:SharedReadingLayout="mushaf";
export function readSharedReadingLayout():SharedReadingLayout {
  try { const saved=localStorage.getItem(KEY); return saved==="single"||saved==="mushaf"?saved:volatile; } catch { return volatile; }
}
export function writeSharedReadingLayout(mode:SharedReadingLayout) {
  volatile=mode;
  try { localStorage.setItem(KEY,mode); } catch { /* current session still uses the chosen layout */ }
}
