"use client";

import { useEffect, useMemo, useState } from "react";
import { tabletFinalCountdown, tabletWebClock, webDisplayViewportMode } from "./tablet-countdown";

const API="https://wopt-prayer-push.wopt-windsor.workers.dev";
const STORAGE="hassoun:web-masjid-tv:v2";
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
  clockColor:"#f6f2ff",clockOutline:"#b27b33",clockSize:1,clockFont:"Arial Black",showSeconds:true,
  metaColor:"#f9f4ff",metaSize:1,showLocation:true,showDate:true,
  cardGradientA:"#12aa91",cardGradientB:"#0c957f",cardGradientAngle:180,cardBorder:"#e0b761",cardRadius:28,
  arabicColor:"#fbf5ff",arabicSize:1,arabicFont:"Arial",englishColor:"#f4cb77",englishSize:1,englishFont:"Arial Black",
  prayerTimeColor:"#fbf4ff",prayerTimeSize:1,prayerTimeFont:"Arial Black",showPrayerPeriod:true,
  showPrayerLabel:true,prayerLabelText:"PRAYER",prayerLabelEmoji:"",showAdhan:true,adhanText:"Adhan On",adhanEmoji:"🔊",
  miniGradientA:"#f3ebf6",miniGradientB:"#e9e2ee",miniTextColor:"#27312f",miniNextA:"#0d8e77",miniNextB:"#087a67",miniNextText:"#ffffff",showMiniPeriod:false,
  sliderSeconds:8
};
const pad=(n:number)=>String(n).padStart(2,"0");
const dayKey=(d:Date)=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const mins=(v:string)=>{const m=String(v||"").match(/^(\d{1,2}):(\d{2})/);return m?Number(m[1])*60+Number(m[2]):NaN};
const timeParts=(v:string,period=true)=>{const m=String(v||"").match(/^(\d{1,2}):(\d{2})/);if(!m)return {main:v||"—",period:""};const raw=Number(m[1]);return {main:`${raw%12||12}:${m[2]}`,period:period?(raw>=12?"p.m.":"a.m."):""}};
const rand=()=>Math.random().toString(36).slice(2,10);
const makeDevice=():Device=>({id:`${Date.now().toString(36)}${rand()}${rand()}`,code:String(Math.floor(100000+Math.random()*900000)),secret:`${rand()}${rand()}${rand()}${rand()}`,name:"Hassoun Tablet Wall"});
function localSettings(){try{return JSON.parse(localStorage.getItem(STORAGE)||"{}") as Record<string,any>}catch{return {}}}
function localDevice(){try{const x=JSON.parse(localStorage.getItem(DEVICE_KEY)||"null");return x?.id?x as Device:null}catch{return null}}
function themeOf(s:Record<string,any>){return {...DEFAULT_THEME,...(s.tabletTheme&&typeof s.tabletTheme==="object"?s.tabletTheme:{})}}
function gradient(a:string,b:string,angle:number){return `linear-gradient(${Number(angle)||0}deg,${a},${b})`}

