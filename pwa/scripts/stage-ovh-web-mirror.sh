#!/usr/bin/env bash
set -euo pipefail
umask 022
P="$HOME/hassoun-web-rehearsal"
LIVE="$P/web-release-9128d59/pwa/out"
BASE="$P/mirror-c44f416"
CAND="$P/mirror-07d7423"
R="https://raw.githubusercontent.com/Hassoun911/HASSOUN/07d742348e4fabde0d8b4c0edb5f38a0b704f551/pwa"
RUN="hassoun-mirror-07d7423"
case "${1:-stage}" in
 stage)
  [[ ! -e "$CAND" && -f "$BASE/app/page.tsx" && -d "$P/src/pwa/node_modules" ]]
  mkdir "$CAND"
  rsync -a --exclude=out --exclude=.next --exclude=rollback --exclude=tablet-audio "$BASE/" "$CAND/"
  for f in app/QuranHeaderSearchEnhancer.tsx app/QuranIndexEnhancer.tsx; do
    mkdir -p "$CAND/$(dirname "$f")"
    curl -fsSL --retry 2 --max-time 45 "$R/$f" -o "$CAND/$f"
    git hash-object "$CAND/$f"
  done
  sudo docker run -d --name "$RUN" -u 1000:1000 -e WOPT_STATIC_EXPORT=1 -v "$CAND:/work" -v "$P/src/pwa/node_modules:/work/node_modules:ro" -w /work node:22-bookworm-slim node node_modules/next/dist/bin/next build
  echo MIRROR_BUILD_STARTED
  ;;
 check)
  [[ "$(sudo docker wait "$RUN")" == 0 ]]
  for x in quran; do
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
  [[ ! -e "$B" && -d "$LIVE/quran-assets" ]]
  mkdir -p "$B"/{quran,masjid-tv,games}
  for x in quran; do
    find "$LIVE/$x/" -maxdepth 1 -type f \( -name 'index.html' -o -name 'index.txt' -o -name '__next*.txt' \) -exec cp -p '{}' "$B/$x/" \;
  done
  rsync -rp --chmod=D755,F644 --ignore-existing "$CAND/out/_next/static/" "$LIVE/_next/static/"
  cmp -s "$CAND/out/quran-assets/shared-index.json" "$LIVE/quran-assets/shared-index.json"
  for x in quran; do
    rsync -rp --delay-updates --chmod=D755,F644 --include='index.html' --include='index.txt' --include='__next*.txt' --exclude='*' "$CAND/out/$x/" "$LIVE/$x/"
    cmp -s "$CAND/out/$x/index.html" "$LIVE/$x/index.html"
  done
  echo WEB_MIRROR_PUBLISHED
  ;;
 *) exit 2 ;;
esac
