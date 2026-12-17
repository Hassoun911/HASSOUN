"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { verifiedWallUpcoming } from "./verified-wall-countdown";

const API="https://wopt-prayer-push.wopt-windsor.workers.dev";
const STORAGE="hassoun:web-masjid-tv:v2";
// This browser's controls are not part of the remotely polled settings.
const MUTED_KEY="hassoun:web-tablet-muted-prayers:v1";
const PLAYED_KEY="hassoun:web-tablet-last-adhan:v1";
const ADHAN_AUDIO={fajr:"/masjid-tv/audio/fajr-adhan.mp3",regular:"/masjid-tv/audio/adhan.mp3"} as const;
const LOCATION_KEY="hassoun:web-tablet-location:v1";
const LOCAL_THEME_KEY="hassoun:web-tablet-local-theme:v1";
const DEVICE_KEY="hassoun:web-tablet-display-device:v2";
const DATA_URL="https://raw.githubusercontent.com/Hassoun911/HASSOUN/main/windsor_islamic_association_2026_prayer_times.json";
const PRAYERS=["fajr","dhuhr","asr","maghrib","isha"] as const;
type Prayer=typeof PRAYERS[number];
type Day=Record<Prayer,string>;
type Device={id:string;code:string;secret:string;name:string};
const EN:Record<Prayer,string>={fajr:"Fajr",dhuhr:"Dhuhr",asr:"Asr",maghrib:"Maghrib",isha:"Isha"};
const AR:Record<Prayer,string>={fajr:"الفجر",dhuhr:"الظهر",asr:"العصر",maghrib:"المغرب",isha:"العشاء"};
const FALLBACK:Day={fajr:"05:00",dhuhr:"13:30",asr:"17:00",maghrib:"20:00",isha:"21:30"};
const DEFAULT_THEME={
  pageGradientA:"#11aa91",pageGradientB:"#078f79",pageGradientAngle:160,
  clockColor:"#f6f2ff",clockOutline:"#b27b33",clockSize:1,clockFont:"Arial Black",showSeconds:true,showClockPeriod:true,
  metaColor:"#f9f4ff",metaSize:1,showLocation:true,showDate:true,
  cardGradientA:"#12aa91",cardGradientB:"#0c957f",cardGradientAngle:180,cardBorder:"#e0b761",cardRadius:28,
  arabicColor:"#fbf5ff",arabicSize:1,arabicFont:"Arial",englishColor:"#f4cb77",englishSize:1,englishFont:"Arial Black",
  prayerTimeColor:"#fbf4ff",prayerTimeSize:1,prayerTimeFont:"Arial Black",showPrayerPeriod:true,
  showPrayerLabel:true,prayerLabelText:"PRAYER",prayerLabelEmoji:"",showAdhan:true,adhanText:"Adhan On",adhanEmoji:"🔊",
  miniGradientA:"#f3ebf6",miniGradientB:"#e9e2ee",miniTextColor:"#27312f",miniNextA:"#0d8e77",miniNextB:"#087a67",miniNextText:"#ffffff",showMiniPeriod:false,
  sliderSeconds:8,showCountdown:true
};
type Theme=typeof DEFAULT_THEME;
const PALETTES = [
  { name:"Emerald", theme:{pageGradientA:"#11aa91",pageGradientB:"#078f79",pageGradientAngle:160,cardGradientA:"#0b8878",cardGradientB:"#08564e",cardBorder:"#e0b761",clockColor:"#f8fcff",clockOutline:"#72562e",englishColor:"#f7d98a",miniNextA:"#0d8e77",miniNextB:"#086457"} },
  { name:"Midnight Blue", theme:{pageGradientA:"#101735",pageGradientB:"#090e23",pageGradientAngle:160,cardGradientA:"#133779",cardGradientB:"#0c204a",cardBorder:"#719dff",clockColor:"#f4f6ff",clockOutline:"#35446d",englishColor:"#f4f6ff",miniNextA:"#106a83",miniNextB:"#125171"} }
] satisfies ReadonlyArray<{name:string;theme:Partial<Theme>}>;
const pad=(n:number)=>String(n).padStart(2,"0");
const dayKey=(d:Date)=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const mins=(v:string)=>{const m=String(v||"").match(/^(\d{1,2}):(\d{2})/);return m?Number(m[1])*60+Number(m[2]):NaN};
const timeParts=(v:string,period=true)=>{const m=String(v||"").match(/^(\d{1,2}):(\d{2})/);if(!m)return {main:v||"—",period:""};const raw=Number(m[1]);return {main:`${raw%12||12}:${m[2]}`,period:period?(raw>=12?"p.m.":"a.m."):""}};
const rand=()=>Math.random().toString(36).slice(2,10);
const makeDevice=():Device=>({id:`${Date.now().toString(36)}${rand()}${rand()}`,code:String(Math.floor(100000+Math.random()*900000)),secret:`${rand()}${rand()}${rand()}${rand()}`,name:"Hassoun Tablet Wall"});
function localSettings(){try{return JSON.parse(localStorage.getItem(STORAGE)||"{}") as Record<string,any>}catch{return {}}}
function loadLocalTheme(): Partial<Theme> {
  try {
    const value = JSON.parse(localStorage.getItem(LOCAL_THEME_KEY) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}
function localDevice(){try{const x=JSON.parse(localStorage.getItem(DEVICE_KEY)||"null");return x?.id?x as Device:null}catch{return null}}
function themeOf(s:Record<string,any>,local:Partial<Theme>){return {...DEFAULT_THEME,...(s.tabletTheme&&typeof s.tabletTheme==="object"?s.tabletTheme:{}),...local}}
function gradient(a:string,b:string,angle:number){return `linear-gradient(${Number(angle)||0}deg,${a},${b})`}

function definedPlace(value: unknown) {
  if (typeof value !== "string") return "";
  const place=value.trim();
  return !place || /^(?:mosque location not set|location not set|your masjid(?: name)?|not configured|—)$/i.test(place) ? "" : place.slice(0,100);
}
function storedMutedPrayers(): Prayer[] {
  try { const value=JSON.parse(localStorage.getItem(MUTED_KEY)||"[]");return Array.isArray(value)?PRAYERS.filter(p=>value.includes(p)):[]; } catch { return []; }
}
function verifiedTimes(value: unknown): value is Day {
  return !!value && typeof value==="object" && PRAYERS.every(p=>typeof (value as Day)[p]==="string"&&/^([01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test((value as Day)[p].trim()));
}
function fitWallClock(button: HTMLButtonElement, meter: HTMLSpanElement, limit: number) {
  const naturalWidth = meter.getBoundingClientRect().width;
  const wallHeight = button.parentElement?.clientHeight || 0;
  if (!naturalWidth || !wallHeight || !button.clientWidth) return;
  const availableWidth = Math.max(1, button.clientWidth - 10);
  const availableHeight = Math.max(1, wallHeight * .205 - 8);
  const safeLimit = Number.isFinite(limit) ? Math.max(.5, Math.min(1, limit)) : 1;
  const fit = Math.min(availableWidth * 100 / naturalWidth, availableHeight / .96) * safeLimit;
  button.style.setProperty("--ht-clock-fit", `${Math.floor(fit * 10) / 10}px`);
  button.style.setProperty("--ht-clock-row", `${Math.ceil(fit * .94 + 12)}px`);
}

export default function TabletWallDisplayMode(){
  const clockButton = useRef<HTMLButtonElement>(null);
  const clockMeter = useRef<HTMLSpanElement>(null);
  const [tablet,setTablet]=useState(false),[now,setNow]=useState(new Date()),[today,setToday]=useState<Day>(FALLBACK),[settings,setSettings]=useState<Record<string,any>>({}),[slide,setSlide]=useState(0),[menu,setMenu]=useState(false),[device,setDevice]=useState<Device|null>(null),[paired,setPaired]=useState(false);
  const [localTheme,setLocalTheme]=useState<Partial<Theme>>({});
  const [scheduleDay,setScheduleDay]=useState("");
  const [officialDays,setOfficialDays]=useState<Record<string,Day>>({});
  const [mutedPrayers,setMutedPrayers]=useState<Prayer[]>([]);
  const mutedRef=useRef<Prayer[]>([]);
  const [audioStatus,setAudioStatus]=useState<"idle"|"loading"|"ready"|"error">("idle");
  const audio=useRef<AudioContext|null>(null);
  const clips=useRef<Partial<Record<keyof typeof ADHAN_AUDIO,AudioBuffer>>>({});
  const activeAudio=useRef<{prayer:Prayer;source:AudioBufferSourceNode}|null>(null);
  const tick=useRef(Date.now());
  const lastPlayed=useRef("");
  const [localPlace,setLocalPlace]=useState("");
  const [placeDraft,setPlaceDraft]=useState("");
  const localThemeRef=useRef<Partial<Theme>>({});
  const remoteSettingsRef=useRef<Record<string,any>>({});
  useEffect(()=>{
    const enabled=new URLSearchParams(location.search).get("mode")==="tablet";setTablet(enabled);if(!enabled)return;
    document.documentElement.dataset.hassounTabletWall="1";document.body.dataset.hassounTabletWall="1";
    mutedRef.current=storedMutedPrayers();setMutedPrayers(mutedRef.current);
    try { const place=definedPlace(localStorage.getItem(LOCATION_KEY));setLocalPlace(place);setPlaceDraft(place); } catch {}
    const initial=localSettings();remoteSettingsRef.current=initial;setSettings(initial);localThemeRef.current=loadLocalTheme();setLocalTheme(localThemeRef.current);
    let d=localDevice();if(!d){d=makeDevice();localStorage.setItem(DEVICE_KEY,JSON.stringify(d))}setDevice(d);
    const clock=window.setInterval(()=>setNow(new Date()),1000);return()=>{window.clearInterval(clock);delete document.documentElement.dataset.hassounTabletWall;delete document.body.dataset.hassounTabletWall};
  },[]);
  useEffect(()=>{if(!tablet||!device)return;let dead=false,timer:number|undefined;
    const register=async()=>{try{await fetch(`${API}/masjid-displays/register`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({deviceId:device.id,pairCode:device.code,deviceSecret:device.secret,name:device.name,settings:{...remoteSettingsRef.current,displayMode:"tablet"}})})}catch{}};
    const poll=async()=>{if(dead)return;try{const r=await fetch(`${API}/masjid-displays/device/${encodeURIComponent(device.id)}?secret=${encodeURIComponent(device.secret)}`,{cache:"no-store"});if(r.status===404)await register();else if(r.ok){const data=await r.json() as {pairCode?:string;settings?:Record<string,any>;paired?:boolean;controllerCount?:number};if(data.pairCode&&/^\d{6}$/.test(data.pairCode)&&data.pairCode!==device.code){const n={...device,code:data.pairCode};setDevice(n);localStorage.setItem(DEVICE_KEY,JSON.stringify(n))}if(data.settings&&typeof data.settings==="object"){const before=remoteSettingsRef.current;const remoteTheme=data.settings.tabletTheme;const next:Record<string,any>={...before,...data.settings,...(remoteTheme&&typeof remoteTheme==="object"?{tabletTheme:{...before.tabletTheme,...remoteTheme}}:{})};if(JSON.stringify(next)!==JSON.stringify(before)){remoteSettingsRef.current=next;setSettings(next);localStorage.setItem(STORAGE,JSON.stringify(next))}}setPaired(Boolean(data.paired)||(Number(data.controllerCount)||0)>0)}}catch{}timer=window.setTimeout(poll,650)};
    void register().then(poll);return()=>{dead=true;if(timer)window.clearTimeout(timer)};
  },[tablet,device?.id]);
  const dateKey=dayKey(now);
  const localSchedule=settings.prayerSchedule?.[dateKey]?.adhan;
  useEffect(()=>{
    if(!tablet)return;
    if(verifiedTimes(localSchedule)){setToday(Object.fromEntries(PRAYERS.map(p=>[p,localSchedule[p].trim()])) as Day);setScheduleDay(dateKey);return}
    let live=true;
    setScheduleDay("");
    void fetch(DATA_URL).then(r=>r.json()).then((d:{prayer_times?:Record<string,Day>})=>{
      if(!live)return;
      if(d.prayer_times)setOfficialDays(d.prayer_times);
      const times=d.prayer_times?.[dateKey];if(verifiedTimes(times)){setToday(times);setScheduleDay(dateKey)}
    }).catch(()=>undefined);
    return ()=>{live=false};
  },[tablet,dateKey,localSchedule]);

  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate()+1);
  const nextRemote = settings.prayerSchedule?.[dayKey(tomorrow)]?.adhan;
  const nextDay = verifiedTimes(nextRemote) ? nextRemote : !verifiedTimes(localSchedule) ? officialDays[dayKey(tomorrow)] : undefined;
  const upcoming = useMemo(() => verifiedWallUpcoming(now,scheduleDay===dateKey ? today : undefined,verifiedTimes(nextDay) ? nextDay : undefined),[now,scheduleDay,dateKey,today,nextDay]);
  const next=upcoming?.prayer;
  const th=themeOf(settings,localTheme);useEffect(()=>{if(!tablet||menu)return;const timer=window.setTimeout(()=>setSlide(v=>(v+1)%5),Math.max(4,Number(th.sliderSeconds)||8)*1000);return()=>window.clearTimeout(timer)},[tablet,menu,th.sliderSeconds,slide]);
  useEffect(()=>{
    const restoreAudioPrompt=()=>{
      if(document.visibilityState==="visible"&&audio.current?.state!=="running")setAudioStatus(value=>value==="ready"?"idle":value);
    };
    document.addEventListener("visibilitychange",restoreAudioPrompt);
    return ()=>{document.removeEventListener("visibilitychange",restoreAudioPrompt);if(audio.current)void audio.current.close().catch(()=>undefined)};
  },[]);
  useEffect(()=>{
    const current=now.getTime(),previous=tick.current;tick.current=current;
    if(!tablet||audioStatus!=="ready"||scheduleDay!==dateKey||document.visibilityState!=="visible"||current-previous>15000)return;
    const ctx=audio.current;
    if(!ctx||ctx.state!=="running")return;
    const midnight=new Date(now);midnight.setHours(0,0,0,0);
    const due=PRAYERS.find(prayer=>{
      const minute=mins(today[prayer]);if(!Number.isFinite(minute))return false;
      const at=new Date(midnight);at.setHours(Math.floor(minute/60),minute%60,0,0);
      return at.getTime()>previous&&at.getTime()<=current;
    });
    if(!due||mutedRef.current.includes(due)||activeAudio.current)return;
    const key=dateKey+":"+due;
    const start=()=>{
      if(lastPlayed.current===key||mutedRef.current.includes(due))return;
      try{if(localStorage.getItem(PLAYED_KEY)===key)return}catch{}
      const buffer=clips.current[due==="fajr"?"fajr":"regular"];
      if(!buffer||ctx.state!=="running"||document.visibilityState!=="visible")return;
      const source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);
      activeAudio.current={prayer:due,source};
      source.onended=()=>{if(activeAudio.current?.source===source)activeAudio.current=null;source.disconnect()};
      source.start();
      lastPlayed.current=key;try{localStorage.setItem(PLAYED_KEY,key)}catch{}
    };
    if(navigator.locks)void navigator.locks.request("hassoun-tablet-adhan",start).catch(()=>undefined);
    else start();
  },[tablet,now,today,dateKey,scheduleDay,audioStatus]);
  const secondsVisible = th.showSeconds !== false;
  const periodVisible = false;
  const clockScale = Number(th.clockSize) || 1;
  useEffect(() => {
    if (!tablet || !clockButton.current || !clockMeter.current) return;
    const button = clockButton.current, meter = clockMeter.current;
    const fit = () => fitWallClock(button, meter, clockScale);
    fit();
    const resize = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    resize?.observe(button);
    resize?.observe(meter);
    if(button.parentElement) resize?.observe(button.parentElement);
    window.addEventListener("resize", fit);
    return () => { resize?.disconnect(); window.removeEventListener("resize", fit); };
  }, [tablet, secondsVisible, periodVisible, clockScale, th.clockFont]);
  if(!tablet)return null;
  const finalCountdown = th.showCountdown!==false && upcoming && upcoming.seconds<=600 ? upcoming : null;
  const p=PRAYERS[slide],isMuted=mutedPrayers.includes(p),pt=timeParts(today[p],false);
  const clockParts=new Intl.DateTimeFormat([], {hour:"2-digit",minute:"2-digit",second:secondsVisible?"2-digit":undefined,hour12:true}).formatToParts(now);const clockMain=`${clockParts.find(x=>x.type==="hour")?.value||""}:${clockParts.find(x=>x.type==="minute")?.value||"00"}${th.showSeconds!==false?`:${clockParts.find(x=>x.type==="second")?.value||"00"}`:""}`;const clockPeriod="";
  const date=now.toLocaleDateString([], {weekday:"short",month:"short",day:"numeric",year:"numeric"});const configuredSchedule=settings.prayerSchedule?.[dayKey(now)]?.adhan;
  const locationLabel=localPlace||definedPlace(settings.mosqueLocation)||definedPlace(settings.locationLabel)||(!configuredSchedule?"Windsor, Ontario":"");
  const showPlace=Boolean(locationLabel)&&th.showLocation!==false;
  const pairUrl=device?`https://hassoun.app/masjid-tv/pair/?device=${encodeURIComponent(device.id)}&code=${device.code}`:"";const qr=pairUrl?`https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=8&data=${encodeURIComponent(pairUrl)}`:"";
  function applyLocalTheme(next: Partial<Theme>) {
    localThemeRef.current=next;
    setLocalTheme(next);
    try { localStorage.setItem(LOCAL_THEME_KEY,JSON.stringify(next)); } catch {}
  }
  const saveTheme=(patch:Partial<Theme>)=>applyLocalTheme({...localThemeRef.current,...patch});
  const usePairedColors=()=>{
    const next={...localThemeRef.current};
    for(const key of Object.keys(PALETTES[0].theme) as Array<keyof Theme>) delete next[key];
    applyLocalTheme(next);
  };
  function togglePrayerSound(prayer:Prayer) {
    const wasMuted=mutedRef.current.includes(prayer);
    const values=wasMuted?mutedRef.current.filter(x=>x!==prayer):[...mutedRef.current,prayer];
    mutedRef.current=values;setMutedPrayers(values);
    try{localStorage.setItem(MUTED_KEY,JSON.stringify(values))}catch{}
    if(!wasMuted&&activeAudio.current?.prayer===prayer){try{activeAudio.current.source.stop()}catch{}}
  }
  async function enableTabletAudio(){
    if(audioStatus==="loading")return;
    setAudioStatus("loading");
    try{
      const BrowserAudio=window.AudioContext||(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
      if(!BrowserAudio)throw new Error("audio unsupported");
      const ctx=audio.current??new BrowserAudio();audio.current=ctx;
      await ctx.resume();
      const pairs=await Promise.all((Object.keys(ADHAN_AUDIO) as Array<keyof typeof ADHAN_AUDIO>).map(async kind=>{
        const response=await fetch(ADHAN_AUDIO[kind]);if(!response.ok)throw new Error("Adhan audio unavailable");
        return [kind,await ctx.decodeAudioData(await response.arrayBuffer())] as const;
      }));
      clips.current=Object.fromEntries(pairs);setAudioStatus("ready");
    }catch{setAudioStatus("error")}
  }
  const savePlace=()=>{const place=definedPlace(placeDraft);setLocalPlace(place);setPlaceDraft(place);try{localStorage.setItem(LOCATION_KEY,place)}catch{}};
  return <div className="ht-old-root" style={{background:gradient(th.pageGradientA,th.pageGradientB,th.pageGradientAngle)}}>
    <style>{`
.ht-menu .ht-action.ht-mode-web,.ht-menu .ht-action.ht-mode-tv{display:grid;grid-template-columns:32px 1fr 20px;align-items:center;gap:10px;text-align:left;min-height:60px;padding:10px 14px;border-radius:12px;font-size:16px;line-height:1.3}.ht-menu .ht-action.ht-mode-web{background:#f4d17b;color:#173e35;border:1px solid #ffe4a3}.ht-menu .ht-action.ht-mode-tv{background:#2563b8;color:#fff;border:1px solid #80b1f4}.ht-menu .ht-action small{display:block;font-size:12px;font-weight:500;margin-top:3px}.ht-menu .ht-action.ht-mode-web:focus-visible,.ht-menu .ht-action.ht-mode-tv:focus-visible{outline:3px solid white;outline-offset:2px}.ht-menu .ht-action.ht-mode-web:hover,.ht-menu .ht-action.ht-mode-tv:hover{filter:brightness(1.08)}

      .ht-wall-settings{position:absolute;top:1.3vh;right:2.2vw;z-index:2;width:clamp(36px,4vw,48px);height:clamp(36px,4vw,48px);display:grid;place-items:center;border:1.5px solid;border-radius:50%;background:rgba(0,45,35,.18);font-family:Arial,sans-serif;font-size:clamp(22px,2.6vw,30px);line-height:1;cursor:pointer;padding:0;touch-action:manipulation}.ht-wall-settings:hover,.ht-wall-settings:focus-visible{background:rgba(0,45,35,.5);outline:2px solid currentColor;outline-offset:2px}.ht-old-root .ht-old-meta{padding-inline:clamp(40px,5vw,60px);box-sizing:border-box;min-width:0;font-size:clamp(11px,2vw,22px)}.ht-old-meta span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

      html[data-hassoun-tablet-wall='1'],html[data-hassoun-tablet-wall='1'] body{margin:0!important;overflow:hidden!important;background:#0b9a83!important}html[data-hassoun-tablet-wall='1'] body>*:not(.ht-old-root){visibility:hidden!important}
      .ht-old-root{position:fixed;inset:0;z-index:2147483646;color:#fff;display:flex;flex-direction:column;padding:1.3vh 2.2vw 1.2vh;box-sizing:border-box;font-family:Arial,sans-serif;overflow:hidden}.ht-old-meta{height:4.5vh;text-align:center;font-size:clamp(14px,2.2vw,22px);font-weight:900;display:flex;justify-content:center;align-items:center;gap:13px;text-shadow:0 2px 2px rgba(0,0,0,.35)}.ht-old-clock{flex:0 0 20.5vh;position:relative;width:100%;min-width:0;padding:0;border:0;background:transparent;color:var(--clock);cursor:pointer;display:flex;justify-content:center;align-items:center;text-shadow:-2px -2px 0 var(--outline),2px -2px 0 var(--outline),-2px 2px 0 var(--outline),2px 2px 0 var(--outline),0 7px 0 rgba(98,72,42,.45)}.ht-clock-face{display:inline-flex;align-items:baseline;justify-content:center;gap:.12em;white-space:nowrap;line-height:.9;font-weight:1000;font-variant-numeric:tabular-nums;font-size:var(--ht-clock-fit,min(21vw,19vh));letter-spacing:-.045em}.ht-clock-meter{position:absolute;top:0;left:0;font-size:100px;visibility:hidden;pointer-events:none}.ht-old-clock-period{font-size:.38em;letter-spacing:0}.ht-old-hero{flex:1;min-height:0;border:3px solid var(--gold);border-radius:var(--radius);margin:.8vh 0 1vh;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;box-shadow:inset 0 0 0 1px rgba(255,255,255,.16)}.ht-old-label{position:absolute;top:4%;border:2px solid var(--gold);border-radius:999px;padding:7px 23px;font-size:clamp(11px,1.5vw,17px);font-weight:1000;letter-spacing:.08em;color:#f6d27e}.ht-old-ar{font-weight:1000;line-height:1;font-size:clamp(76px,14vw,145px);margin-top:4vh}.ht-old-en{font-weight:1000;font-size:clamp(52px,9vw,96px);line-height:1.05;margin-top:2vh}.ht-old-rule{width:72%;height:3px;background:linear-gradient(90deg,transparent,var(--gold) 14%,var(--gold) 86%,transparent);margin:4vh 0 2.5vh}.ht-old-prayer-time{font-size:clamp(72px,13vw,142px);font-weight:1000;line-height:1;display:flex;align-items:baseline;gap:.15em}.ht-old-prayer-period{font-size:.48em}.ht-old-adhan{position:absolute;bottom:4%;border:2px solid var(--gold);border-radius:999px;padding:7px 18px;color:#fff;font-size:clamp(12px,1.8vw,18px);font-weight:1000}.ht-old-mini{flex:0 0 12.5vh;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}.ht-old-mini button{border:2px solid rgba(100,75,92,.35);border-radius:13px;padding:5px 2px;font-weight:900;overflow:hidden}.ht-old-mini-ar{font-size:clamp(13px,2.1vw,21px)}.ht-old-mini-en{font-size:clamp(12px,1.8vw,18px)}.ht-old-mini-time{font-size:clamp(16px,2.4vw,24px);font-weight:1000;margin-top:3px}.ht-old-mini-next{font-size:8px;letter-spacing:.16em;margin-top:2px}.ht-menu-bg{position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.66);display:flex;align-items:center;justify-content:center;padding:18px}.ht-menu{width:min(94vw,720px);max-height:91vh;overflow:auto;background:#073f35;border:1px solid #70a99b;border-radius:23px;padding:20px;box-sizing:border-box;color:white}.ht-menu-head{display:flex;justify-content:space-between;gap:15px}.ht-menu h2{margin:0}.ht-menu p{margin:5px 0;color:#b8d0c9}.ht-close{width:42px;height:42px;border:0;border-radius:50%;font-size:25px;background:#20584d;color:white}.ht-section{font-size:11px;letter-spacing:.15em;color:#f2cf72;font-weight:1000;margin:18px 0 8px}.ht-pair{display:grid;grid-template-columns:130px 1fr;gap:15px;align-items:center;border:1px solid #58877b;border-radius:16px;padding:13px;background:#093329}.ht-pair img{width:130px;height:130px;border-radius:10px}.ht-code{font-size:38px;font-weight:1000;letter-spacing:.12em;color:#f5cf70}.ht-status{display:inline-block;margin-top:6px;padding:5px 9px;border-radius:999px;background:#15594b;font-size:11px;font-weight:900}.ht-row{display:grid;grid-template-columns:1fr 100px;align-items:center;gap:10px;margin:8px 0}.ht-row input[type=color]{width:100%;height:38px;border:1px solid #82a79d;border-radius:9px;background:transparent}.ht-row input[type=range]{width:100%}.ht-check{display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid #315e53;font-weight:800}.ht-action{width:100%;padding:13px;margin-top:8px;border:1px solid #699489;border-radius:12px;background:#0d5447;color:white;font-weight:900;text-align:left}

      .ht-old-hero{isolation:isolate;justify-content:center;gap:clamp(3px,1.4dvh,22px);padding:2dvh 2vw;box-sizing:border-box;overflow:hidden;box-shadow:0 7px 22px #0003,inset 0 0 0 1px #fff2}.ht-old-hero::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(ellipse at 50% 0%,#fff2 0%,transparent 65%),linear-gradient(145deg,transparent 56%,#ffffff0a 56.2%,transparent 67%)}.ht-old-ornament,.ht-old-rule{color:var(--gold);width:72%;display:flex;align-items:center;justify-content:center;gap:clamp(5px,1.5vw,15px);height:auto;margin:0;background:none;font-size:clamp(10px,1.8vw,22px)}.ht-old-ornament::before,.ht-old-ornament::after,.ht-old-rule::before,.ht-old-rule::after{content:"";height:1px;flex:1;background:linear-gradient(90deg,transparent,currentColor)}.ht-old-ornament::after,.ht-old-rule::after{transform:scaleX(-1)}.ht-old-label,.ht-old-adhan{position:static;padding:clamp(3px,.7dvh,8px) clamp(10px,2vw,24px);font-size:clamp(10px,1.65vw,19px);border-width:1px;color:#fff3ca}.ht-old-ar,.ht-old-en{margin:0;text-shadow:0 3px 10px #0006;max-width:100%}.ht-old-ar{font-size:clamp(32px,min(14vw,10dvh),145px);line-height:1.16}.ht-old-en{font-size:clamp(23px,min(9vw,6.7dvh),96px);line-height:1.08}.ht-old-prayer-time{font-size:clamp(38px,min(14vw,11dvh),142px);text-shadow:0 3px 10px #0006}.ht-old-mini button{min-width:0;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:clamp(1px,.4dvh,5px);box-shadow:0 2px 8px #0002}.ht-old-mini-icon{font-size:clamp(10px,min(2.1vw,2dvh),21px);line-height:1}.ht-old-mini time{font-size:clamp(14px,min(3.6vw,3dvh),30px);line-height:1;font-weight:1000;white-space:nowrap}.ht-old-mini-ar,.ht-old-mini-en{font-size:clamp(9px,min(2.3vw,2dvh),22px);line-height:1.15}.ht-old-mini-next{margin:0;font-size:clamp(7px,1.3vw,12px);line-height:1.1;letter-spacing:.05em}.ht-old-mini button:focus-visible,.ht-close:focus-visible,.ht-preset:focus-visible{outline:2px solid white;outline-offset:2px}.ht-presets{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:10px 0}.ht-preset{border:1px solid #87a9ab;border-radius:11px;color:white;font-weight:800;padding:10px 7px;min-height:44px;text-shadow:0 1px 3px #000}.ht-preset[aria-pressed=true]{outline:2px solid #f8d980;outline-offset:2px}.ht-local-tip{font-size:12px}.ht-reset-theme{background:none;color:#ffe4a3;border:0;padding:9px 0;text-decoration:underline;text-underline-offset:3px;cursor:pointer}.ht-menu h2{font-size:20px}.ht-menu input{accent-color:#f2cf72}.ht-row output{font-size:12px;font-variant-numeric:tabular-nums}.ht-preview{height:30px;border-radius:8px;border:1px solid #ffffff75;margin:10px 0}.ht-color-value{display:flex;flex-direction:column;align-items:center;gap:3px}
      .ht-final-countdown{width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(4px,1.2dvh,18px);min-height:0}.ht-final-name{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;column-gap:12px;line-height:1.1;font-size:clamp(19px,5dvh,72px);font-weight:800;text-align:center}.ht-final-digits{line-height:1;font-size:clamp(42px,min(22vw,19dvh),260px);letter-spacing:-.035em;font-weight:900;font-variant-numeric:tabular-nums;animation:htUrgentText 1.65s ease-in-out infinite}.ht-final-progress{height:clamp(4px,1dvh,9px);width:min(76%,560px);background:#ffffff40;border-radius:99px;overflow:hidden}.ht-final-progress i{display:block;height:100%;background:var(--gold);border-radius:99px}.ht-old-mini button[data-urgent=true]{border-color:#ff655c!important;animation:htUrgentBorder 1.65s ease-in-out infinite}@keyframes htUrgentText{50%{opacity:.72}}@keyframes htUrgentBorder{50%{box-shadow:inset 0 0 0 1px #ff655c}}@media(prefers-reduced-motion:reduce){.ht-final-digits,.ht-old-mini button[data-urgent=true]{animation:none}}
      @media(max-height:560px){.ht-old-hero{gap:3px;padding:4px}.ht-old-ornament{display:none}.ht-old-mini{flex-basis:max(69px,12.5vh)}.ht-old-mini-icon{display:none}.ht-old-mini button{padding-block:2px}.ht-old-en{font-size:clamp(20px,5.5dvh,52px)}.ht-old-prayer-time{font-size:clamp(32px,8dvh,64px)}}

      .ht-old-root .ht-old-meta{height:auto;min-height:clamp(23px,3dvh,34px);flex:0 0 auto;gap:clamp(5px,1.6vw,13px);font-size:clamp(11px,2.2vw,22px)}.ht-old-root .ht-old-meta .ht-place{flex:0 1 auto}.ht-old-root .ht-old-meta time{flex:0 0 auto;white-space:nowrap}.ht-old-clock{flex:0 0 var(--ht-clock-row,20.5dvh);align-items:flex-start;padding-top:3px;box-sizing:border-box}.ht-old-hero{margin-top:clamp(5px,.9dvh,12px)}.ht-place-form{display:grid;grid-template-columns:1fr auto;align-items:end;gap:8px;margin:8px 0}.ht-place-form label{display:grid;gap:5px;min-width:0}.ht-place-form input{box-sizing:border-box;width:100%;min-height:40px;padding:7px 10px;background:#082d29;border:1px solid #87a9ab;border-radius:9px;color:#fff;font:inherit}.ht-place-form button{min-height:40px;border:1px solid #efd27f;border-radius:9px;background:#f4d17b;color:#173e35;font-weight:800;padding:5px 10px}

      .ht-old-adhan{background:#062b3a66;cursor:pointer;min-height:32px;touch-action:manipulation}.ht-old-adhan[aria-pressed=false]{background:#120f226b}.ht-audio-actions{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:5px 9px}.ht-audio-enable{border:0;background:none;color:#fff;text-decoration:underline;cursor:pointer;min-height:30px;font-size:clamp(10px,1.4vw,16px);font-weight:750}.ht-audio-enable:disabled{cursor:wait;text-decoration:none}.ht-old-mini button[aria-pressed=true]{outline:2px solid var(--wall-active,#fff);outline-offset:-4px}.ht-old-adhan:focus-visible,.ht-audio-enable:focus-visible{outline:2px solid #fff;outline-offset:3px}
    `}</style>
    {showPlace||th.showDate!==false?<div className="ht-old-meta" style={{color:th.metaColor,fontSize:`calc(clamp(11px,2.2vw,22px) * ${Number(th.metaSize)||1})`}}>{showPlace?<span className="ht-place" title={locationLabel}>✦ {locationLabel}</span>:null}{showPlace&&th.showDate!==false?<span aria-hidden="true">|</span>:null}{th.showDate!==false?<time dateTime={dayKey(now)}>▣ {date}</time>:null}</div>:null}
    <button type="button" className="ht-wall-settings" aria-label="Open display settings — فتح الإعدادات" title="Display settings • الإعدادات" onClick={()=>setMenu(true)} style={{color:th.cardBorder,borderColor:th.cardBorder}}>⚙</button>
    <button ref={clockButton} aria-label="Open display settings" title="Tap clock for settings" className="ht-old-clock" onClick={()=>setMenu(true)} style={{["--clock" as any]:th.clockColor,["--outline" as any]:th.clockOutline,fontFamily:`${th.clockFont}, Arial, sans-serif`}}>
      <span className="ht-clock-face"><span>{clockMain}</span>{clockPeriod?<span className="ht-old-clock-period">{clockPeriod}</span>:null}</span>
      <span aria-hidden="true" ref={clockMeter} className="ht-clock-face ht-clock-meter"><span>{secondsVisible?"00:00:00":"00:00"}</span>{clockPeriod?<span className="ht-old-clock-period">{clockPeriod}</span>:null}</span>
    </button>
    <div className="ht-old-hero" style={{["--gold" as any]:th.cardBorder,["--radius" as any]:`${Number(th.cardRadius)||28}px`,background:gradient(th.cardGradientA,th.cardGradientB,th.cardGradientAngle)}}>
      {finalCountdown ? <div className="ht-final-countdown" data-testid="tablet-web-final-countdown">
        <div className="ht-final-name"><b lang="ar" dir="rtl" style={{color:th.arabicColor,fontFamily:th.arabicFont}}>{AR[finalCountdown.prayer]}</b><span style={{color:th.englishColor,fontFamily:th.englishFont}}>{EN[finalCountdown.prayer]}{finalCountdown.tomorrow ? " · Tomorrow" : ""}</span></div>
        <div className="ht-final-digits" role="timer" aria-label="Time left until next prayer" style={{color:th.prayerTimeColor,fontFamily:th.prayerTimeFont}}>{finalCountdown.text}</div>
        <div className="ht-final-progress" aria-hidden="true"><i style={{width:`${finalCountdown.seconds / 6}%`}}/></div>
      </div> : <>      <div className="ht-old-ornament" aria-hidden="true">◆</div>{th.showPrayerLabel!==false?<div className="ht-old-label">{th.prayerLabelEmoji||""}{th.prayerLabelText||"PRAYER"}</div>:null}<div className="ht-old-ar" lang="ar" dir="rtl" style={{color:th.arabicColor,fontFamily:th.arabicFont,transform:`scale(${Number(th.arabicSize)||1})`}}>{AR[p]}</div><div className="ht-old-en" style={{color:th.englishColor,fontFamily:`${th.englishFont}, Arial, sans-serif`,transform:`scale(${Number(th.englishSize)||1})`}}>{EN[p]}</div><div className="ht-old-rule" aria-hidden="true">✧</div><div className="ht-old-prayer-time" style={{color:th.prayerTimeColor,fontFamily:`${th.prayerTimeFont}, Arial, sans-serif`,transform:`scale(${Number(th.prayerTimeSize)||1})`}}><span>{pt.main}</span>{pt.period?<span className="ht-old-prayer-period">{pt.period}</span>:null}</div>{th.showAdhan!==false?<div className="ht-audio-actions"><button type="button" className="ht-old-adhan" aria-label={`Adhan for ${EN[p]}`} aria-pressed={!isMuted} onClick={()=>togglePrayerSound(p)}>{isMuted?"🔇 Adhan Off":`${th.adhanEmoji||"🔊"} ${th.adhanText||"Adhan On"}`}</button>{audioStatus!=="ready"?<button className="ht-audio-enable" type="button" disabled={audioStatus==="loading"} onClick={()=>void enableTabletAudio()}>{audioStatus==="error"?"Retry browser sound":audioStatus==="loading"?"Loading sound…":"Enable browser sound"}</button>:null}</div>:null}</>}
    </div>
    <div className="ht-old-mini">{PRAYERS.map((x,i)=>{const n=x===next,tm=timeParts(n&&upcoming?.tomorrow&&verifiedTimes(nextDay)?nextDay[x]:today[x],false);return <button key={x} type="button" aria-pressed={x===p} data-urgent={n&&Boolean(finalCountdown)} onClick={()=>setSlide(i)} style={{["--wall-active" as any]:th.cardBorder,background:gradient(n?th.miniNextA:th.miniGradientA,n?th.miniNextB:th.miniGradientB,180),color:n?th.miniNextText:th.miniTextColor,borderColor:n?th.cardBorder:undefined}}><span className="ht-old-mini-ar" lang="ar" dir="rtl">{AR[x]}</span><span className="ht-old-mini-en">{EN[x]}</span><span className="ht-old-mini-icon" aria-hidden="true">{{fajr:"☾",dhuhr:"☀",asr:"◐",maghrib:"◒",isha:"☾"}[x]}</span><time>{tm.main}{tm.period?<small> {tm.period}</small>:null}</time>{n?<div className="ht-old-mini-next">NEXT</div>:null}</button>})}</div>
    {menu?<div className="ht-menu-bg" onMouseDown={e=>{if(e.currentTarget===e.target)setMenu(false)}}><div className="ht-menu" role="dialog" aria-modal="true" aria-labelledby="ht-wall-title" onKeyDown={e=>{if(e.key==="Escape")setMenu(false)}}><div className="ht-menu-head"><div><h2 id="ht-wall-title">Tablet Wall Display</h2><p>Change colors on this screen, or pair it with Hassoun for remote controls.</p></div><button className="ht-close" aria-label="Close display settings" autoFocus onClick={()=>setMenu(false)}>×</button></div><div className="ht-section">CONNECT THIS TABLET / IPAD</div><div className="ht-pair">{qr?<img src={qr} alt="Pairing QR code"/>:null}<div><div>Scan in Hassoun → Settings → Displays → Connect Display</div><div className="ht-code">{device?.code||"------"}</div><span className="ht-status">{paired?"● CONNECTED · LIVE":"○ WAITING FOR APP"}</span><div style={{marginTop:6,fontSize:11,color:"#a9c9c0"}}>You can also enter this 6-digit code manually in the app.</div></div></div><div className="ht-section">QUICK LOCAL CONTROLS</div><label className="ht-check"><span>Show clock seconds</span><input type="checkbox" checked={th.showSeconds!==false} onChange={e=>saveTheme({showSeconds:e.target.checked})}/></label><label className="ht-check"><span>Show Adhan badge</span><input type="checkbox" checked={th.showAdhan!==false} onChange={e=>saveTheme({showAdhan:e.target.checked})}/></label><form className="ht-place-form" onSubmit={e=>{e.preventDefault();savePlace()}}><label>City or mosque label<input type="text" maxLength={100} value={placeDraft} onChange={e=>setPlaceDraft(e.currentTarget.value)} placeholder={locationLabel||"Use paired display location"}/></label><button type="submit">Save label</button></form><p className="ht-local-tip">Leave blank to use the display’s configured location. This label does not change prayer times.</p><div className="ht-section">APPEARANCE</div><p className="ht-local-tip">Changes preview live and stay saved on this screen.</p><div className="ht-presets">{PALETTES.map(({name,theme})=><button key={name} className="ht-preset" type="button" aria-pressed={th.pageGradientA===theme.pageGradientA&&th.pageGradientB===theme.pageGradientB&&th.cardGradientA===theme.cardGradientA&&th.cardGradientB===theme.cardGradientB} style={{background:gradient(theme.pageGradientA,theme.cardGradientA,160)}} onClick={()=>saveTheme(theme)}>{name}</button>)}</div><div className="ht-preview" aria-label="Page background preview" style={{background:gradient(th.pageGradientA,th.pageGradientB,th.pageGradientAngle)}}/>{([["Page color 1","pageGradientA"],["Page color 2","pageGradientB"],["Prayer card color 1","cardGradientA"],["Prayer card color 2","cardGradientB"]] as const).map(([label,key])=><label className="ht-row" key={key}><span>{label}</span><span className="ht-color-value"><input aria-label={label} type="color" value={/^#[0-9a-f]{6}$/i.test(th[key])?th[key]:DEFAULT_THEME[key]} onInput={e=>saveTheme({[key]:e.currentTarget.value})} onChange={e=>saveTheme({[key]:e.currentTarget.value})}/><output>{th[key]}</output></span></label>)}<label className="ht-row"><span>Gradient direction</span><input type="range" min="0" max="360" value={th.pageGradientAngle} onChange={e=>saveTheme({pageGradientAngle:Number(e.target.value)})}/></label><button type="button" className="ht-reset-theme" onClick={usePairedColors}>{paired?"Use paired app colors":"Restore default colors"}</button><button className="ht-action ht-mode-web" onClick={()=>{sessionStorage.setItem("hassoun-web-force-website-session","1");location.href="/?mode=web"}}><span aria-hidden="true" style={{fontSize:24}}>◎</span><span><strong>Website Mode</strong><small>Return to the main website</small></span><span aria-hidden="true">›</span></button><button className="ht-action ht-mode-tv" onClick={()=>{sessionStorage.removeItem("hassoun-web-force-website-session");location.href="/masjid-tv/?mode=tv&activate=1"}}><span aria-hidden="true" style={{fontSize:24}}>▣</span><span><strong>TV Display Mode</strong><small>Switch to the mosque TV display</small></span><span aria-hidden="true">›</span></button></div></div>:null}
  </div>;
}
