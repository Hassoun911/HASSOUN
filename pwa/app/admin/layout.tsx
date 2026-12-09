"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import EmailSponsorSaveFix from "./EmailSponsorSaveFix";

const TOKEN_KEY = "wopt:admin-token:v1";
const STORAGE_KEY = "hassoun:admin-sidebar-expanded";

const sections = [
  {
    label: "MAIN",
    items: [
      ["/admin/", "🏠", "Dashboard"],
      ["/admin/users/", "👥", "Users"],
      ["/admin/school/", "🎓", "School"],
      ["/admin/content/", "📖", "Content"],
    ],
  },
  {
    label: "COMMUNICATION",
    items: [
      ["/admin/support/", "💬", "Support"],
      ["/admin/email/", "📧", "Email"],
      ["/admin/push/", "🔔", "Push"],
    ],
  },
  {
    label: "CONTROL",
    items: [
      ["/admin/control/", "🎛️", "App Control"],
      ["/admin/prayer-schedule/", "🕌", "Prayer Schedule"],
      ["/admin/reports/", "📊", "Reports"],
    ],
  },
  {
    label: "ADMINISTRATION",
    items: [
      ["/admin/admins/", "🔐", "Admins"],
      ["/admin/audit/", "🧾", "Audit"],
      ["/admin/system/", "🩺", "System Health"],
    ],
  },
] as const;

