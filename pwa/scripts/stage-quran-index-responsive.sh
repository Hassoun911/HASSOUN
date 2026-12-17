#!/usr/bin/env bash
set -euo pipefail
umask 022
P="$HOME/hassoun-web-rehearsal"
BASE="$P/mosques-65d70b1"
CAND="$P/quran-index-45ce5fd"
LIVE="$P/web-release-9128d59/pwa/out"
PATCH="45ce5fd53c88e2ae42ddb17f3ea83540070255d2"
R="https://raw.githubusercontent.com/Hassoun911/HASSOUN/$PATCH/pwa/app/quran/page.tsx"
RUN="hassoun-quran-index-45ce5fd"
MARK="hassoun-responsive-quran-index"
route_hashes() {
  (cd "$1" && find quran -maxdepth 1 -type f \( -name 'index.html' -o -name 'index.txt' -o -name '__next*.txt' \) -print0 | LC_ALL=C sort -z | xargs -0 -r sha256sum)
}
verify_patch() {
  test -s "$CAND/app/quran/page.tsx"
  grep -q "$MARK" "$CAND/app/quran/page.tsx"
  [[ "$(git hash-object "$CAND/app/quran/page.tsx")" == d09bdead51f51ed844dd3d5248eb31b6ca1d180a ]]
}
verify_candidate() {
  verify_patch
  [[ "$(sudo docker wait "$RUN")" == 0 ]] || { sudo docker logs --tail 80 "$RUN" >&2; return 1; }
  local html="$CAND/out/quran/index.html" rsc="$CAND/out/quran/index.txt"
  test -s "$html" && test -s "$rsc" && test -s "$LIVE/quran/index.html" && test -s "$LIVE/quran/index.txt"
  grep -q "$MARK" "$html"
  grep -q 'grid-template-columns:repeat(3,minmax(0,1fr))' "$html"
  grep -q 'QuranPage\|app/quran/page\|quran' "$rsc"
  [[ -z "$(rsync -rcni --existing --omit-dir-times "$CAND/out/_next/static/" "$LIVE/_next/static/" | grep '^>f' || true)" ]] || { echo "Existing immutable asset has different bytes; stop." >&2; return 1; }
  python3 - "$CAND/out" "$LIVE" <<'PY'
from pathlib import Path
import re, sys
candidate, live = map(Path, sys.argv[1:])
pattern = re.compile(r'/?_next/static/[\w./%-]+\.(?:js|css)')
route = candidate/'quran'
document = (route/'index.html').read_text()
rsc = (route/'index.txt').read_text()
old = (live/'quran/index.html').read_text()
new_refs = {match.lstrip('/') for match in pattern.findall(document + rsc)}
old_refs = {match.lstrip('/') for match in pattern.findall(old)}
assert new_refs, 'No immutable assets linked from expected Quran route'
assert any(x.endswith('.js') for x in new_refs-old_refs), 'No new Quran route JS asset'
assert all((candidate/x).is_file() or (live/x).is_file() for x in new_refs), 'Broken asset reference'
print('QURAN_ASSET_REFERENCE_CHECK_OK', len(new_refs), len(new_refs-old_refs))
PY
  route_hashes "$CAND/out" > "$CAND/candidate-quran.sha256"
  echo QURAN_INDEX_BUILD_VERIFIED
}
case "${1:-stage}" in
 stage)
  [[ ! -e "$CAND" && -s "$BASE/app/quran/page.tsx" && -d "$P/src/pwa/node_modules" ]]
  mkdir "$CAND"
  route_hashes "$LIVE" > "$CAND/prestage-quran.sha256"
  [[ -s "$CAND/prestage-quran.sha256" ]]
  rsync -a --exclude=out --exclude=.next --exclude=rollback --exclude='*.sha256' "$BASE/" "$CAND/"
  curl -fSL --retry 2 --max-time 40 "$R" -o "$CAND/app/quran/page.tsx"
  verify_patch
  sudo docker run -d --name "$RUN" -u 1000:1000 -e WOPT_STATIC_EXPORT=1 -v "$CAND:/work" -v "$P/src/pwa/node_modules:/work/node_modules:ro" -w /work node:22-bookworm-slim node node_modules/next/dist/bin/next build
 ;;
 check) verify_candidate; cmp -s "$CAND/prestage-quran.sha256" <(route_hashes "$LIVE");;
 publish)
  verify_candidate
  cmp -s "$CAND/prestage-quran.sha256" <(route_hashes "$LIVE") || { echo "Live Quran route changed since stage; rebuild on latest release." >&2; exit 1; }
  B="$CAND/rollback"
  [[ ! -e "$B" ]]
  mkdir -p "$B/quran"
  rsync -rp "$LIVE/quran/" "$B/quran/"
  cmp -s "$CAND/prestage-quran.sha256" <(route_hashes "$B")
  rsync -rp --chmod=D755,F644 --ignore-existing "$CAND/out/_next/static/" "$LIVE/_next/static/"
  rsync -rp --delay-updates --chmod=D755,F644 --include='index.html' --include='index.txt' --include='__next*.txt' --exclude='*' "$CAND/out/quran/" "$LIVE/quran/"
  (cd "$LIVE" && sha256sum -c "$CAND/candidate-quran.sha256")
  route_hashes "$LIVE" > "$CAND/published-quran.sha256"
  echo QURAN_INDEX_ROUTE_PUBLISHED
 ;;
 rollback)
  B="$CAND/rollback"
  [[ -s "$CAND/published-quran.sha256" && -s "$B/quran/index.html" ]]
  cmp -s "$CAND/published-quran.sha256" <(route_hashes "$LIVE") || { echo "Live Quran route changed since publish; do not overwrite." >&2; exit 1; }
  cmp -s "$CAND/prestage-quran.sha256" <(route_hashes "$B")
  # Restore only these exact Quran route payloads; keep additive immutable assets.
  rsync -rp --delay-updates --delete --chmod=D755,F644 --include='index.html' --include='index.txt' --include='__next*.txt' --exclude='*' "$B/quran/" "$LIVE/quran/"
  cmp -s "$CAND/prestage-quran.sha256" <(route_hashes "$LIVE")
  echo QURAN_INDEX_ROUTE_ROLLED_BACK
 ;;
 *) exit 2;;
esac
