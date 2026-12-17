#!/usr/bin/env bash
# Stage a static web build; deliberately does not write to production.
set -euo pipefail
P="$HOME/hassoun-web-rehearsal"
SRC="$P/mobile-home-4daf71a"
D="$P/web-mirror-1"
[[ ! -e "$D" && -f "$SRC/app/page.tsx" && -d "$P/src/pwa/node_modules" ]]
mkdir -m 755 "$D"
rsync -a --exclude=out --exclude=.next --exclude=rollback "$SRC/" "$D/"
fetch(){
  local ref="$1"; shift
  local f
  for f in "$@"; do
    mkdir -p "$D/$(dirname "$f")"
    curl -fsSL --retry 2 --max-time 45 "https://raw.githubusercontent.com/Hassoun911/HASSOUN/$ref/pwa/$f" -o "$D/$f"
    git hash-object "$D/$f"
  done
}
fetch bebdafe9feee4edba6913bd54ddc7f8b5af97b64 app/page.tsx app/dailyIslamicContent.ts app/masjid-tv/TabletWallDisplayMode.tsx app/masjid-tv/verified-wall-countdown.ts
fetch 1d0a6df27ddd72bb8bf70145c151cd0c4d2baf77 app/quran/page.tsx app/quran/quranWebSearch.ts public/quran-assets/pickthall-en.json public/quran-assets/shared-index.json public/quran-assets/tanzil-uthmani.json
# Keep statically exported fonts from the established build setup.
sudo docker run -d --name hassoun-web-mirror-one -u 1000:1000 -e WOPT_STATIC_EXPORT=1 -v "$D:/work" -v "$P/src/pwa/node_modules:/work/node_modules:ro" -w /work node:22-bookworm-slim node node_modules/next/dist/bin/next build
echo MIRROR_STAGE_STARTED
