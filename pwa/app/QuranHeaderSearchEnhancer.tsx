"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {searchWholeQuran,type Pickthall,type QuranCorpus} from "./quran/quranWebSearch";

const API = "https://api.quran.com/api/v4";
const LAST_READ_KEY = "wopt-quran-last-read";
const SEARCH_HISTORY_KEY = "wopt-quran-search-history";
const SEARCH_TARGET_KEY = "wopt-quran-search-target";

type SearchResult = {
  verse_key?: string;
  text?: string;
  highlighted?: string;
  translations?: Array<{ text?: string }>;
};

type SearchTarget = { verseKey: string; query: string; savedAt: number; page?: number };

function stripHtml(value = "") {
  const div = document.createElement("div");
  div.innerHTML = value;
  return (div.textContent || div.innerText || "").replace(/\s+/g, " ").trim();
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\u0621-\u063A\u0641-\u064A\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function homePath(pathname: string) {
  if (pathname === "/WOPT/quran" || pathname === "/WOPT/quran/") return "/WOPT/";
  return pathname.replace(/\/quran\/?$/, "/");
}

function readHistory() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(SEARCH_HISTORY_KEY) || "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string").slice(0, 8) : [];
  } catch {
    return [] as string[];
  }
}

function saveHistory(query: string) {
  const next = [query, ...readHistory().filter((item) => item.toLowerCase() !== query.toLowerCase())].slice(0, 8);
  window.localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
  return next;
}

