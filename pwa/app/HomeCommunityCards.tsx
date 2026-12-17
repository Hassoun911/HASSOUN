"use client";

import { useEffect, useRef, useState } from "react";
import { directionsUrl, readNearbyMosques, savedWindsorDirectory, nearbyMosquesEvent, requestNearbyMosquesEvent, type NearbyMosquesState } from "./homeNearbyMosques";
import { emailSignupEvent } from "./CompactEmailAdhanSignup";

export default function HomeCommunityCards({ locale }: { locale: "en" | "ar" }) {
  const ar = locale === "ar";
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const [state, setState] = useState<NearbyMosquesState>({ status: "loading" });
  const [search, setSearch] = useState("");
  const [browseWindsor,setBrowseWindsor]=useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const refresh = () => setState(readNearbyMosques());
    refresh();
    window.addEventListener(nearbyMosquesEvent, refresh);
    return () => window.removeEventListener(nearbyMosquesEvent, refresh);
  }, []);

  const rows = state.status === "ready" ? state.rows : [];
  const nearest = rows[0];
  const normalized = search.trim().toLocaleLowerCase();
  const displayRows=browseWindsor && !rows.length?savedWindsorDirectory():rows;
  const matches = displayRows.filter(row => `${row.name} ${row.city || ""}`.toLocaleLowerCase().includes(normalized));
  const dist = (km: number) => km < 1 ? `${Math.round(km * 1000)} ${t("m", "م")}` : `${km.toFixed(1)} ${t("km", "كم")}`;
  const title = t("Nearby Mosques", "المساجد القريبة");
  const noResult = state.status === "loading" ? t("Finding nearby mosques…", "جارٍ البحث عن المساجد…")
    : state.status === "location" ? t("Allow location to see mosques nearby.", "اسمح باستخدام موقعك لعرض المساجد القريبة.")
    : state.status === "error" ? t("Directory temporarily unavailable.", "دليل المساجد غير متاح مؤقتاً.")
    : t("No nearby mosque found.", "لم يتم العثور على مسجد قريب.");

  return (
    <section className="hassoun-home-community" dir={ar ? "rtl" : "ltr"} aria-label={t("Nearby mosques and email alerts", "المساجد القريبة وتنبيهات البريد")}>
      <style>{`
.hassoun-home-community{display:none}
@media(max-width:820px){
 .hassoun-home-community{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;width:100%;min-width:0;margin:10px auto 0}
 .hassoun-home-community article{display:flex;flex-direction:column;box-sizing:border-box;min-width:0;min-height:119px;position:relative;isolation:isolate;overflow:hidden;padding:10px 9px 5px;border-radius:17px;border:1px solid var(--community-border,#c7dbcd);background:var(--community-paper,linear-gradient(115deg,#eaf5ed,#e3efe5));color:var(--community-ink,#144739)}
 .hassoun-home-community [data-hassoun-home-email-card]{--community-border:#eadcc3;--community-paper:linear-gradient(115deg,#fffaf0,#f8f0e0);--community-line:#e6d9bf}
 .hassoun-home-community article h2{margin:0 0 4px;font-size:.84rem;line-height:1.18;letter-spacing:-.015em;font-weight:850;overflow-wrap:anywhere}
 .hassoun-home-community article p{font-size:.71rem;margin:1px 0 0;line-height:1.22;color:var(--community-copy,#335f50)}
 .hassoun-home-community .community-name{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%;font-weight:750}
 .hassoun-home-community .community-distance{align-self:flex-start;margin-top:4px;font-size:.63rem;line-height:1.2;font-weight:800;padding:2px 5px;border-radius:99px;background:var(--community-chip,#dcefe1)}
 .hassoun-home-community .community-icon{position:absolute;z-index:-1;inset-inline-end:3px;top:7px;opacity:.27;font-family:"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif;font-size:62px;line-height:1;transform:rotate(-9deg);pointer-events:none;user-select:none}
 .hassoun-home-community [data-hassoun-home-email-card] .community-icon{opacity:.32;inset-inline-end:5px;top:18px;font-size:54px;transform:rotate(-15deg)}
 .hassoun-home-community[dir=rtl] .community-icon{transform:rotate(9deg)}
 .hassoun-home-community[dir=rtl] [data-hassoun-home-email-card] .community-icon{transform:rotate(15deg)}
 .hassoun-home-community .community-actions{margin-top:auto;border-top:1px solid var(--community-line,#cfdfd2);display:flex;align-items:center;justify-content:space-between;gap:3px;min-height:33px}
 .hassoun-home-community .community-actions :is(button,a){border:0;background:none;color:inherit;font:inherit;font-size:clamp(.62rem,2.75vw,.73rem);font-weight:850;cursor:pointer;min-height:32px;display:inline-flex;align-items:center;justify-content:space-between;gap:3px;padding:0;text-decoration:none;white-space:nowrap;letter-spacing:-.018em}
 .hassoun-home-community .community-actions .community-primary span{background:#0d5b48;color:#fffcf0;padding:5px 6px;border-radius:7px;display:inline-block}
 .hassoun-home-community [data-hassoun-home-email-card] .community-actions button{width:100%}
 .hassoun-home-community dialog button,.hassoun-home-community dialog a.community-action{border:1px solid var(--line,#dae6de);border-radius:10px;color:var(--ink,#075f4a);background:var(--paper,#fff);font:inherit;font-size:.78rem;font-weight:750;min-height:44px;padding:6px;cursor:pointer;display:grid;text-align:center;place-items:center;text-decoration:none}
 .hassoun-home-community dialog{width:min(92vw,36rem);max-height:85dvh;margin:auto;inset:0;overflow:auto;border:1px solid var(--line,#dae6de);border-radius:18px;padding:16px;background:var(--paper,#fff);color:var(--ink,#163f35)}
 .hassoun-home-community dialog::backdrop,.hassoun-email-signup-dialog::backdrop{background:#032a2299}
 .hassoun-home-community :is(a,button,input):focus-visible{outline:2px solid #168066;outline-offset:2px}
 .hassoun-home-community dialog header{display:flex;align-items:center;justify-content:space-between;gap:8px}
 .hassoun-home-community dialog header button{min-width:44px}
 .hassoun-home-community dialog input{width:100%;font:inherit;padding:10px;margin:8px 0}
 .hassoun-home-community dialog ul{list-style:none;margin:0;padding:0}
 .hassoun-home-community dialog li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;border-top:1px solid var(--line,#dae6de);padding:8px 0}
 .hassoun-home-community dialog li div{overflow-wrap:anywhere}
}
@media(max-width:299px){.hassoun-home-community{grid-template-columns:minmax(0,1fr)}}
@media(max-width:820px){
 html[data-theme=dark] .hassoun-home-community article{--community-paper:linear-gradient(115deg,#13382d,#0b2d24);--community-border:#315a49;--community-copy:#c2dcd0;--community-ink:#f4fffb;--community-chip:#204b3e;--community-line:#3b6052}
 html[data-theme=dark] .hassoun-home-community [data-hassoun-home-email-card]{--community-paper:linear-gradient(115deg,#322d20,#262719);--community-border:#5c5338;--community-line:#534931}
}
@media(max-width:820px) and (prefers-color-scheme:dark){
 html:is(:not([data-theme]),[data-theme=system]) .hassoun-home-community article{--community-paper:linear-gradient(115deg,#13382d,#0b2d24);--community-border:#315a49;--community-copy:#c2dcd0;--community-ink:#f4fffb;--community-chip:#204b3e;--community-line:#3b6052}
 html:is(:not([data-theme]),[data-theme=system]) .hassoun-home-community [data-hassoun-home-email-card]{--community-paper:linear-gradient(115deg,#322d20,#262719);--community-border:#5c5338;--community-line:#534931}
}
`}</style>
      <article data-hassoun-nearest-mosque>
        <span className="community-icon" aria-hidden="true">🕌</span>
        <h2>{title}</h2>
        <p className={nearest ? "community-name" : ""} aria-live="polite" title={nearest?.name}>{nearest ? nearest.name.replace(/\s*[-–—]\s*Masjid And Islamic School\s*$/i,"") : noResult}</p>
        {nearest ? <small className="community-distance">{dist(nearest.distance)}</small> : null}
        <div className="community-actions">
          {nearest ? <a className="community-action community-primary" href={directionsUrl(nearest)} target="_blank" rel="noreferrer"><span>{t("Directions", "الاتجاهات")} <b aria-hidden="true">{ar ? "‹" : "›"}</b></span></a> : null}
          <button type="button" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog" aria-label={t("Show more nearby mosques", "عرض المزيد من المساجد القريبة")}>{t("See all", "عرض الكل")} <b aria-hidden="true">{ar ? "←" : "→"}</b></button>
        </div>
      </article>
      <article data-hassoun-home-email-card>
        <span className="community-icon" aria-hidden="true">✉️</span>
        <h2>{t("Prayer Email Alerts", "تنبيهات الصلاة بالبريد")}</h2>
        <p>{ar ? "تذكيرات الصلاة عبر البريد" : <>Email reminders<br />for salah</>}</p>
        <div className="community-actions">
          <button type="button" aria-haspopup="dialog" onClick={() => window.dispatchEvent(new CustomEvent(emailSignupEvent, { detail: locale }))}>{t("Set up alerts", "إعداد التنبيهات")} <b aria-hidden="true">{ar ? "←" : "→"}</b></button>
        </div>
      </article>
      <dialog ref={dialog} aria-labelledby="home-nearby-title" onClose={() => {setSearch("");setBrowseWindsor(false);}}>
        <header><h2 id="home-nearby-title">{t("Nearby Mosques", "المساجد القريبة")}</h2><button type="button" onClick={() => dialog.current?.close()} aria-label={t("Close", "إغلاق")}>×</button></header>
        {state.status==="ready"&&state.source==="windsor" || browseWindsor&&!rows.length ? <p>{t("Saved Windsor-area directory","دليل المساجد المحفوظ لمنطقة وندسور")}</p>:null}
        {displayRows.length ? <><input type="search" aria-label={t("Filter nearby mosques", "البحث ضمن المساجد القريبة")} placeholder={t("Filter nearby mosques…", "ابحث ضمن المساجد القريبة…")} value={search} onChange={event => setSearch(event.currentTarget.value)} />
          {matches.length ? <ul>{matches.map(row => <li key={row.id}><div><strong>{row.name}</strong><p>{[row.city, "distance" in row ? dist(row.distance) : ""].filter(Boolean).join(" · ")}</p></div>
            <a className="community-action" href={directionsUrl(row)} target="_blank" rel="noreferrer" aria-label={t(`Directions to ${row.name}`, `الاتجاهات إلى ${row.name}`)}>{t("Directions", "الاتجاهات")}</a></li>)}</ul> : <p>{t("No mosques match your search.", "لا توجد مساجد مطابقة للبحث.")}</p>}</> : <><p aria-live="polite">{noResult}</p>{state.status === "location" || state.status === "error" ? <button type="button" onClick={() => window.dispatchEvent(new Event(requestNearbyMosquesEvent))}>{t("Use my location", "استخدم موقعي")}</button> : null}{state.status !== "loading" ? <button type="button" onClick={()=>setBrowseWindsor(true)}>{t("Browse Windsor mosques", "تصفح مساجد وندسور")}</button>:null}{state.status==="error" ? <a className="community-action" href="https://www.google.com/maps/search/?api=1&query=mosque" target="_blank" rel="noreferrer">{t("Search in Maps","ابحث في الخرائط")}</a>:null}</>}
      </dialog>
    </section>
  );
}