const adminIconPaths: Record<string,string> = {"Dashboard":"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z","Users":"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M22 21v-2a4 4 0 0 0-3-4 M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M17 3a4 4 0 0 1 0 8","School":"M2 10l10-5 10 5-10 5z M6 12v6q6 4 12 0v-6 M22 10v7","Content":"M12 5v16 M3 4h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5v15h-5a4 4 0 0 0-4 2 4 4 0 0 0-4-2H3z","Support":"M21 11a9 9 0 0 1-9 9H3l2-5a9 9 0 1 1 16-4z","Email":"M3 5h18v14H3z M3 6l9 7 9-7","Push":"M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9 M10 21h4","App Control":"M4 6h16 M4 12h16 M4 18h16 M8 3v6 M16 9v6 M10 15v6","Games":"M7 7h10c3 0 5 7 5 10s-3 3-5 0l-2-2H9l-2 2c-2 3-5 3-5 0S4 7 7 7z M6 11h4 M8 9v4 M16 11h.01 M19 13h.01","Prayer Schedule":"M3 21h18 M5 21V10l2-3 2 3v11 M15 21V10l2-3 2 3v11 M9 12q3-8 6 0 M11 21v-4h2v4","Reports":"M3 3v18h18 M7 16v-4 M12 16V7 M17 16v-7","Admins":"M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6z M9 12l2 2 4-4","Audit":"M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h4","System Health":"M3 12h4l3-7 4 14 3-7h4","Open Hassoun":"M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20 M2 12h20 M12 2c-6 5-6 15 0 20 6-5 6-15 0-20"};
function AdminIcon({label}:{label:string}) { return <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={adminIconPaths[label] || adminIconPaths.Dashboard}/></svg>; }

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/admin/";
  const isDashboard = pathname === "/admin" || pathname === "/admin/";
  const [expanded, setExpanded] = useState(true);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    const syncAuth = () => {
      try { setSignedIn(Boolean(localStorage.getItem(TOKEN_KEY))); }
      catch { setSignedIn(false); }
    };
    syncAuth();
    const timer = window.setInterval(syncAuth, 500);
    window.addEventListener("storage", syncAuth);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("storage", syncAuth);
    };
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (window.innerWidth < 900) setExpanded(false);
      else if (saved !== null) setExpanded(saved !== "0");
    } catch {}
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, expanded ? "1" : "0"); } catch {}
  }, [expanded]);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const previous = {
      ho: html.style.overflow,
      hoy: html.style.overflowY,
      hh: html.style.height,
      bo: body.style.overflow,
      boy: body.style.overflowY,
      bh: body.style.height,
      bp: body.style.position,
    };
    html.style.overflow = "visible";
    html.style.overflowY = "auto";
    html.style.height = "auto";
    body.style.overflow = "visible";
    body.style.overflowY = "auto";
    body.style.height = "auto";
    body.style.position = "static";
    return () => {
      html.style.overflow = previous.ho;
      html.style.overflowY = previous.hoy;
      html.style.height = previous.hh;
      body.style.overflow = previous.bo;
      body.style.overflowY = previous.boy;
      body.style.height = previous.bh;
      body.style.position = previous.bp;
    };
  }, []);

  const active = (href: string) =>
    href === "/admin/" ? isDashboard : pathname.startsWith(href.replace(/\/$/, ""));

  const closeOnMobile = () => {
    if (typeof window !== "undefined" && window.innerWidth < 900) setExpanded(false);
  };

  if (!signedIn) {
    return (
      <div className="admin-login-shell">
        <style>{`
          .web-menu-trigger,.web-menu-backdrop,.web-slide-menu{display:none!important}
          .admin-login-shell{min-height:100dvh;background:#0b493b;overflow:auto}
          @media(max-width:760px){
            .admin-login-shell main{padding:22px 14px 32px!important;align-items:flex-start!important;min-height:100dvh!important}
            .admin-login-shell form{width:min(100%,620px)!important;margin:20px auto 0!important;padding:24px 20px!important;border-radius:24px!important;box-sizing:border-box!important}
            .admin-login-shell input{min-height:52px!important;font-size:16px!important}
            .admin-login-shell button{min-height:54px!important;font-size:18px!important}
          }
        `}</style>
        {children}
      </div>
    );
  }

  return (
    <div className="admin-shell" data-expanded={expanded ? "1" : "0"}>
      <EmailSponsorSaveFix />
      <style>{`
        .web-menu-trigger,.web-menu-backdrop,.web-slide-menu{display:none!important}
        ${isDashboard ? `
          .admin-content main > header + nav{display:none!important}
          .admin-content main > header a[href="/admin/email"],
          .admin-content main > header a[href="/admin/email/"]{display:none!important}
        ` : ""}
        .admin-shell{--side-collapsed:68px;--side-expanded:238px;min-height:100dvh;background:#f7f5ef}
        .admin-sidebar{position:fixed;left:0;top:0;bottom:0;z-index:1100;width:var(--side-collapsed);background:#103f35;color:white;border-right:1px solid rgba(255,255,255,.12);box-shadow:4px 0 22px rgba(17,57,48,.11);transition:width .22s ease;overflow-x:hidden;overflow-y:auto}
        .admin-shell[data-expanded="1"] .admin-sidebar{width:var(--side-expanded)}
        .admin-content{min-width:0;min-height:100dvh;margin-left:var(--side-collapsed);transition:margin-left .22s ease;overflow-x:hidden;overflow-y:visible}
        .admin-content main{max-width:100%;overflow-x:hidden;box-sizing:border-box}
        .admin-shell[data-expanded="1"] .admin-content{margin-left:var(--side-expanded)}
        .admin-side-head{height:66px;display:flex;align-items:center;gap:10px;padding:9px 10px;border-bottom:1px solid rgba(255,255,255,.1);position:sticky;top:0;background:#103f35;z-index:2}
        .admin-side-logo{width:44px;height:44px;object-fit:contain;border-radius:12px;flex:0 0 auto;background:#0b5b47}
        .admin-side-brand{min-width:150px;opacity:0;transform:translateX(-5px);transition:opacity .15s ease,transform .15s ease;white-space:nowrap}
        .admin-shell[data-expanded="1"] .admin-side-brand{opacity:1;transform:none}
        .admin-side-brand strong{display:block;font-size:13px;letter-spacing:.08em}.admin-side-brand small{display:block;margin-top:2px;color:#bdd5ce;font-size:11px}
        .admin-side-toggle{display:grid;place-items:center;width:40px;height:40px;margin:9px auto;border:1px solid rgba(255,255,255,.18);border-radius:12px;background:rgba(255,255,255,.08);color:white;font-size:19px;cursor:pointer}
        .admin-shell[data-expanded="1"] .admin-side-toggle{margin-left:auto;margin-right:10px}
        .admin-section-label{height:22px;margin:12px 14px 4px;color:#8fb4aa;font-size:9px;font-weight:900;letter-spacing:.13em;white-space:nowrap;opacity:0}
        .admin-shell[data-expanded="1"] .admin-section-label{opacity:1}
        .admin-side-link{position:relative;display:flex;align-items:center;height:46px;margin:4px 8px;padding:0 12px;border-radius:12px;text-decoration:none;color:#dfece8;gap:12px;transition:background .15s ease,color .15s ease}
        .admin-side-link:hover{background:rgba(255,255,255,.1);color:white}
        .admin-side-link.active{background:#f8f3e8;color:#12493c;font-weight:850;box-shadow:0 5px 14px rgba(0,0,0,.1)}
        .admin-side-icon{width:28px;flex:0 0 28px;display:grid;place-items:center;color:#b9d7ce;font-size:18px;line-height:1}
        .admin-side-link.active .admin-side-icon{color:#12493c}.admin-side-text{font-size:13px;white-space:nowrap;opacity:0;transition:opacity .12s ease}
        .admin-shell[data-expanded="1"] .admin-side-text{opacity:1}
        .admin-shell[data-expanded="0"] .admin-side-link::after{content:attr(data-label);position:fixed;left:74px;background:#173f35;color:white;padding:7px 9px;border-radius:8px;font-size:12px;font-weight:750;opacity:0;pointer-events:none;transform:translateX(-4px);transition:.12s;white-space:nowrap;z-index:1300}
        .admin-shell[data-expanded="0"] .admin-side-link:hover::after{opacity:1;transform:none}
        .admin-side-bottom{padding:14px 8px 20px;margin-top:8px;border-top:1px solid rgba(255,255,255,.08)}
        .admin-side-bottom a{display:flex;align-items:center;height:42px;padding:0 12px;gap:12px;border-radius:11px;text-decoration:none;color:#c9ddd7}
        .admin-drawer-backdrop{display:none}

        @media(max-width:899px){
          .admin-sidebar{width:60px}
          .admin-content,.admin-shell[data-expanded="1"] .admin-content{margin-left:60px}
          .admin-shell[data-expanded="1"] .admin-sidebar{width:min(250px,84vw);box-shadow:10px 0 40px rgba(0,0,0,.28)}
          .admin-shell[data-expanded="1"] .admin-drawer-backdrop{display:block;position:fixed;inset:0 0 0 60px;z-index:1050;border:0;background:rgba(10,40,33,.34);padding:0;cursor:pointer}
          .admin-content main > header{padding:14px 14px!important;gap:10px!important;flex-wrap:wrap!important;align-items:center!important}
          .admin-content main > header h1{font-size:clamp(24px,7vw,34px)!important;line-height:1.08!important;margin:.2em 0!important}
          .admin-content main > section{max-width:100%!important;box-sizing:border-box!important}
          .admin-content main section > div[style*="grid-template-columns"]{grid-template-columns:minmax(0,1fr)!important}
          .admin-content main section[style*="grid-template-columns"]{grid-template-columns:minmax(0,1fr)!important}
          .admin-content main [style*="grid-template-columns: repeat"]{grid-template-columns:minmax(0,1fr)!important}
          .admin-content main table{font-size:12px!important}
          .admin-content main input,.admin-content main select,.admin-content main textarea,.admin-content main button{max-width:100%;box-sizing:border-box}
        }

        @media(max-width:520px){
          .admin-sidebar{width:56px}
          .admin-content,.admin-shell[data-expanded="1"] .admin-content{margin-left:56px}
          .admin-side-link{margin:3px 6px;padding:0 8px}
          .admin-side-icon{width:26px;flex-basis:26px;font-size:17px}
          .admin-side-logo{width:38px;height:38px}
          .admin-side-head{padding:8px;height:58px}
          .admin-shell[data-expanded="1"] .admin-drawer-backdrop{inset:0 0 0 56px}
        }
      `}</style>

      <button className="admin-drawer-backdrop" type="button" aria-label="Close admin menu" onClick={() => setExpanded(false)} />

      <aside className="admin-sidebar" aria-label="Hassoun admin navigation">
        <div className="admin-side-head">
          <img className="admin-side-logo" src="/assets/hassoun-logo.png?v=20261209-brand" alt="Hassoun" />
          <div className="admin-side-brand">
            <strong>HASSOUN ADMIN</strong>
            <small>Owner Control Center</small>
          </div>
        </div>
        <button className="admin-side-toggle" type="button" aria-label={expanded ? "Collapse admin menu" : "Expand admin menu"} title={expanded ? "Collapse menu" : "Expand menu"} onClick={() => setExpanded((v) => !v)}>
          {expanded ? "‹" : "›"}
        </button>
        <nav>
          {sections.map((section) => (
            <div key={section.label}>
              <div className="admin-section-label">{section.label}</div>
              {section.items.map(([href, , label]) => {
                const isActive = active(href);
                return (
                  <a key={href} href={href} onClick={closeOnMobile} className={`admin-side-link${isActive ? " active" : ""}`} data-label={label} title={!expanded ? label : undefined} aria-current={isActive ? "page" : undefined}>
                    <span className="admin-side-icon"><AdminIcon label={label}/></span>
                    <span className="admin-side-text">{label}</span>
                  </a>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="admin-side-bottom">
          <a href="/" target="_blank" rel="noreferrer" data-label="Open Hassoun">
            <span className="admin-side-icon"><AdminIcon label="Open Hassoun"/></span>
            <span className="admin-side-text">Open Hassoun</span>
          </a>
        </div>
      </aside>
      <div className="admin-content">{children}</div>
    </div>
  );
}
