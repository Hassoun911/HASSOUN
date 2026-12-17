#!/usr/bin/env bash
set -euo pipefail
umask 022
P="$HOME/hassoun-web-rehearsal"
BASE="$P/mirror-7261e73"
CAND="$P/brand-7cf7150"
LIVE="$P/web-release-9128d59/pwa/out"
R="https://raw.githubusercontent.com/Hassoun911/HASSOUN/7cf71505e6f79eb99d6e6969caaac4f34d8e4eef/pwa"
RUN="hassoun-brand-7cf7150"
stage() {
  [[ ! -e "$CAND" && -f "$BASE/app/page.tsx" && -d "$P/src/pwa/node_modules" ]]
  mkdir "$CAND"
  rsync -a --exclude=out --exclude=.next --exclude=rollback --exclude=tablet-audio "$BASE/" "$CAND/"
  for f in app/PrayerAlertAudioEnhancer.tsx app/QuranAudioSystem.tsx app/RemoteAppControl.tsx app/WebAppNav.tsx app/WebsiteLogoEnhancer.tsx app/about/page.tsx app/admin/CrmDashboard.tsx app/admin/layout.tsx app/admin/school/page.tsx app/apple-icon.png app/email/manage/page.tsx app/icon.png app/layout.tsx app/masjid-tv/TvTickerFooter.tsx app/masjid-tv/devices/TickerControl.tsx app/masjid-tv/devices/page.tsx app/masjid-tv/pixel-replica.css app/more/page.tsx app/page.tsx app/support/page.tsx public/apple-touch-icon.png public/assets/apple-touch-icon.png public/assets/favicon.ico public/assets/favicon.png public/assets/hassoun-logo.png public/assets/icon-192.png public/assets/icon-512.png public/favicon-logo.png public/favicon.ico public/hassoun-logo.png public/hassoun-official-logo.jpg public/icon-192.png public/icon-512.png public/manifest.webmanifest public/maskable-icon-512.png public/sw.js app/LocationPrayerTimesEnhancer.tsx app/masjid-tv/page.tsx app/masjid-tv/displayViewport.ts app/QuranIndexEnhancer.tsx app/QuranReferenceControlsEnhancer.tsx app/quran/sharedReadingPreference.ts app/HomeCommunityCards.tsx; do
    mkdir -p "$CAND/$(dirname "$f")"
    curl -fsSL --retry 2 --max-time 40 "$R/$f" -o "$CAND/$f"
    git hash-object "$CAND/$f"
  done
  sudo docker run -d --name "$RUN" -u 1000:1000 -e WOPT_STATIC_EXPORT=1 -v "$CAND:/work" -v "$P/src/pwa/node_modules:/work/node_modules:ro" -w /work node:22-bookworm-slim node node_modules/next/dist/bin/next build
  echo HASSOUN_GOLD_BUILD_STARTED
}
routes() { (cd "$CAND/out"; find . -type f -name index.html -printf '%h\n' | sort -u); }
check() {
  [[ "$(sudo docker wait "$RUN")" == 0 ]]
  for f in index.html quran/index.html masjid-tv/index.html games/index.html admin/index.html; do
    test -s "$CAND/out/$f"; test -s "$LIVE/$f"; grep -q '20261217-gold' "$CAND/out/$f"
  done
  for f in apple-touch-icon.png assets/apple-touch-icon.png assets/favicon.ico assets/favicon.png assets/hassoun-logo.png assets/icon-192.png assets/icon-512.png favicon-logo.png favicon.ico hassoun-logo.png hassoun-official-logo.jpg icon-192.png icon-512.png manifest.webmanifest maskable-icon-512.png sw.js; do test -s "$CAND/out/$f"; done
  grep -q 'Nearby Mosques' "$CAND/out/index.html"
  [[ -z "$(rsync -rcni --existing --omit-dir-times "$CAND/out/_next/static/" "$LIVE/_next/static/" | grep '^>f' || true)" ]]
  echo HASSOUN_GOLD_BUILD_VERIFIED
}
publish() {
  check
  local f x B="$CAND/rollback"
  [[ ! -e "$B" ]]
  mkdir "$B"
  routes > "$B/routes.txt"
  while IFS= read -r x; do
    [[ -f "$LIVE/$x/index.html" ]] || continue
    mkdir -p "$B/routes/$x"
    find "$LIVE/$x/" -maxdepth 1 -type f \( -name 'index.html' -o -name 'index.txt' -o -name '__next*.txt' \) -exec cp -p '{}' "$B/routes/$x/" \;
  done < "$B/routes.txt"
  for f in apple-touch-icon.png assets/apple-touch-icon.png assets/favicon.ico assets/favicon.png assets/hassoun-logo.png assets/icon-192.png assets/icon-512.png favicon-logo.png favicon.ico hassoun-logo.png hassoun-official-logo.jpg icon-192.png icon-512.png manifest.webmanifest maskable-icon-512.png sw.js; do
    mkdir -p "$B/public/$(dirname "$f")"
    if [[ -f "$LIVE/$f" ]]; then cp -p "$LIVE/$f" "$B/public/$f"; else echo "$f" >> "$B/new-public-files"; fi
  done
  for f in 404.html 404/index.html; do
    if [[ -f "$CAND/out/$f" && -f "$LIVE/$f" ]]; then mkdir -p "$B/fallback/$(dirname "$f")"; cp -p "$LIVE/$f" "$B/fallback/$f"; fi
  done
  rsync -rp --chmod=D755,F644 --ignore-existing "$CAND/out/_next/static/" "$LIVE/_next/static/"
  for f in apple-touch-icon.png assets/apple-touch-icon.png assets/favicon.ico assets/favicon.png assets/hassoun-logo.png assets/icon-192.png assets/icon-512.png favicon-logo.png favicon.ico hassoun-logo.png hassoun-official-logo.jpg icon-192.png icon-512.png manifest.webmanifest maskable-icon-512.png; do mkdir -p "$LIVE/$(dirname "$f")"; rsync -p --chmod=F644 "$CAND/out/$f" "$LIVE/$f"; done
  while IFS= read -r x; do
    [[ -f "$LIVE/$x/index.html" ]] || continue
    rsync -rp --delay-updates --chmod=D755,F644 --include='index.html' --include='index.txt' --include='__next*.txt' --exclude='*' "$CAND/out/$x/" "$LIVE/$x/"
    cmp -s "$CAND/out/$x/index.html" "$LIVE/$x/index.html"
  done < "$B/routes.txt"
  for f in 404.html 404/index.html; do if [[ -f "$B/fallback/$f" ]]; then rsync -p --chmod=F644 "$CAND/out/$f" "$LIVE/$f"; fi; done
  rsync -p --chmod=F644 "$CAND/out/sw.js" "$LIVE/sw.js"
  echo HASSOUN_GOLD_PUBLIC_WEB_LIVE
}
case "${1:-stage}" in stage) stage;; check) check;; publish) publish;; *) exit 2;; esac