export default function TabletWallDisplayMode(){
  const [tablet,setTablet]=useState(false),[now,setNow]=useState(new Date()),[today,setToday]=useState<Day>(FALLBACK),[settings,setSettings]=useState<Record<string,any>>({}),[slide,setSlide]=useState(0),[menu,setMenu]=useState(false),[device,setDevice]=useState<Device|null>(null),[paired,setPaired]=useState(false);
  const [officialDays,setOfficialDays]=useState<Record<string,Day>>({});
  useEffect(()=>{
    const current = new URLSearchParams(location.search).get("mode");
    if (current !== "tablet" && current !== "tv") return;
    let pending: number | undefined;
    function syncViewport() {
      const next = webDisplayViewportMode(current, window.innerWidth, window.innerHeight);
      if (!next || next === current) return;
      const url = new URL(location.href);
      url.searchParams.set("mode", next);
      if (next === "tv") url.searchParams.set("activate", "1");
      else url.searchParams.delete("activate");
      location.replace(url.href);
    }
    function onResize() {
      window.clearTimeout(pending);
      pending = window.setTimeout(syncViewport, 160);
    }
    syncViewport();
    window.addEventListener("resize", onResize);
    return () => { window.clearTimeout(pending); window.removeEventListener("resize", onResize); };
  }, []);
  useEffect(()=>{
    const enabled=new URLSearchParams(location.search).get("mode")==="tablet";setTablet(enabled);if(!enabled)return;
    document.documentElement.dataset.hassounTabletWall="1";document.body.dataset.hassounTabletWall="1";
    const initial=localSettings();setSettings(initial);const schedule=initial.prayerSchedule&&typeof initial.prayerSchedule==="object"?initial.prayerSchedule:{};const row=schedule[dayKey(new Date())]?.adhan;
    if(row&&PRAYERS.every(p=>row[p]))setToday(row as Day);void fetch(DATA_URL).then(r=>r.json()).then((d:{prayer_times?:Record<string,Day>})=>{const days=d.prayer_times??{};setOfficialDays(days);const x=days[dayKey(new Date())];if(x&&!row)setToday(x)}).catch(()=>undefined);
    let d=localDevice();if(!d){d=makeDevice();localStorage.setItem(DEVICE_KEY,JSON.stringify(d))}setDevice(d);
    const clock=window.setInterval(()=>setNow(new Date()),1000);return()=>{window.clearInterval(clock);delete document.documentElement.dataset.hassounTabletWall;delete document.body.dataset.hassounTabletWall};
  },[]);
  useEffect(()=>{if(!tablet||!device)return;let dead=false,timer:number|undefined;
    const register=async()=>{try{await fetch(`${API}/masjid-displays/register`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({deviceId:device.id,pairCode:device.code,deviceSecret:device.secret,name:device.name,settings:{...settings,displayMode:"tablet"}})})}catch{}};
    const poll=async()=>{if(dead)return;try{const r=await fetch(`${API}/masjid-displays/device/${encodeURIComponent(device.id)}?secret=${encodeURIComponent(device.secret)}`,{cache:"no-store"});if(r.status===404)await register();else if(r.ok){const data=await r.json() as {pairCode?:string;settings?:Record<string,any>;paired?:boolean;controllerCount?:number};if(data.pairCode&&/^\d{6}$/.test(data.pairCode)&&data.pairCode!==device.code){const n={...device,code:data.pairCode};setDevice(n);localStorage.setItem(DEVICE_KEY,JSON.stringify(n))}if(data.settings&&typeof data.settings==="object"){const next={...localSettings(),...data.settings};setSettings(next);localStorage.setItem(STORAGE,JSON.stringify(next));const rr=next.prayerSchedule?.[dayKey(new Date())]?.adhan;if(rr)setToday(rr)}setPaired(Boolean(data.paired)||(Number(data.controllerCount)||0)>0)}}catch{}timer=window.setTimeout(poll,650)};
    void register().then(poll);return()=>{dead=true;if(timer)window.clearTimeout(timer)};
  },[tablet,device?.id]);
  const next=useMemo<Prayer>(()=>{const n=now.getHours()*60+now.getMinutes();for(const p of PRAYERS){const m=mins(today[p]);if(Number.isFinite(m)&&m>n)return p}return "fajr"},[now,today]);
  const th=themeOf(settings);useEffect(()=>{if(!tablet)return;const id=window.setInterval(()=>setSlide(v=>(v+1)%5),Math.max(4,Number(th.sliderSeconds)||8)*1000);return()=>window.clearInterval(id)},[tablet,th.sliderSeconds]);
  const finalCountdown=settings.tabletTheme?.showCountdown===false ? null : tabletFinalCountdown(now,settings.prayerSchedule,officialDays);
  if(!tablet)return null;
  const p=PRAYERS[slide],isNext=p===next,pt=timeParts(today[p],th.showPrayerPeriod!==false);
  const clockMain=tabletWebClock(now,th.showSeconds!==false);
  const date=now.toLocaleDateString([], {weekday:"short",month:"short",day:"numeric",year:"numeric"});const locationLabel=String(settings.mosqueLocation||settings.locationLabel||"Windsor, Ontario");
  const pairUrl=device?`https://hassoun.app/masjid-tv/pair/?device=${encodeURIComponent(device.id)}&code=${device.code}`:"";const qr=pairUrl?`https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=8&data=${encodeURIComponent(pairUrl)}`:"";
  const saveTheme=(patch:Record<string,any>)=>{const next={...localSettings(),tabletTheme:{...themeOf(localSettings()),...patch}};localStorage.setItem(STORAGE,JSON.stringify(next));setSettings(next)};
  return <div className="ht-old-root" style={{background:gradient(th.pageGradientA,th.pageGradientB,th.pageGradientAngle)}}>
    <style>{`
.ht-menu .ht-action.ht-mode-web,.ht-menu .ht-action.ht-mode-tv{display:grid;grid-template-columns:32px 1fr 20px;align-items:center;gap:10px;text-align:left;min-height:60px;padding:10px 14px;border-radius:12px;font-size:16px;line-height:1.3}.ht-menu .ht-action.ht-mode-web{background:#f4d17b;color:#173e35;border:1px solid #ffe4a3}.ht-menu .ht-action.ht-mode-tv{background:#2563b8;color:#fff;border:1px solid #80b1f4}.ht-menu .ht-action small{display:block;font-size:12px;font-weight:500;margin-top:3px}.ht-menu .ht-action.ht-mode-web:focus-visible,.ht-menu .ht-action.ht-mode-tv:focus-visible{outline:3px solid white;outline-offset:2px}.ht-menu .ht-action.ht-mode-web:hover,.ht-menu .ht-action.ht-mode-tv:hover{filter:brightness(1.08)}

      .ht-wall-settings{position:absolute;top:1.3vh;right:2.2vw;z-index:2;width:clamp(36px,4vw,48px);height:clamp(36px,4vw,48px);display:grid;place-items:center;border:1.5px solid;border-radius:50%;background:rgba(0,45,35,.18);font-family:Arial,sans-serif;font-size:clamp(22px,2.6vw,30px);line-height:1;cursor:pointer;padding:0;touch-action:manipulation}.ht-wall-settings:hover,.ht-wall-settings:focus-visible{background:rgba(0,45,35,.5);outline:2px solid currentColor;outline-offset:2px}.ht-old-root .ht-old-meta{padding-inline:clamp(40px,5vw,60px);box-sizing:border-box;min-width:0;font-size:clamp(11px,2vw,22px)}.ht-old-meta span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

      html[data-hassoun-tablet-wall='1'],html[data-hassoun-tablet-wall='1'] body{margin:0!important;overflow:hidden!important;background:#0b9a83!important}html[data-hassoun-tablet-wall='1'] body>*:not(.ht-old-root){visibility:hidden!important}
      .ht-old-root{position:fixed;inset:0;z-index:2147483646;color:#fff;display:flex;flex-direction:column;padding:1.3vh 2.2vw 1.2vh;box-sizing:border-box;font-family:Arial,sans-serif;overflow:hidden}.ht-old-meta{height:4.5vh;text-align:center;font-size:clamp(14px,2.2vw,22px);font-weight:900;display:flex;justify-content:center;align-items:center;gap:13px;text-shadow:0 2px 2px rgba(0,0,0,.35)}.ht-old-clock{height:17vh;border:0;background:transparent;color:var(--clock);cursor:pointer;display:flex;justify-content:center;align-items:center;gap:.2em;line-height:.88;font-weight:1000;letter-spacing:-.055em;text-shadow:-2px -2px 0 var(--outline),2px -2px 0 var(--outline),-2px 2px 0 var(--outline),2px 2px 0 var(--outline),0 7px 0 rgba(98,72,42,.45)}.ht-old-clock-main{font-size:clamp(88px,18vw,188px)}.ht-old-clock-period{font-size:clamp(40px,7vw,76px);letter-spacing:0}.ht-old-hero{flex:1;min-height:0;border:3px solid var(--gold);border-radius:var(--radius);margin:.8vh 0 1vh;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;box-shadow:inset 0 0 0 1px rgba(255,255,255,.16)}.ht-old-label{position:absolute;top:4%;border:2px solid var(--gold);border-radius:999px;padding:7px 23px;font-size:clamp(11px,1.5vw,17px);font-weight:1000;letter-spacing:.08em;color:#f6d27e}.ht-old-ar{font-weight:1000;line-height:1;font-size:clamp(76px,14vw,145px);margin-top:4vh}.ht-old-en{font-weight:1000;font-size:clamp(52px,9vw,96px);line-height:1.05;margin-top:2vh}.ht-old-rule{width:72%;height:3px;background:linear-gradient(90deg,transparent,var(--gold) 14%,var(--gold) 86%,transparent);margin:4vh 0 2.5vh}.ht-old-prayer-time{font-size:clamp(72px,13vw,142px);font-weight:1000;line-height:1;display:flex;align-items:baseline;gap:.15em}.ht-old-prayer-period{font-size:.48em}.ht-old-adhan{position:absolute;bottom:4%;border:2px solid var(--gold);border-radius:999px;padding:7px 18px;color:#fff;font-size:clamp(12px,1.8vw,18px);font-weight:1000}.ht-old-mini{height:12.5vh;display:grid;grid-template-columns:repeat(5,1fr);gap:6px}.ht-old-mini button{border:2px solid rgba(100,75,92,.35);border-radius:13px;padding:5px 2px;font-weight:900;overflow:hidden}.ht-old-mini-ar{font-size:clamp(13px,2.1vw,21px)}.ht-old-mini-en{font-size:clamp(12px,1.8vw,18px)}.ht-old-mini-time{font-size:clamp(16px,2.4vw,24px);font-weight:1000;margin-top:3px}.ht-old-mini-next{font-size:8px;letter-spacing:.16em;margin-top:2px}.ht-menu-bg{position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.66);display:flex;align-items:center;justify-content:center;padding:18px}.ht-menu{width:min(94vw,720px);max-height:91vh;overflow:auto;background:#073f35;border:1px solid #70a99b;border-radius:23px;padding:20px;box-sizing:border-box;color:white}.ht-menu-head{display:flex;justify-content:space-between;gap:15px}.ht-menu h2{margin:0}.ht-menu p{margin:5px 0;color:#b8d0c9}.ht-close{width:42px;height:42px;border:0;border-radius:50%;font-size:25px;background:#20584d;color:white}.ht-section{font-size:11px;letter-spacing:.15em;color:#f2cf72;font-weight:1000;margin:18px 0 8px}.ht-pair{display:grid;grid-template-columns:130px 1fr;gap:15px;align-items:center;border:1px solid #58877b;border-radius:16px;padding:13px;background:#093329}.ht-pair img{width:130px;height:130px;border-radius:10px}.ht-code{font-size:38px;font-weight:1000;letter-spacing:.12em;color:#f5cf70}.ht-status{display:inline-block;margin-top:6px;padding:5px 9px;border-radius:999px;background:#15594b;font-size:11px;font-weight:900}.ht-row{display:grid;grid-template-columns:1fr 100px;align-items:center;gap:10px;margin:8px 0}.ht-row input[type=color]{width:100%;height:38px;border:1px solid #82a79d;border-radius:9px;background:transparent}.ht-row input[type=range]{width:100%}.ht-check{display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid #315e53;font-weight:800}.ht-action{width:100%;padding:13px;margin-top:8px;border:1px solid #699489;border-radius:12px;background:#0d5447;color:white;font-weight:900;text-align:left}

      .ht-old-root{height:100dvh;padding-top:max(1.3dvh,env(safe-area-inset-top));padding-bottom:max(1.2dvh,env(safe-area-inset-bottom));--clock-band:clamp(40px,min(25vw,24dvh),30dvh);--mini-band:clamp(58px,17dvh,155px)}
      .ht-old-meta{flex:0 0 auto;min-height:27px}
      .ht-old-clock{height:var(--clock-band);min-height:0;width:100%;flex:0 0 auto;transform:none!important}
      .ht-old-clock-main{width:100%;display:flex;align-items:center;font-size:min(25vw,var(--clock-band));font-variant-numeric:tabular-nums;direction:ltr}
      .ht-old-clock-main[data-seconds="false"]{font-size:min(37vw,var(--clock-band))}
      .ht-clock-digits{flex:1;min-width:0;text-align:center}.ht-clock-colon{flex:.26;text-align:center}
      .ht-old-hero{flex:1 1 0;min-height:0;overflow:hidden}
      .ht-old-mini{height:var(--mini-band);min-height:0;flex:0 0 var(--mini-band);grid-template-columns:repeat(5,minmax(0,1fr))}
      .ht-old-mini button{min-width:0;min-height:0;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:2px}
      .ht-old-mini-ar,.ht-old-mini-en{font-size:clamp(9px,min(2.8vw,3.1dvh),21px);white-space:nowrap}
      .ht-old-mini-time{font-size:clamp(12px,min(3.4vw,3.85dvh),26px);white-space:nowrap;margin-top:1px}
      .ht-old-mini-next{font-size:clamp(6px,1.15dvh,9px);margin-top:0}
      .ht-final-countdown{flex:1;min-height:0;width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(3px,1.1vh,14px);text-align:center}
      .ht-final-label{color:var(--gold);font-size:clamp(11px,2.4vh,20px);font-weight:900;letter-spacing:.08em}
      .ht-final-ar,.ht-final-en{font-size:clamp(19px,5vh,54px);line-height:1.12;font-weight:900}
      .ht-final-en{font-size:clamp(17px,4vh,42px)}
      .ht-final-digits{font-size:clamp(42px,min(23vw,20vh),230px);line-height:1;font-variant-numeric:tabular-nums;font-weight:900;animation:ht-final-pulse 1.7s ease-in-out infinite}
      .ht-final-progress{width:min(76%,540px);display:flex;gap:5px;direction:ltr;margin-top:.5vh}
      .ht-final-progress span{flex:1;height:clamp(5px,1vh,10px);background:rgba(255,255,255,.22);border-radius:100px;overflow:hidden}
      .ht-final-progress i{display:block;height:100%;background:var(--gold);border-radius:inherit}
      @keyframes ht-final-pulse{0%,100%{opacity:1}50%{opacity:.76}}
      @media(prefers-reduced-motion:reduce){.ht-final-digits{animation:none}}
    `}</style>
    {th.showLocation!==false||th.showDate!==false?<div className="ht-old-meta" style={{color:th.metaColor,fontSize:`calc(clamp(14px,2.2vw,22px) * ${Number(th.metaSize)||1})`}}>{th.showLocation!==false?<span>✦ {locationLabel}</span>:null}{th.showLocation!==false&&th.showDate!==false?<span>|</span>:null}{th.showDate!==false?<span>▣ {date}</span>:null}</div>:null}
    <button type="button" className="ht-wall-settings" aria-label="Open display settings — فتح الإعدادات" title="Display settings • الإعدادات" onClick={()=>setMenu(true)} style={{color:th.cardBorder,borderColor:th.cardBorder}}>⚙</button>
    <button aria-label="Open display settings" title="Tap clock for settings" className="ht-old-clock" onClick={()=>setMenu(true)} style={{["--clock" as any]:th.clockColor,["--outline" as any]:th.clockOutline,fontFamily:th.clockFont,transform:`scale(${Number(th.clockSize)||1})`}}><span className="ht-old-clock-main" aria-label={clockMain} data-seconds={th.showSeconds!==false}>
      {clockMain.split(/(:)/).map((part,index)=><span aria-hidden="true" key={index} className={part===":"?"ht-clock-colon":"ht-clock-digits"}>{part}</span>)}
    </span></button>
    <div className="ht-old-hero" style={{["--gold" as any]:th.cardBorder,["--radius" as any]:`${Number(th.cardRadius)||28}px`,background:gradient(th.cardGradientA,th.cardGradientB,th.cardGradientAngle)}}>
      {finalCountdown ? <div className="ht-final-countdown" data-testid="tablet-web-final-countdown">
        <div className="ht-final-label">NEXT PRAYER</div>
        <div className="ht-final-ar" lang="ar" dir="rtl" style={{color:th.arabicColor,fontFamily:th.arabicFont}}>{AR[finalCountdown.prayer]}</div>
        <div className="ht-final-en" style={{color:th.englishColor,fontFamily:th.englishFont}}>{EN[finalCountdown.prayer]}</div>
        <div className="ht-final-digits" role="timer" aria-label="Time left until next prayer" style={{color:th.prayerTimeColor,fontFamily:th.prayerTimeFont}}>{finalCountdown.text}</div>
        <div className="ht-final-progress" aria-hidden="true">{Array.from({length:10},(_,i)=><span key={i}><i style={{width:`${Math.max(0,Math.min(100,finalCountdown.seconds/60*100-i*100))}%`}}/></span>)}</div>
      </div> : <>
        {th.showPrayerLabel!==false?<div className="ht-old-label">{th.prayerLabelEmoji||""}{th.prayerLabelText||"PRAYER"}</div>:null}<div className="ht-old-ar" style={{color:th.arabicColor,fontFamily:th.arabicFont,transform:`scale(${Number(th.arabicSize)||1})`}}>{AR[p]}</div><div className="ht-old-en" style={{color:th.englishColor,fontFamily:th.englishFont,transform:`scale(${Number(th.englishSize)||1})`}}>{EN[p]}</div><div className="ht-old-rule"/><div className="ht-old-prayer-time" style={{color:th.prayerTimeColor,fontFamily:th.prayerTimeFont,transform:`scale(${Number(th.prayerTimeSize)||1})`}}><span>{pt.main}</span>{pt.period?<span className="ht-old-prayer-period">{pt.period}</span>:null}</div>{th.showAdhan!==false?<div className="ht-old-adhan">{th.adhanEmoji||"🔊"} {th.adhanText||"Adhan On"}</div>:null}
      </>}
    </div>
    <div className="ht-old-mini">{PRAYERS.map((x,i)=>{const n=x===next,tm=timeParts(today[x],th.showMiniPeriod===true);return <button key={x} onClick={()=>setSlide(i)} style={{background:gradient(n?th.miniNextA:th.miniGradientA,n?th.miniNextB:th.miniGradientB,180),color:n?th.miniNextText:th.miniTextColor,borderColor:n?th.cardBorder:undefined}}><div className="ht-old-mini-ar">{AR[x]}</div><div className="ht-old-mini-en">{EN[x]}</div><div className="ht-old-mini-time">{tm.main}{tm.period?` ${tm.period}`:""}</div>{n?<div className="ht-old-mini-next">NEXT</div>:null}</button>})}</div>
    {menu?<div className="ht-menu-bg" onMouseDown={e=>{if(e.currentTarget===e.target)setMenu(false)}}><div className="ht-menu"><div className="ht-menu-head"><div><h2>Tablet Wall Display</h2><p>Pair this screen, then edit every visual detail live from Hassoun.</p></div><button className="ht-close" onClick={()=>setMenu(false)}>×</button></div><div className="ht-section">CONNECT THIS TABLET / IPAD</div><div className="ht-pair">{qr?<img src={qr} alt="Pairing QR code"/>:null}<div><div>Scan in Hassoun → Settings → Displays → Connect Display</div><div className="ht-code">{device?.code||"------"}</div><span className="ht-status">{paired?"● CONNECTED · LIVE":"○ WAITING FOR APP"}</span><div style={{marginTop:6,fontSize:11,color:"#a9c9c0"}}>You can also enter this 6-digit code manually in the app.</div></div></div><div className="ht-section">QUICK LOCAL CONTROLS</div><label className="ht-check"><span>Show clock seconds</span><input type="checkbox" checked={th.showSeconds!==false} onChange={e=>saveTheme({showSeconds:e.target.checked})}/></label><label className="ht-check"><span>Show prayer AM / PM</span><input type="checkbox" checked={th.showPrayerPeriod!==false} onChange={e=>saveTheme({showPrayerPeriod:e.target.checked})}/></label><label className="ht-check"><span>Show Adhan badge</span><input type="checkbox" checked={th.showAdhan!==false} onChange={e=>saveTheme({showAdhan:e.target.checked})}/></label><div className="ht-row"><span>Page color 1</span><input type="color" value={th.pageGradientA} onChange={e=>saveTheme({pageGradientA:e.target.value})}/></div><div className="ht-row"><span>Page color 2</span><input type="color" value={th.pageGradientB} onChange={e=>saveTheme({pageGradientB:e.target.value})}/></div><div className="ht-row"><span>Gradient direction</span><input type="range" min="0" max="360" value={th.pageGradientAngle} onChange={e=>saveTheme({pageGradientAngle:Number(e.target.value)})}/></div><button className="ht-action ht-mode-web" onClick={()=>{sessionStorage.setItem("hassoun-web-force-website-session","1");location.href="/?mode=web"}}><span aria-hidden="true" style={{fontSize:24}}>◎</span><span><strong>Website Mode</strong><small>Return to the main website</small></span><span aria-hidden="true">›</span></button><button className="ht-action ht-mode-tv" onClick={()=>{sessionStorage.removeItem("hassoun-web-force-website-session");location.href="/masjid-tv/?mode=tv&activate=1"}}><span aria-hidden="true" style={{fontSize:24}}>▣</span><span><strong>TV Display Mode</strong><small>Switch to the mosque TV display</small></span><span aria-hidden="true">›</span></button></div></div>:null}
  </div>;
}
