// Offline prototype; intentionally not wired to routes or publishing.
const PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
const ALIASES = {
  fajr: ["fajr", "الفجر", "فجر"],
  dhuhr: ["dhuhr", "zuhr", "الظهر", "ظهر"],
  asr: ["asr", "العصر", "عصر"],
  maghrib: ["maghrib", "المغرب", "مغرب"],
  isha: ["isha", "العشاء", "عشاء"],
};
const I = '(?:iqama(?:h)?|jamaat|إقامة|اقامة|الإقامة|الاقامة)';
const A = '(?:adhan|azan|athan|أذان|اذان|الأذان|الاذان)';
const clean = value => String(value ?? "").normalize("NFKC")
  .replace(/[٠-٩۰-۹]/g, n => String(n.charCodeAt(0) & 15))
  .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\u0640\u064b-\u065f\u0670]/g, "")
  .trim();
const label = value => clean(value).toLowerCase().replace(/[_-]/g, " ").replace(/\s+/g," ");
export function timetableHeaderField(value) {
  const s = label(value);
  if (["date","التاريخ","تاريخ"].includes(s)) return "date";
  for (const p of PRAYERS) {
    const n = '(?:' + ALIASES[p].join('|') + ')';
    if (new RegExp('^(?:' + n + ' ?' + I + '|' + I + ' ?' + n + ')$').test(s)) return p + "Iqama";
    if (new RegExp('^(?:' + n + '(?: ?' + A + ')?|' + A + ' ?' + n + ')$').test(s)) return p;
  }
  return null;
}
function date(value) {
  const m = /^(\d{4})([-/])(\d{1,2})\2(\d{1,2})$/.exec(clean(value));
  if (!m) return "";
  const [y, mo, d] = [m[1], m[3], m[4]].map(Number);
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (y < 2020 || y > 2100 || t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return "";
  return t.toISOString().slice(0,10);
}
function time(value, clock24) {
  const s = clean(value);
  if (s === "" || /^[-–—]$/.test(s)) return {value:"", ambiguous:false};
  // Hours <=12 without an AM/PM marker require a source explicitly marked as 24h.
  const m = /^(\d{1,2}):(\d{2})\s*(a\.?\s*m\.?|p\.?\s*m\.?|ص|م)?$/i.exec(s);
  if (!m || Number(m[2]) > 59) return {value:"", ambiguous:true};
  let h = Number(m[1]);
  const a = m[3]?.toLowerCase()?.[0];
  if (a && h >= 1 && h <= 12) return {value:h+":"+m[2]+" "+((a === "a" || a === "ص") ? "AM" : "PM"), ambiguous:false};
  if (!a && h <= 23 && (clock24 || h === 0 || h >= 13)) {
    return {value:(h % 12 || 12)+":"+m[2]+" "+(h >= 12 ? "PM" : "AM"), ambiguous:false};
  }
  return {value:"", ambiguous:true};
}
// Supports quoted cells, escaped quotes and CRLF; rejects malformed quoted cells.
function delimited(s, separator) {
  const rows = []; let row = [], cell = "", state = 0;
  const pushCell = () => { row.push(cell); cell = ""; state = 0; };
  for (let i=0;i<s.length;i++) {
    const c=s[i];
    if (state === 1) {
      if (c === '"' && s[i+1] === '"') { cell += '"'; i++; }
      else if (c === '"') state=2;
      else cell+=c;
    } else if (c === separator) pushCell();
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && s[i+1] === '\n') i++;
      pushCell(); rows.push(row); row=[];
    } else if (c === '"' && state === 0 && !cell) state=1;
    else if (c === '"' || state === 2) throw new Error("Malformed delimited cell");
    else cell+=c;
  }
  if (state === 1) throw new Error("Unclosed quoted cell");
  pushCell(); rows.push(row);
  return rows.filter(r => r.some(c => clean(c)));
}
const FIELDS = PRAYERS.flatMap(p => [p,p+"Iqama"]);
function ordered(fields, row) {
  if (!fields.includes("date") || !fields.some(f => FIELDS.includes(f)) || new Set(fields.filter(Boolean)).size !== fields.filter(Boolean).length) {
    throw new Error("Date and unambiguous prayer headers are required");
  }
  return Object.fromEntries(fields.flatMap((f, i) => f ? [[f,row[i]]] : []));
}
export function parseLocalTimetable(input, {format="auto",clock24=false}={}) {
  if (typeof input !== "string" || input.length > 400_000) throw new Error("Invalid timetable input length");
  const source = input.replace(/^\ufeff/, "");
  if (format === "auto") {
    const first=source.trimStart().split(/\r?\n/,1)[0];
    format=/^\s*\[/.test(source) ? "json" : first.includes("\t") ? "tsv" : first.includes(",") ? "csv" : "text";
  }
  let records=[], warnings=[];
  if (format === "json") {
    const data=JSON.parse(source);
    if (!Array.isArray(data)) throw new Error("Expected a JSON array of objects");
    records=data.map(r => {
      if (!r || typeof r !== "object" || Array.isArray(r)) throw new Error("Expected a JSON array of objects");
      const keys=Object.keys(r), headers=keys.map(timetableHeaderField);
      return ordered(headers, keys.map(k=>r[k]));
    });
  } else if (["csv","tsv","text"].includes(format)) {
    const table = format === "text"
      ? source.split(/\r?\n/).filter(line=>clean(line)).map(line=>line.includes("|") ? line.split("|") : line.trim().split(/ {2,}/))
      : delimited(source, format === "tsv" ? "\t" : ",");
    const cols=(table.shift()||[]).map(timetableHeaderField);
    ordered(cols,[]);
    for (let i=0; i<table.length; i++) {
      if (table[i].length !== cols.length) { warnings.push("Skipped misaligned data row "+(i+1)); continue; }
      records.push(ordered(cols,table[i]));
    }
  } else throw new Error("Unsupported local import format");
  const byDate=new Map(), conflicts = new Set();
  for (let i=0;i<records.length;i++) {
    const values=records[i], key=date(values.date);
    if (!key) { warnings.push("Skipped invalid date in record "+(i+1)); continue; }
    const parsed=FIELDS.map(f => time(typeof values[f] === "string" || values[f] == null ? values[f] : "[invalid]", clock24 === true));
    const bad=parsed.flatMap((v,j)=>v.ambiguous ? [FIELDS[j]] : []);
    if (bad.length) warnings.push(key + ": review " + bad.join(", "));
    if (!parsed.some(v=>v.value)) { warnings.push(key + ": no valid times"); continue; }
    const row={date:key,...Object.fromEntries(FIELDS.map((f,j)=>[f,parsed[j].value])),confidence:bad.length ? 0.5 : 1};
    const previous=byDate.get(key);
    if (previous && FIELDS.some(f=>previous[f] !== row[f])) {
      conflicts.add(key); byDate.delete(key); warnings.push(key+": conflicting rows, omitted");
    } else if (!conflicts.has(key)) {
      byDate.set(key, previous && previous.confidence < row.confidence ? previous : row);
    }
  }
  const rows=[...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(0,370);
  if (byDate.size > 370) warnings.push("Only the first 370 dated rows are included");
  if (rows.length < 28) warnings.push("Only a partial schedule may have been detected");
  return {ok:true, rows, warnings, sourceLength:input.length};
}
