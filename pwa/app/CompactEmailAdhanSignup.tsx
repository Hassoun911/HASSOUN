"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export const emailSignupEvent = "hassoun:open-email-alert-signup";

const API = "https://wopt-prayer-push.wopt-windsor.workers.dev";
const LOCATION_KEY = "hassoun-web-prayer-location-v2";

function readLocation() {
  try {
    const raw = window.localStorage.getItem(LOCATION_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as { latitude?: number; longitude?: number; timezone?: string };
    if (!Number.isFinite(value.latitude) || !Number.isFinite(value.longitude)) return null;
    return { latitude: Number(value.latitude), longitude: Number(value.longitude), timezone: value.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" };
  } catch { return null; }
}

function getLocation(): Promise<{ latitude: number; longitude: number; timezone: string }> {
  const cached = readLocation();
  if (cached) return Promise.resolve(cached);
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("Location is unavailable"));
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
      }),
      reject,
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 15 * 60 * 1000 }
    );
  });
}

export default function CompactEmailAdhanSignup() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname !== "/" && pathname !== "") return;
    const appShell = document.querySelector<HTMLElement>(".app-shell");
    if (!appShell || document.querySelector("[data-hassoun-email-adhan-signup]")) return;

    const section = document.createElement("section");
    section.dataset.hassounEmailAdhanSignup = "true";
    section.style.cssText = "margin:18px auto 2px;max-width:980px;padding:0 18px;box-sizing:border-box";
    section.innerHTML = `
      <div style="background:#edf5f1;border:1px solid #d5e4dd;border-radius:18px;padding:13px 14px;display:flex;gap:12px;align-items:center;box-shadow:0 5px 16px rgba(14,79,62,.05)">
        <div style="width:38px;height:38px;flex:0 0 38px;border-radius:12px;background:#0b5b47;color:#fff;display:grid;place-items:center;font-size:20px">🔔</div>
        <div style="min-width:0;flex:1">
          <strong style="display:block;color:#16483b;font-size:14px;line-height:1.2">Adhan-time reminders by email</strong>
          <span style="display:block;color:#6d817a;font-size:10px;margin-top:3px;line-height:1.35">A gentle da‘wah to protect your salah • تذكير لطيف بالصلاة</span>
        </div>
        <form data-email-form style="display:flex;gap:7px;align-items:center;flex:0 1 390px;min-width:0">
          <input data-email type="email" autocomplete="email" required placeholder="Your email" aria-label="Email address" style="min-width:0;flex:1;height:38px;border:1px solid #c9d9d2;border-radius:11px;background:#fff;padding:0 11px;color:#173f35;font-size:12px;outline:none" />
          <button type="submit" style="height:38px;white-space:nowrap;border:0;border-radius:11px;background:#0b5b47;color:#fff;font-weight:800;font-size:11px;padding:0 13px;cursor:pointer">Get reminders</button>
        </form>
      </div>
      <p data-email-status style="display:none;margin:6px 10px 0;color:#557169;font-size:10px"></p>`;

    // One form for both layouts: inline at the desktop footer, a modal on phones.
    const dialog = document.createElement("dialog");
    dialog.setAttribute("aria-label", "Prayer email alerts");
    dialog.className = "hassoun-email-signup-dialog";
    dialog.style.cssText = "width:min(92vw,540px);border:1px solid #d5e4dd;border-radius:18px;background:#f7fbf9;padding:12px;max-height:85dvh;overflow:auto";
    const close = document.createElement("button");
    close.type = "button";
    close.style.cssText = "display:block;margin-inline-start:auto;width:44px;height:44px;border:0;background:#e9f4ee;border-radius:11px;color:#075f4a;font-size:24px;cursor:pointer";
    close.textContent = "×";
    close.setAttribute("aria-label", "Close");
    close.onclick = () => dialog.close();
    dialog.append(close);
    appShell.append(section, dialog);
    const form = section.querySelector<HTMLFormElement>("[data-email-form]");
    const input = section.querySelector<HTMLInputElement>("[data-email]");
    const button = form?.querySelector<HTMLButtonElement>("button");
    const status = section.querySelector<HTMLElement>("[data-email-status]");
    if (!form || !input || !button || !status) {
      section.remove();
      dialog.remove();
      return;
    }
    const title = section.querySelector("strong");
    const subtitle = section.querySelector("strong + span");
    let locale: "en" | "ar" = "en";
    const t = (en: string, ar: string) => locale === "ar" ? ar : en;
    const syncLanguage = (value: unknown) => {
      locale = value === "ar" ? "ar" : "en";
      section.dir = locale === "ar" ? "rtl" : "ltr";
      dialog.setAttribute("aria-label", t("Prayer email alerts", "تنبيهات الصلاة بالبريد"));
      close.setAttribute("aria-label", t("Close", "إغلاق"));
      if (title) title.textContent = t("Adhan-time reminders by email", "تذكيرات الأذان عبر البريد");
      if (subtitle) subtitle.textContent = t("Get a reminder when it’s time to pray.", "تلقَّ تذكيراً عند دخول وقت الصلاة.");
      input.placeholder = t("Your email", "بريدك الإلكتروني");
      input.setAttribute("aria-label", t("Email address", "عنوان البريد الإلكتروني"));
      if (!button.disabled) button.textContent = t("Get reminders", "إرسال التذكيرات");
    };
    status.setAttribute("role", "status");

    const onSubmit = async (event: Event) => {
      event.preventDefault();
      const email = input.value.trim();
      if (!email) return;
      button.disabled = true;
      button.textContent = t("Sending…", "جارٍ الإرسال…");
      status.style.display = "block";
      status.style.color = "#557169";
      status.textContent = t("Using your current location for the correct prayer times…", "نستخدم موقعك لتحديد مواقيت الصلاة…");
      try {
        const location = await getLocation();
        const prayers = Object.fromEntries(["fajr", "dhuhr", "asr", "maghrib", "isha"].map((prayer) => [prayer, { twenty: false, ten: false, athan: true }]));
        const response = await fetch(`${API}/email/subscribers`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            locale,
            ...location,
            calculationMethod: 3,
            madhab: "standard",
            preferences: { prayerAlerts: true, dailyPrayerSchedule: false, religiousOccasions: false, dailyContent: false, announcements: false, communityEvents: false, marketing: false },
            prayers
          })
        });
        const body = await response.json().catch(() => ({})) as { error?: string; alreadySubscribed?: boolean };
        if (!response.ok) throw new Error(body.error || "Unable to subscribe");
        status.style.color = "#0b6f52";
        status.textContent = body.alreadySubscribed ? t("You’re already subscribed. We sent you a secure manage link.", "أنت مشترك بالفعل. أرسلنا رابطاً آمناً لإدارة اشتراكك.") : t("Check your email to confirm your Adhan-time reminders.", "تحقق من بريدك لتأكيد تذكيرات الأذان.");
        input.value = "";
      } catch (error) {
        status.style.color = "#9b3e35";
        status.textContent = locale === "en" && error instanceof Error ? error.message : t("Unable to subscribe right now.", "تعذّر الاشتراك الآن.");
      } finally {
        button.disabled = false;
        button.textContent = t("Get reminders", "إرسال التذكيرات");
      }
    };
    form.addEventListener("submit", onSubmit);

    const media = window.matchMedia("(max-width: 820px)");
    const applyMobile = () => {
      const card = section.firstElementChild as HTMLElement | null;
      if (!card) return;
      if (media.matches) {
        if (section.parentElement !== dialog) dialog.append(section);
        section.style.margin = "8px 0 0";
        section.style.padding = "0";
        card.style.flexWrap = "wrap";
        form.style.flexBasis = "100%";
        form.style.width = "100%";
      } else {
        if (dialog.open) dialog.close();
        if (section.parentElement !== appShell) appShell.append(section);
        section.style.margin = "18px auto 2px";
        section.style.padding = "0 18px";
        card.style.flexWrap = "nowrap";
        form.style.flexBasis = "390px";
        form.style.width = "auto";
      }
    };
    const readLang = () => syncLanguage(appShell.getAttribute("dir") === "rtl" ? "ar" : "en");
    const observer = new MutationObserver(readLang);
    observer.observe(appShell, { attributes: true, attributeFilter: ["dir"] });
    const open = (event: Event) => {
      if (!media.matches || dialog.open) return;
      syncLanguage((event as CustomEvent<unknown>).detail);
      dialog.showModal();
    };
    window.addEventListener(emailSignupEvent, open);
    readLang();
    applyMobile();
    media.addEventListener?.("change", applyMobile);

    return () => {
      form.removeEventListener("submit", onSubmit);
      media.removeEventListener?.("change", applyMobile);
      window.removeEventListener(emailSignupEvent, open);
      observer.disconnect();
      section.remove();
      dialog.remove();
    };
  }, [pathname]);

  return null;
}
