#!/usr/bin/env bash
set -euo pipefail
umask 022
P="$HOME/hassoun-web-rehearsal"
BASE="$P/brand-7cf7150"
CAND="$P/mosques-65d70b1"
LIVE="$P/web-release-9128d59/pwa/out"
R="https://raw.githubusercontent.com/Hassoun911/HASSOUN/65d70b1660e982295bb79cb3823c1b4102673a62/pwa"
RUN="hassoun-mosques-65d70b1"
check() {
  [[ "$(sudo docker wait "$RUN")" == 0 ]]
  for f in index.html index.txt; do test -s "$CAND/out/$f"; test -s "$LIVE/$f"; done
  grep -q '20261217-gold' "$CAND/out/index.html"
  grep -q 'Nearby Mosques' "$CAND/out/index.html"
  [[ -z "$(rsync -rcni --existing --omit-dir-times "$CAND/out/_next/static/" "$LIVE/_next/static/" | grep '^>f' || true)" ]]
  echo MOSQUE_MOBILE_BUILD_VERIFIED
}
case "${1:-stage}" in
 stage)
  [[ ! -e "$CAND" && -f "$BASE/app/page.tsx" && -d "$P/src/pwa/node_modules" ]]
  mkdir "$CAND"
  rsync -a --exclude=out --exclude=.next --exclude=rollback "$BASE/" "$CAND/"
  for f in LocationPrayerTimesEnhancer.tsx homeNearbyMosques.ts HomeCommunityCards.tsx; do curl -fsSL --retry 2 --max-time 40 "$R/app/$f" -o "$CAND/app/$f"; git hash-object "$CAND/app/$f"; done
  sudo docker run -d --name "$RUN" -u 1000:1000 -e WOPT_STATIC_EXPORT=1 -v "$CAND:/work" -v "$P/src/pwa/node_modules:/work/node_modules:ro" -w /work node:22-bookworm-slim node node_modules/next/dist/bin/next build
 ;;
 check) check;;
 publish)
  check
  B="$CAND/rollback"
  [[ ! -e "$B" ]]
  mkdir "$B"
  find "$LIVE/" -maxdepth 1 -type f \( -name 'index.html' -o -name 'index.txt' -o -name '__next*.txt' \) -exec cp -p '{}' "$B/" \;
  rsync -rp --chmod=D755,F644 --ignore-existing "$CAND/out/_next/static/" "$LIVE/_next/static/"
  rsync -rp --delay-updates --chmod=D755,F644 --include='index.html' --include='index.txt' --include='__next*.txt' --exclude='*' "$CAND/out/" "$LIVE/"
  cmp -s "$CAND/out/index.html" "$LIVE/index.html"
  echo MOSQUE_MOBILE_FIX_LIVE
 ;;
 *) exit 2;;
esac
