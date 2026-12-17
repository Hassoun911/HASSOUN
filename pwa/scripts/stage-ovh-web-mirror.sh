#!/usr/bin/env bash
set -euo pipefail
umask 022
P="$HOME/hassoun-web-rehearsal"
LIVE="$P/web-release-9128d59/pwa/out"
BASE="$P/mobile-home-4daf71a"
CAND="$P/mirror-c44f416"
R="https://raw.githubusercontent.com/Hassoun911/HASSOUN/c44f4167c602cc187c45420e5c2cc6285da6974e/pwa"
RUN="hassoun-mirror-c44f416"
case "${1:-stage}" in
 stage)
  [[ ! -e "$CAND" && -f "$BASE/app/page.tsx" && -d "$P/src/pwa/node_modules" ]]
  mkdir "$CAND"
  rsync -a --exclude=out --exclude=.next --exclude=rollback --exclude=tablet-audio "$BASE/" "$CAND/"
  for f in app/CompactEmailAdhanSignup.tsx app/HomeCommunityCards.tsx app/LocationPrayerTimesEnhancer.tsx app/homeNearbyMosques.ts app/page.tsx app/quran/page.tsx app/quran/quranWebSearch.ts public/quran-assets/pickthall-en.json public/quran-assets/shared-index.json public/quran-assets/tanzil-uthmani.json app/games/DailyQuiz.tsx app/games/islamicPracticeBank.ts app/games/islamicQuiz.ts app/games/page.tsx app/dailyIslamicContent.ts app/masjid-tv/TabletWallDisplayMode.tsx app/masjid-tv/verified-wall-countdown.ts; do
    mkdir -p "$CAND/$(dirname "$f")"
    curl -fsSL --retry 2 --max-time 45 "$R/$f" -o "$CAND/$f"
    git hash-object "$CAND/$f"
  done
  sudo docker run -d --name "$RUN" -u 1000:1000 -e WOPT_STATIC_EXPORT=1 -v "$CAND:/work" -v "$P/src/pwa/node_modules:/work/node_modules:ro" -w /work node:22-bookworm-slim node node_modules/next/dist/bin/next build
  echo MIRROR_BUILD_STARTED
  ;;
 check)
  [[ "$(sudo docker wait "$RUN")" == 0 ]]
  for x in . games quran masjid-tv; do
    test -s "$CAND/out/$x/index.html"
    test -s "$CAND/out/$x/index.txt"
  done
  for f in pickthall-en shared-index tanzil-uthmani; do test -s "$CAND/out/quran-assets/$f.json"; done
  grep -q 'hassoun-home-apk' "$CAND/out/index.html"
  grep -q 'Nearby Mosque' "$CAND/out/index.html"
  # Existing immutable asset names must never have different bytes.
  [[ -z "$(rsync -rcni --existing --omit-dir-times "$CAND/out/_next/static/" "$LIVE/_next/static/" | grep '^>f' || true)" ]]
  echo MIRROR_BUILD_VERIFIED
  ;;
 publish)
  bash "$0" check
  [[ -f "$LIVE/index.html" && -f "$LIVE/quran/index.html" && -f "$LIVE/masjid-tv/index.html" && -f "$LIVE/games/index.html" ]]
  B="$CAND/rollback"
  [[ ! -e "$B" && ! -e "$LIVE/quran-assets" ]]
  mkdir -p "$B"/{quran,masjid-tv,games}
  for x in . games quran masjid-tv; do
    find "$LIVE/$x/" -maxdepth 1 -type f \( -name 'index.html' -o -name 'index.txt' -o -name '__next*.txt' \) -exec cp -p '{}' "$B/$x/" \;
  done
  rsync -rp --chmod=D755,F644 --ignore-existing "$CAND/out/_next/static/" "$LIVE/_next/static/"
  rsync -rp --chmod=D755,F644 "$CAND/out/quran-assets/" "$LIVE/quran-assets/"
  for x in quran games masjid-tv .; do
    rsync -rp --delay-updates --chmod=D755,F644 --include='index.html' --include='index.txt' --include='__next*.txt' --exclude='*' "$CAND/out/$x/" "$LIVE/$x/"
    cmp -s "$CAND/out/$x/index.html" "$LIVE/$x/index.html"
  done
  echo WEB_MIRROR_PUBLISHED
  ;;
 *) exit 2 ;;
esac
