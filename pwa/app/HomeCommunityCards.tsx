"use client";

import { useEffect, useRef, useState } from "react";
import { directionsUrl, readNearbyMosques, nearbyMosquesEvent, requestNearbyMosquesEvent, type NearbyMosquesState } from "./homeNearbyMosques";
import { emailSignupEvent } from "./CompactEmailAdhanSignup";

export default function HomeCommunityCards({ locale }: { locale: "en" | "ar" }) {
  const ar = locale === "ar";
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const [state, setState] = useState<NearbyMosquesState>({ status: "loading" });
  const [search, setSearch] = useState("");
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
  const matches = rows.filter(row => `${row.name} ${row.city || ""}`.toLocaleLowerCase().includes(normalized));
  const dist = (km: number) => km < 1 ? `${Math.round(km * 1000)} ${t("m", "م")}` : `${km.toFixed(1)} ${t("km", "كم")}`;
  const title = t("Nearest Mosque", "أقرب مسجد");
  const noResult = state.status === "loading" ? t("Finding nearby mosques…", "جارٍ البحث عن المساجد…")
    : state.status === "location" ? t("Allow location to see mosques nearby.", "اسمح باستخدام موقعك لعرض المساجد القريبة.")
    : state.status === "error" ? t("Directory temporarily unavailable.", "دليل المساجد غير متاح مؤقتاً.")
    : t("No nearby mosque found.", "لم يتم العثور على مسجد قريب.");

  return (
    <section className="hassoun-home-community" aria-label={t("Nearby mosques and email alerts", "المساجد القريبة وتنبيهات البريد")}>
      <style>{`
.hassoun-home-community{display:none}
@media(max-width:820px){
 .hassoun-home-community{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;width:100%;margin:14px auto 0}
 .hassoun-home-community article{display:flex;flex-direction:column;gap:4px;padding:12px;min-inline-size:0;border-radius:17px;border:1px solid var(--line,#dae6de);background:var(--paper,#fff);color:var(--ink,#163f35);overflow-wrap:anywhere}
 .hassoun-home-community h2{margin:0;font-size:.91rem;line-height:1.18;font-weight:850}
 .hassoun-home-community p{font-size:.78rem;margin:0;line-height:1.35}
 .hassoun-home-community small{font-size:.75rem;font-weight:750}
 .hassoun-home-community .community-icon{font-size:1.25rem;color:#168066;line-height:1.2}
 .hassoun-home-community .community-actions{margin-top:auto;padding-top:5px;display:grid;gap:4px}
 .hassoun-home-community button,.hassoun-home-community a.community-action{border:1px solid var(--line,#dae6de);border-radius:10px;color:var(--ink,#075f4a);background:var(--paper,#fff);font:inherit;font-size:.78rem;font-weight:750;min-height:44px;padding:6px;cursor:pointer;display:grid;text-align:center;place-items:center;text-decoration:none}
 .hassoun-home-community .community-actions .community-primary{background:#e9f4ee;color:#075f4a}
 .hassoun-home-community dialog{width:min(92vw,36rem);max-height:85dvh;overflow:auto;border:1px solid var(--line,#dae6de);border-radius:18px;padding:16px;background:var(--paper,#fff);color:var(--ink,#163f35)}
 .hassoun-home-community dialog::backdrop,.hassoun-email-signup-dialog::backdrop{background:#032a2299}
 .hassoun-home-community :is(a,button,input):focus-visible{outline:2px solid #168066;outline-offset:2px}
 .hassoun-home-community dialog header{display:flex;align-items:center;justify-content:space-between;gap:8px}
 .hassoun-home-community dialog header button{min-width:44px}
 .hassoun-home-community dialog input{width:100%;font:inherit;padding:10px;margin:8px 0}
 .hassoun-home-community dialog ul{list-style:none;margin:0;padding:0}
 .hassoun-home-community dialog li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;border-top:1px solid var(--line,#dae6de);padding:8px 0}
 .hassoun-home-community dialog li div{overflow-wrap:anywhere}
}
@media(max-width:339px){.hassoun-home-community{grid-template-columns:minmax(0,1fr)}}
`}</style>
      <article data-hassoun-nearest-mosque>
        <span className="community-icon" aria-hidden="true">🕌</span>
        <h2>{title}</h2>
        <p aria-live="polite">{nearest?.name || noResult}</p>
        {nearest ? <small>{dist(nearest.distance)}</small> : null}
        <div className="community-actions">
          {nearest ? <a className="community-action community-primary" href={directionsUrl(nearest)} target="_blank" rel="noreferrer">{t("Directions", "الاتجاهات")}</a> : null}
          <button type="button" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog" aria-label={t("Show more nearby mosques", "عرض المزيد من المساجد القريبة")}>{t("Show more", "عرض المزيد")}</button>
        </div>
      </article>
      <article data-hassoun-home-email-card>
        <span className="community-icon" aria-hidden="true">✉</span>
        <h2>{t("Prayer Email Alerts", "تنبيهات الصلاة بالبريد")}</h2>
        <p>{t("Get prayer reminders by email.", "تلقَّ تذكيرات الصلاة عبر البريد.")}</p>
        <div className="community-actions">
          <button type="button" className="community-primary" aria-haspopup="dialog" onClick={() => window.dispatchEvent(new CustomEvent(emailSignupEvent, { detail: locale }))}>{t("Set up email alerts", "إعداد التنبيهات")}</button>
        </div>
      </article>
      <dialog ref={dialog} aria-labelledby="home-nearby-title" onClose={() => setSearch("")}>
        <header><h2 id="home-nearby-title">{t("Nearby Mosques", "المساجد القريبة")}</h2><button type="button" onClick={() => dialog.current?.close()} aria-label={t("Close", "إغلاق")}>×</button></header>
        {rows.length ? <><input type="search" aria-label={t("Filter nearby mosques", "البحث ضمن المساجد القريبة")} placeholder={t("Filter nearby mosques…", "ابحث ضمن المساجد القريبة…")} value={search} onChange={event => setSearch(event.currentTarget.value)} />
          {matches.length ? <ul>{matches.map(row => <li key={row.id}><div><strong>{row.name}</strong><p>{[row.city, dist(row.distance)].filter(Boolean).join(" · ")}</p></div>
            <a className="community-action" href={directionsUrl(row)} target="_blank" rel="noreferrer" aria-label={t(`Directions to ${row.name}`, `الاتجاهات إلى ${row.name}`)}>{t("Directions", "الاتجاهات")}</a></li>)}</ul> : <p>{t("No mosques match your search.", "لا توجد مساجد مطابقة للبحث.")}</p>}</> : <><p aria-live="polite">{noResult}</p>{state.status === "location" || state.status === "error" ? <button type="button" onClick={() => window.dispatchEvent(new Event(requestNearbyMosquesEvent))}>{t("Use my location", "استخدم موقعي")}</button> : null}</>}
      </dialog>
    </section>
  );
}