export default function QuranHeaderSearchEnhancer() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname.endsWith("/quran") && !pathname.endsWith("/quran/")) return;

    const style = document.createElement("style");
    style.dataset.woptQuranHeaderSearch = "true";
    style.textContent = `
      .wopt-ref-safe-brand{font-family:Arial,sans-serif!important;font-weight:900!important;font-size:24px!important;letter-spacing:-.02em!important;cursor:pointer!important}
      .wopt-search-backdrop{position:fixed;z-index:4000;inset:0;display:none;background:rgba(0,0,0,.38);align-items:flex-start;justify-content:center;padding:calc(env(safe-area-inset-top) + 74px) 12px 18px}.wopt-search-backdrop.open{display:flex}
      .wopt-search-sheet{width:min(720px,100%);max-height:82dvh;overflow:hidden;border-radius:22px;background:#fff;box-shadow:0 26px 80px rgba(0,0,0,.28);display:flex;flex-direction:column}
      .wopt-search-summary[hidden]{display:none!important}.wopt-search-summary{padding:11px 14px;background:#eaf7f0;color:#123f32;border-bottom:1px solid #c8e4d6;text-align:start}.wopt-search-summary strong{display:block;font-size:16px}.wopt-search-summary .basis{font-size:12px;line-height:1.45}.wopt-search-summary details{font-size:13px;line-height:1.55;margin:4px 0 0}.wopt-search-summary summary{cursor:pointer;color:#0d5d49;font-weight:800;padding:4px 0}.wopt-search-summary .smart-links{display:flex;gap:6px;flex-wrap:wrap}.wopt-search-summary a{color:#0b5b45;text-decoration:underline}.wopt-search-summary button{border:1px solid #a2ccc0;background:white;border-radius:999px;padding:5px 9px;color:#124a3b;min-height:30px}.wopt-search-summary p{margin:6px 0}
      .wopt-search-head{display:flex;align-items:center;gap:9px;padding:14px;border-bottom:1px solid #ececec}.wopt-search-head input{flex:1;min-width:0;height:46px;border:1px solid #d8dcda;border-radius:14px;padding:0 14px;font-size:16px;outline:none}.wopt-search-head input:focus{border-color:#35aaa8;box-shadow:0 0 0 3px rgba(53,170,168,.12)}.wopt-search-go{height:46px;padding:0 16px;border:0;border-radius:14px;background:#0b6653;color:#fff;font-weight:800}.wopt-search-close{width:42px;height:42px;border:0;border-radius:50%;background:#f1f3f2;font-size:22px}
      .wopt-search-help{padding:10px 16px;color:#77807d;font-size:12px;border-bottom:1px solid #f0f0f0}.wopt-search-results{overflow:auto;padding:8px 10px 14px}.wopt-search-status{padding:22px 16px;text-align:center;color:#65706d}.wopt-search-result{width:100%;border:0;border-bottom:1px solid #eceeee;background:#fff;padding:14px 10px;text-align:left;cursor:pointer}.wopt-search-result:active{background:#f4faf8}.wopt-search-result:last-child{border-bottom:0}.wopt-search-key{display:inline-block;margin-bottom:7px;padding:4px 8px;border-radius:999px;background:#eaf7f3;color:#0b6653;font-size:11px;font-weight:900}.wopt-search-ar{font-family:"Noto Naskh Arabic","Amiri",serif;direction:rtl;text-align:right;font-size:23px;line-height:1.65;color:#171717}.wopt-search-en{margin-top:6px;color:#5f6664;font-size:13px;line-height:1.45}
      .wopt-search-history{padding:14px 16px 10px;border-bottom:1px solid #f0f0f0}.wopt-search-history-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:9px}.wopt-search-history-head strong{font-size:12px;color:#4e5956}.wopt-search-history-head button{border:0;background:transparent;color:#0b6653;font-size:11px;font-weight:800}.wopt-search-chips{display:flex;gap:7px;flex-wrap:wrap}.wopt-search-chip{border:1px solid #dbe7e3;border-radius:999px;background:#f4faf8;color:#174f42;padding:7px 11px;font-size:12px}.wopt-search-history.empty{display:none}
      .mushaf-ayah.wopt-search-hit{background:#fff3a8!important;box-shadow:0 0 0 6px rgba(237,184,36,.26)!important;border-radius:8px!important;transition:background .25s ease,box-shadow .25s ease}.quran-word.wopt-search-word{background:#efcf60!important;color:#111!important;border-radius:5px!important;box-shadow:0 0 0 3px rgba(239,207,96,.26)!important}
      @media(max-width:600px){.wopt-search-backdrop{padding:calc(env(safe-area-inset-top) + 58px) 8px 8px}.wopt-search-sheet{max-height:88dvh;border-radius:18px}.wopt-search-head{padding:10px}.wopt-search-head input{font-size:15px}.wopt-search-ar{font-size:21px}.wopt-ref-safe-brand{font-size:22px!important}}
    `;
    document.head.appendChild(style);

    const overlay = document.createElement("div");
    overlay.className = "wopt-search-backdrop";
    overlay.innerHTML = `
      <section class="wopt-search-sheet" role="dialog" aria-modal="true" aria-label="Search Qur’an">
        <div class="wopt-search-head">
          <input type="search" inputmode="search" autocomplete="off" placeholder="Search Arabic, English, 2:255, or paste Qur’an text" aria-label="Search Qur’an">
          <button class="wopt-search-go" type="button">Search</button>
          <button class="wopt-search-close" type="button" aria-label="Close">×</button>
        </div>
        <div class="wopt-search-help">Search Arabic or English, paste Qur’an text, or enter a verse like 2:255. Tap a result to open and highlight it.</div>
        <div class="wopt-search-summary" hidden></div>
        <div class="wopt-search-history empty"><div class="wopt-search-history-head"><strong>Recent searches</strong><button type="button" data-clear-history>Clear</button></div><div class="wopt-search-chips"></div></div>
        <div class="wopt-search-results"><div class="wopt-search-status">Type something to search the full Qur’an.</div></div>
      </section>`;
    document.body.appendChild(overlay);

    const input = overlay.querySelector<HTMLInputElement>("input")!;
    const results = overlay.querySelector<HTMLElement>(".wopt-search-results")!;
    const summary = overlay.querySelector<HTMLElement>(".wopt-search-summary")!;
    const historyBox = overlay.querySelector<HTMLElement>(".wopt-search-history")!;
    const chips = overlay.querySelector<HTMLElement>(".wopt-search-chips")!;
    let corpusPromise: Promise<[QuranCorpus,Pickthall]> | null = null;
    function loadCorpus() {
      return corpusPromise ??= Promise.all([
        fetch("/quran-assets/tanzil-uthmani.json").then(r=>{if(!r.ok)throw new Error("Arabic text");return r.json() as Promise<QuranCorpus>}),
        fetch("/quran-assets/pickthall-en.json").then(r=>{if(!r.ok)throw new Error("English text");return r.json() as Promise<Pickthall>}),
      ]).catch(error=>{corpusPromise=null;throw error});
    }
    input.addEventListener("input",()=>{summary.hidden=true;});
    let searching = false;
    let activeQuery = "";
    let searchReturnScroll = 0;
    let searchResultActive = false;
    let highlightClearTimer = 0;

    const renderHistory = () => {
      const history = readHistory();
      historyBox.classList.toggle("empty", !history.length);
      chips.innerHTML = history.map((item) => `<button class="wopt-search-chip" type="button" data-history="${encodeURIComponent(item)}">${escapeHtml(item)}</button>`).join("");
    };

    const render = (items: SearchResult[]) => {
      if (!items.length) {
        results.innerHTML = `<div class="wopt-search-status">No matching ayat found. Try a shorter phrase.</div>`;
        return;
      }
      results.innerHTML = items.slice(0, 40).map((item) => {
        const key = item.verse_key || "";
        const arabic = stripHtml(item.text || item.highlighted || "");
        const english = stripHtml(item.translations?.[0]?.text || "");
        return `<button class="wopt-search-result" type="button" data-key="${escapeHtml(key)}"><span class="wopt-search-key">${escapeHtml(key)}</span><div class="wopt-search-ar">${escapeHtml(arabic)}</div>${english ? `<div class="wopt-search-en">${escapeHtml(english)}</div>` : ""}</button>`;
      }).join("");
    };

    const runSearch = async (forced?: string) => {
      if (searching) return;
      const query = (forced ?? input.value).trim();
      if (!query) return;
      input.value = query;
      activeQuery = query;
      saveHistory(query);
      renderHistory();
      searching = true;
      summary.hidden=true;summary.replaceChildren();
      results.innerHTML = `<div class="wopt-search-status">Searching the Qur’an…</div>`;
      try {
        const direct = query.match(/^\s*(\d{1,3})\s*[:\/]\s*(\d{1,3})\s*$/);
        if (direct) {
          const key = `${Number(direct[1])}:${Number(direct[2])}`;
          const response = await fetch(`${API}/verses/by_key/${encodeURIComponent(key)}?language=en&words=false&translations=131&fields=text_uthmani`);
          if (!response.ok) throw new Error("verse");
          const data = await response.json();
          const verse = data.verse || {};
          render([{ verse_key: verse.verse_key || key, text: verse.text_uthmani || "", translations: verse.translations || [] }]);
        } else {
          const [arabicText, english] = await loadCorpus();
          const matched = searchWholeQuran(query, arabicText, english);
          render(matched.verses.map(row=>({verse_key:row.key,text:row.verse.text,translations:row.meaning?[{text:row.meaning}]:[]})));
          const source = matched.arabic ? '<a href="https://tanzil.net/" target="_blank" rel="noreferrer">Tanzil Uthmani Arabic text</a>' : '<a href="https://alquran.cloud/" target="_blank" rel="noreferrer">Pickthall English translation</a>';
          const mercy = ["mercy","رحمه","الرحمه"].includes(matched.term);
          const pig = matched.related.length>0 && matched.term==="pork";
          const signs = ["sign","signs","ايه","ايات","الايات"].includes(matched.term);
          const curated = mercy ? {
            en:"Mercy or compassion. The Qur’anic Arabic Corpus lists 339 occurrences of the root ر ح م across nine forms. The search count above measures the entered word or phrase, not the whole root.",
            ar:"الرحمة والرأفة. يحصي مشروع المدونة القرآنية 339 ورودًا للجذر ر ح م في تسع صيغ. أمّا العدد أعلاه فللكلمة أو العبارة المبحوث عنها وليس للجذر كله.",
            refs:[["7:156","Mercy encompasses all things","سعة الرحمة"],["39:53","Hope and forgiveness","الرجاء والمغفرة"]],
            link:'<a href="https://corpus.quran.com/qurandictionary.jsp?q=rHm" target="_blank" rel="noreferrer">Qur’anic Arabic Corpus · Root ر ح م</a>'
          } : pig ? {
            en:"The search groups pig, swine, and pork. Some passages discuss food and the exception for necessity; others use the word in a different context. Compare the verses rather than reading them as one claim.",
            ar:"يجمع البحث بين صيغ الخنزير ولحمه في الترجمة. تتناول بعض الآيات أحكام الطعام والضرورة، ويأتي اللفظ في سياق مختلف في آيات أخرى.",
            refs:[["2:173","Food and necessity","الطعام والضرورة"],["5:60","A different context","سياق مختلف"]],
            link:''
          } : signs ? {
            en:"The Qur’an invites reflection on signs in creation. For example, it points to the diversity of languages and colours.",
            ar:"يدعو القرآن إلى التفكر في آيات الخلق، ومنها اختلاف الألسنة والألوان.",
            refs:[["30:22","Languages and colours","اختلاف الألسنة والألوان"]],
            link:''
          } : null;
          const context = curated?.refs ?? matched.verses.slice(0,3).map(row=>[row.key,"",""]);
          const chips = context.map(([key,en,ar])=>'<button type="button" data-smart-verse="'+escapeHtml(key)+'">'+escapeHtml((matched.arabic ? ar : en) ? key+' · '+(matched.arabic ? ar : en) : key)+'</button>').join("");
          const related = pig ? ' · pig / swine / pork grouped' : "";
          const limited = matched.verses.length>40 ? ' · showing the first 40 verses' : "";
          const details = chips || curated ? '<details><summary>'+(matched.arabic?"المعنى والسياق":"Meaning & related verses")+'</summary>'+(curated ? '<p'+(matched.arabic?' dir="rtl" lang="ar"':'')+'>'+escapeHtml(matched.arabic ? curated.ar : curated.en)+'</p>' : '')+'<div class="smart-links">'+chips+'</div>'+(curated?.link ? '<p>'+curated.link+'</p>' : '')+'</details>' : "";
          summary.innerHTML = '<strong role="status">'+matched.occurrences+' matches in '+matched.verses.length+' verses</strong><div class="basis">'+source+' · exact words or phrases'+related+limited+'</div>'+details;
          summary.hidden=false;
        }
      } catch {
        results.innerHTML = `<div class="wopt-search-status">Search could not load. Check your connection and try again.</div>`;
      } finally {
        searching = false;
      }
    };

    const isRenderedVerseNode = (node: HTMLElement) => {
      const style = window.getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity || 1) === 0) return false;
      const rect = node.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };

    const clearSearchHighlight = () => {
      if (highlightClearTimer) {
        window.clearTimeout(highlightClearTimer);
        highlightClearTimer = 0;
      }
      document.querySelectorAll(".wopt-search-hit,.wopt-search-word").forEach((node) => node.classList.remove("wopt-search-hit", "wopt-search-word"));
    };

    const applyPendingHighlight = () => {
      let target: SearchTarget | null = null;
      try { target = JSON.parse(window.localStorage.getItem(SEARCH_TARGET_KEY) || "null") as SearchTarget | null; } catch { target = null; }
      if (!target?.verseKey || Date.now() - target.savedAt > 180000) return false;

      const matches = Array.from(document.querySelectorAll<HTMLElement>(`[data-verse-key="${target.verseKey}"]`));
      const ayah = matches.find((node) => Boolean(node.closest(".wopt-printed-reader")) && isRenderedVerseNode(node))
        || matches.find(isRenderedVerseNode)
        || null;
      if (!ayah) return false;

      clearSearchHighlight();
      ayah.classList.add("wopt-search-hit");

      const q = normalize(target.query);
      if (q && !/^\d{1,3}\s*[:\/]\s*\d{1,3}$/.test(target.query)) {
        const terms = q.split(" ").filter((term) => term.length > 1);
        ayah.querySelectorAll<HTMLElement>(".quran-word").forEach((word) => {
          const wordText = normalize(word.textContent || "");
          if (wordText && terms.some((term) => wordText.includes(term) || term.includes(wordText))) word.classList.add("wopt-search-word");
        });
      }

      ayah.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
      window.localStorage.removeItem(SEARCH_TARGET_KEY);
      highlightClearTimer = window.setTimeout(clearSearchHighlight, 20000);
      return true;
    };

    const waitForPendingHighlight = async () => {
      const started = Date.now();
      while (Date.now() - started < 6500) {
        if (applyPendingHighlight()) return true;
        await new Promise((resolve) => window.setTimeout(resolve, 100));
      }
      return false;
    };

    const pageForVerse = async (key: string) => {
      const localNodes = Array.from(document.querySelectorAll<HTMLElement>(`[data-verse-key="${key}"]`));
      const local = localNodes.find(isRenderedVerseNode) || localNodes[0];
      const localPage = Number(local?.dataset.page || local?.closest<HTMLElement>("[data-printed-page]")?.dataset.printedPage || 0);
      if (localPage) return localPage;
      try {
        const response = await fetch(`${API}/verses/by_key/${encodeURIComponent(key)}?language=en&words=false&fields=page_number`);
        if (!response.ok) return 0;
        const data = await response.json() as { verse?: { page_number?: number } };
        return Number(data.verse?.page_number || 0);
      } catch {
        return 0;
      }
    };

    const open = (restoreResults = false) => {
      renderHistory();
      overlay.classList.add("open");
      if (restoreResults) {
        window.setTimeout(() => { results.scrollTop = searchReturnScroll; }, 0);
      } else {
        window.setTimeout(() => input.focus(), 40);
      }
    };
    const close = () => overlay.classList.remove("open");

    const navigateToResult = async (key: string) => {
      const chapterId = Number(key.split(":")[0]);
      const query = activeQuery || input.value.trim();
      const page = await pageForVerse(key);
      if (!page) {
        results.insertAdjacentHTML("afterbegin", `<div class="wopt-search-status">Could not open ${escapeHtml(key)}. Please try again.</div>`);
        return;
      }

      const savedAt = Date.now();
      searchReturnScroll = results.scrollTop;
      searchResultActive = true;
      window.localStorage.setItem(LAST_READ_KEY, JSON.stringify({ chapterId, verseKey: key, page, savedAt }));
      window.localStorage.setItem(SEARCH_TARGET_KEY, JSON.stringify({ verseKey: key, query, page, savedAt } satisfies SearchTarget));
      window.history.pushState(
        { woptQuranSearchResult: true, key, query, page, searchScroll: searchReturnScroll },
        "",
        `${pathname}?searchVerse=${encodeURIComponent(key)}`,
      );
      close();
      window.dispatchEvent(new CustomEvent("wopt-quran-book-mode", { detail: { enabled: true, page } }));
      window.setTimeout(() => { void waitForPendingHighlight(); }, 60);
    };

    const onPopState = (event: PopStateEvent) => {
      const state = (event.state || {}) as { woptQuranSearchResult?: boolean; key?: string; query?: string; page?: number; searchScroll?: number };
      if (state.woptQuranSearchResult && state.key && state.page) {
        searchResultActive = true;
        activeQuery = state.query || activeQuery;
        input.value = activeQuery;
        searchReturnScroll = Number(state.searchScroll || 0);
        const savedAt = Date.now();
        window.localStorage.setItem(SEARCH_TARGET_KEY, JSON.stringify({ verseKey: state.key, query: activeQuery, page: state.page, savedAt } satisfies SearchTarget));
        close();
        window.dispatchEvent(new CustomEvent("wopt-quran-book-mode", { detail: { enabled: true, page: state.page } }));
        window.setTimeout(() => { void waitForPendingHighlight(); }, 60);
        return;
      }

      if (searchResultActive) {
        searchResultActive = false;
        window.localStorage.removeItem(SEARCH_TARGET_KEY);
        clearSearchHighlight();
        open(true);
      }
    };

    const capture = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const brand = target.closest<HTMLElement>(".wopt-ref-safe-brand,[data-ref='home']");
      if (brand) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        window.location.href = homePath(pathname);
        return;
      }
      const search = target.closest<HTMLElement>("[data-ref='search']");
      if (search) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        open();
      }
    };

    document.addEventListener("click", capture, true);
    overlay.addEventListener("click", (event) => {
      const target = event.target as HTMLElement;
      if (target === overlay || target.closest(".wopt-search-close")) {
        close();
        return;
      }
      if (target.closest(".wopt-search-go")) {
        void runSearch();
        return;
      }
      if (target.closest("[data-clear-history]")) {
        window.localStorage.removeItem(SEARCH_HISTORY_KEY);
        renderHistory();
        return;
      }
      const history = target.closest<HTMLButtonElement>(".wopt-search-chip[data-history]");
      if (history?.dataset.history) {
        const query = decodeURIComponent(history.dataset.history);
        void runSearch(query);
        return;
      }
      const related = target.closest<HTMLButtonElement>("[data-smart-verse]");
      if(related?.dataset.smartVerse){void navigateToResult(related.dataset.smartVerse);return;}
      const result = target.closest<HTMLButtonElement>(".wopt-search-result[data-key]");
      if (result?.dataset.key) {
        void navigateToResult(result.dataset.key);
      }
    });

    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        void runSearch();
      }
      if (event.key === "Escape") close();
    });

    window.addEventListener("popstate", onPopState);

    renderHistory();
    let highlightAttempts = 0;
    const highlightTimer = window.setInterval(() => {
      highlightAttempts += 1;
      if (applyPendingHighlight() || highlightAttempts > 60) window.clearInterval(highlightTimer);
    }, 300);

    return () => {
      window.clearInterval(highlightTimer);
      if (highlightClearTimer) window.clearTimeout(highlightClearTimer);
      window.removeEventListener("popstate", onPopState);
      document.removeEventListener("click", capture, true);
      overlay.remove();
      style.remove();
    };
  }, [pathname]);

  return null;
}
