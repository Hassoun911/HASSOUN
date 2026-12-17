const PRAYERS = ["fajr","dhuhr","asr","maghrib","isha"] as const;
type Prayer=typeof PRAYERS[number];
type Day=Partial<Record<Prayer,string>>;
type RemoteDays=Record<string,{adhan?:Day}>;
const pad=(n:number)=>String(n).padStart(2,"0");
const dayKey=(date:Date)=>`${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;

export function tabletWebClock(date: Date, showSeconds: boolean) {
  const base = `${pad(date.getHours() % 12 || 12)}:${pad(date.getMinutes())}`;
  return showSeconds ? `${base}:${pad(date.getSeconds())}` : base;
}

export function tabletFinalCountdown(now: Date, remote: RemoteDays | undefined, official: Record<string,Day>) {
  for (const offset of [0,1]) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const key = dayKey(day);
    const times = remote?.[key]?.adhan ?? official[key];
    for (const prayer of PRAYERS) {
      const m = /^(\d{1,2}):(\d{2})$/.exec(times?.[prayer] ?? "");
      if (!m || +m[1] > 23 || +m[2] > 59) continue;
      const due = new Date(day.getFullYear(),day.getMonth(),day.getDate(),+m[1],+m[2]);
      const seconds = Math.ceil((due.getTime() - now.getTime()) / 1000);
      // Let the existing prayer display show the prayer at its appointed time.
      if (seconds > -300 && seconds <= 0) return null;
      if (seconds > 0 && seconds <= 600) return { prayer, seconds, text:`${pad(Math.floor(seconds/60))}:${pad(seconds%60)}` };
    }
  }
  return null;
}

export function webDisplayViewportMode(mode: string | null, width: number, height: number) {
  if (mode !== "tablet" && mode !== "tv") return mode;
  if (height > width) return "tablet";
  if (width >= 1000 && width >= 1.4 * height) return "tv";
  return mode;
}
