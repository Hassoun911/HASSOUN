"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";
const appPath = (path: string) => `${BASE_PATH}${path}`;
const OFFICIAL_LOGO = "/assets/hassoun-logo.png?v=20261217-gold";
const items = [
  ["/", "🏠", "Today", "Prayer times and daily dashboard"],
  ["/?open=month", "📅", "Monthly Prayer Times", "View the full monthly prayer schedule"],
  ["/?open=alerts", "🔔", "Prayer Alerts", "Prayer reminders and browser notifications"],
  ["/?open=settings", "⚙️", "Settings", "Language, appearance and prayer preferences"],
  ["/voice-assistants/", "🎙️", "Voice Assistants", "Connect Hassoun to Alexa and Google Home"],
  ["/quran/", "۞", "Qur’an", "Read, listen, search and memorize"],
  ["/school/", "🎒", "Qur’an School", "Student, teacher and parent memorization portal"],
  ["/ask-sheikh/", "🕌", "Ask the Sheikh", "Qur’an and Sunnah reference assistant"],
  ["/games/", "🎮", "Games", "Daily quiz and multiplayer rooms"],
  ["/events/", "🌙", "Events", "Islamic calendar and upcoming dates"],
  ["/qibla/", "🕋", "Qibla", "Find the Qibla direction"],
  ["/more/", "⋯", "More", "Contact, email tools, privacy and more"],
] as const;

export default function WebAppNav(){
  const pathname=usePathname();
  const [open,setOpen]=useState(false);
  const [headerActions,setHeaderActions]=useState<HTMLElement|null>(null);
  const localPath=BASE_PATH&&pathname.startsWith(BASE_PATH)?pathname.slice(BASE_PATH.length)||"/":pathname;

  useEffect(()=>{
    const placeTrigger=()=>setHeaderActions(document.querySelector<HTMLElement>(".topbar .header-actions"));
    placeTrigger();
    const observer=new MutationObserver(placeTrigger);
    observer.observe(document.body,{childList:true,subtree:true});
    return ()=>observer.disconnect();
  },[pathname]);

  // Admin is a separate application shell. Never mount the public user menu there.
  if(localPath==="/admin"||localPath.startsWith("/admin/")) return null;

  const lockIntoHeader=(el:HTMLButtonElement|null)=>{
    if(!el||!headerActions) return;
    el.style.setProperty("position","static","important");
    el.style.setProperty("inset","auto","important");
    el.style.setProperty("top","auto","important");
    el.style.setProperty("right","auto","important");
    el.style.setProperty("bottom","auto","important");
    el.style.setProperty("left","auto","important");
    el.style.setProperty("transform","none","important");
    el.style.setProperty("margin","0","important");
    el.style.setProperty("align-self","center","important");
    el.style.setProperty("z-index","auto","important");
  };

  const trigger=<button ref={lockIntoHeader} className={headerActions?"web-menu-trigger web-menu-trigger-inline":"web-menu-trigger"} type="button" aria-label="Open Hassoun menu" aria-expanded={open} onClick={()=>setOpen(true)}><span>☰</span><b>Menu</b></button>;

  return <>
    {headerActions?createPortal(trigger,headerActions):trigger}
    <div className={open?"web-menu-backdrop open":"web-menu-backdrop"} onClick={()=>setOpen(false)} />
    <aside className={open?"web-slide-menu open":"web-slide-menu"} aria-hidden={!open}>
      <div className="web-slide-head"><div className="web-slide-brand"><img src={appPath(OFFICIAL_LOGO)} alt="Hassoun" data-hassoun-brand="official" style={{width:48,height:48,borderRadius:14,objectFit:"contain",background:"#0b5b47",display:"block",boxShadow:"0 6px 18px rgba(11,91,71,.16)"}}/><div><strong>Hassoun</strong><span>Islamic companion</span></div></div><button type="button" onClick={()=>setOpen(false)} aria-label="Close menu">×</button></div>
      <nav aria-label="Hassoun website navigation">{items.map(([href,icon,label,note])=>{const pathOnly=href.split("?")[0];const active=pathOnly==="/"?localPath==="/"&&!href.includes("?"):localPath.startsWith(pathOnly.replace(/\/$/,""));return <a key={href} href={appPath(href)} className={active?"active":""} onClick={()=>setOpen(false)}><span className="web-slide-icon">{icon}</span><span><strong>{label}</strong><small>{note}</small></span><b>›</b></a>})}</nav>
      <div className="web-slide-foot"><span>Web version</span><small>Designed for desktop, tablet and mobile browsers.</small></div>
    </aside>
  </>;
}