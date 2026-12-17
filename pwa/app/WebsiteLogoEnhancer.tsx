"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const LOGO = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/assets/hassoun-logo.png?v=20261217-gold`;
const LOCATION_CACHE_KEY = "hassoun-web-location-prayer-times-v2";

function makeLogo(size = 48, radius = 14) {
  const img = document.createElement("img");
  img.src = LOGO;
  img.alt = "Hassoun";
  img.dataset.hassounBrand = "official";
  img.style.cssText = `width:${size}px;height:${size}px;object-fit:contain;object-position:center;border-radius:${radius}px;display:block;padding:0;box-sizing:border-box;background:transparent`;
  return img;
}

function currentPlaceLabel() {
  try {
    const raw = window.localStorage.getItem(LOCATION_CACHE_KEY);
    if (!raw) return "";
    const parsed = JSON.parse(raw) as { placeLabel?: string; sourceLabel?: string };
    const label=typeof parsed.placeLabel==="string"?parsed.placeLabel.trim():"";
    const arabic=document.documentElement.lang.toLowerCase().startsWith("ar");
    if(/windsor/i.test(label)||(/[\u0600-\u06ff]/.test(label)&&/Ontario/i.test(label)&&/Windsor Islamic Association/i.test(parsed.sourceLabel||"")))return arabic?"وندسور، أونتاريو":"Windsor, Ontario";
    return label;
  } catch {
    return "";
  }
}

function applyVisibleLocation() {
  const card = document.querySelector<HTMLElement>(".next-prayer-card");
  if (!card) return;

  let row = card.querySelector<HTMLElement>("[data-hassoun-current-location]");
  if (!row) {
    row = document.createElement("p");
    row.dataset.hassounCurrentLocation = "true";
    row.style.cssText = "margin:0 0 14px;font-weight:700;font-size:15px;line-height:1.3;letter-spacing:.01em;color:inherit;opacity:.95;display:flex;align-items:center;gap:6px";
    const head = card.querySelector<HTMLElement>(".next-card-head");
    if (head) head.insertAdjacentElement("afterend", row);
    else card.prepend(row);
  }

  const label = currentPlaceLabel();
  const eyebrow=document.querySelector<HTMLElement>(".dashboard .date-column .eyebrow");
  if(eyebrow&&label&&eyebrow.textContent!==label)eyebrow.textContent=label;
  row.textContent = label ? `📍 ${label}` : "📍 Current location";
}

export default function WebsiteLogoEnhancer() {
  const pathname = usePathname();

  useEffect(() => {
    const apply = () => {
      document.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
        const src = img.getAttribute("src") || "";
        if (
          src.includes("hassoun-logo.png") ||
          src.includes("hassoun-official-logo.jpg") ||
          src.includes("hassoun-brand.svg") ||
          src.includes("hassoun-brand-safe.svg") ||
          src.includes("hassoun-app-icon.svg") ||
          src.includes("favicon-logo.png") ||
          src.includes("app-icon.svg") ||
          src.includes("icon-192.png") ||
          src.includes("icon-512.png") ||
          src.includes("apple-touch-icon.png") ||
          src.includes("maskable-icon-512.png")
        ) {
          if (img.src !== new URL(LOGO, window.location.origin).href) img.src = LOGO;
          img.dataset.hassounBrand = "official";
        }
        if (img.dataset.hassounBrand === "official") {
          img.style.objectFit = "contain";
          img.style.objectPosition = "center";
          img.style.background = "transparent";
          img.style.padding = "0";
          img.style.boxSizing = "border-box";
        }
      });

      document.querySelectorAll<HTMLElement>(".brand-mark").forEach((target) => {
        if (target.dataset.hassounBrandApplied === "true") return;
        target.dataset.hassounBrandApplied = "true";
        const existing = target.querySelector<HTMLImageElement>("img[data-hassoun-brand]");
        if (!existing) target.textContent = "";
        target.style.overflow = "hidden";
        target.style.padding = "0";
        target.style.background = "transparent";
        target.style.display = "flex";
        target.style.alignItems = "center";
        target.style.justifyContent = "center";
        const logo = existing ?? makeLogo(48, 12);
        logo.style.width = "100%";
        logo.style.height = "100%";
        if (!existing) target.appendChild(logo);
      });

      const pageBrandTargets = [
        "main > .parity-hero > .hero-badge",
        "main.games-web-page > .games-hero:not(.compact) > .hero-badge",
        "main > .utility-hero > .utility-mark",
      ];
      pageBrandTargets.forEach((selector) => {
        const target = document.querySelector<HTMLElement>(selector);
        if (!target || target.dataset.hassounBrandApplied === "true") return;
        target.dataset.hassounBrandApplied = "true";
        target.textContent = "";
        target.style.overflow = "hidden";
        target.style.padding = "0";
        target.style.background = "transparent";
        target.style.display = "flex";
        target.style.alignItems = "center";
        target.style.justifyContent = "center";
        const logo = makeLogo(64, 16);
        logo.style.width = "100%";
        logo.style.height = "100%";
        target.appendChild(logo);
      });

      if (pathname === "/" || pathname === "") applyVisibleLocation();

      if (pathname.includes("/quran")) {
        const brand = document.querySelector<HTMLElement>(".quran-brand");
        if (brand && !brand.querySelector("img[data-hassoun-brand]")) {
          const old = brand.querySelector<HTMLElement>(":scope > span");
          if (old) old.replaceWith(makeLogo(46, 13));
          const title = brand.querySelector("strong");
          const note = brand.querySelector("small");
          if (title) title.textContent = "Hassoun Qur’an";
          if (note) note.textContent = "Read · Listen · School";
        }
      }

      if (pathname.startsWith("/admin")) {
        Array.from(document.querySelectorAll<HTMLElement>("div,span")).forEach((node) => {
          const text = node.textContent?.trim();
          if (node.children.length === 0 && (text === "و" || text === "☪") && !node.dataset.hassounLogoReplaced) {
            node.dataset.hassounLogoReplaced = "true";
            node.textContent = "";
            node.style.overflow = "hidden";
            node.style.background = "transparent";
            node.appendChild(makeLogo(Math.max(42, Math.min(72, node.clientWidth || 48)), 14));
          }
        });
      }
    };

    apply();
    const timer = window.setInterval(apply, 700);
    return () => window.clearInterval(timer);
  }, [pathname]);

  return null;
}
