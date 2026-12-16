#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
base="$(realpath "$(dirname "$0")")"
key="$HOME/hassoun-backup-keys/cutover-origin.key"
file="$base/first-party-api-with-cors.mjs"
route=/data/coolify/proxy/dynamic/hassoun-first-party-readiness.yml
name=hassoun-first-party-api-cors
tmp="$(mktemp -d)"
armed=0
success=0
cleanup() {
 if [ "$success" -eq 0 ]; then
   if [ "$armed" -eq 1 ]; then sudo -n install -m 600 "$tmp/old.yml" "$route"; fi
   sudo -n docker rm -f "$name" >/dev/null 2>&1 || true
 fi
 rm -rf "$tmp"
}
trap cleanup EXIT
printf '%s  %s\n' bf19683aa325aa5f17d3ab93b9aa8bf89722434fca6a2c1fb4efd2fc5b795cb9 "$file" | sha256sum -c --status
test "$(stat -c '%u:%a' "$key")" = "$(id -u):600"
sudo -n cat "$route" > "$tmp/old.yml"
grep -Fq 'http://hassoun-first-party-api:8080' "$tmp/old.yml"
sudo -n docker run -d --name "$name" --network coolify --label traefik.enable=false --restart unless-stopped \
 --publish 127.0.0.1:18882:8080 --read-only --cap-drop ALL --security-opt no-new-privileges \
 --user "$(id -u):$(id -g)" -v "$file:/app/gateway.mjs:ro" -v "$key:/origin.key:ro" \
 node:22-bookworm-slim node /app/gateway.mjs >/dev/null
probe() {
 local url="$1" h="$2" origin code
 for origin in https://hassoun.app https://admin.hassoun.app; do
   code="$(curl -sS --max-time 6 -D "$tmp/headers" -o /dev/null -w '%{http_code}' -H "$h" -X OPTIONS "$url/app/runtime" -H "Origin: $origin" -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: authorization,content-type')"
   [ "$code" = 204 ] || return 1
   tr -d '\r' < "$tmp/headers" | grep -Fxiq "access-control-allow-origin: $origin" || return 1
   code="$(curl -sS --max-time 6 -D "$tmp/headers" -o /dev/null -w '%{http_code}' -H "$h" "$url/app/runtime" -H "Origin: $origin")"
   [ "$code" = 200 ] || return 1
   tr -d '\r' < "$tmp/headers" | grep -Fxiq "access-control-allow-origin: $origin" || return 1
 done
 code="$(curl -sS --max-time 6 -D "$tmp/headers" -o /dev/null -w '%{http_code}' -H "$h" "$url/app/runtime" -H 'Origin: https://example.invalid')"
 [ "$code" = 403 ] || return 1
 ! grep -iq '^access-control-allow-origin:' "$tmp/headers"
}
ok=0
for i in 1 2 3 4 5; do
 if probe http://127.0.0.1:18882 'Host: api.hassoun.app'; then ok=1; break; fi
 sleep 1
done
test "$ok" -eq 1
sed 's|http://hassoun-first-party-api:8080|http://hassoun-first-party-api-cors:8080|' "$tmp/old.yml" >"$tmp/new.yml"
armed=1
sudo -n install -m 600 "$tmp/new.yml" "${route}.new"
sudo -n mv -T "${route}.new" "$route"
ok=0
for i in 1 2 3 4 5; do
 if probe https://api.hassoun.app 'Host: api.hassoun.app'; then ok=1; break; fi
 sleep 1
done
test "$ok" -eq 1
grep -Fq 'Method(`GET`) || Method(`OPTIONS`)' "$tmp/new.yml"
grep -Fq 'Path(`/health`) || Path(`/config`) || Path(`/app/runtime`)' "$tmp/new.yml"
# The unfitted host's default proxy returns 503 for routes it does not own.
negative() { case "$1" in 404|405|503) return 0;; *) return 1;; esac; }
negative "$(curl -sS --max-time 6 -X POST -o /dev/null -w '%{http_code}' https://api.hassoun.app/app/runtime)"
negative "$(curl -sS --max-time 6 -o /dev/null -w '%{http_code}' https://api.hassoun.app/admin/me)"
curl -fsS --max-time 6 https://api.hassoun.app/health | grep -Fq '"ok":true'
success=1
echo 'PASS preview CORS exact web and CRM; requests from other origins and all writes blocked'
