#!/usr/bin/env bash
# Makes the direct facade reachable on the server loopback only. No DNS, proxy or production changes.
set -Eeuo pipefail
umask 077
base="$(realpath "$(dirname "$0")")"
name=hassoun-first-party-api
key="$HOME/hassoun-backup-keys/cutover-origin.key"
test -f "$key" && test ! -L "$key"
test "$(stat -c '%u:%a' "$key")" = "$(id -u):600"
test "$(sudo -n docker inspect -f '{{.State.Running}}' hassoun-final-writable)" = true
sudo -n docker run -d --name "$name" --network coolify --label traefik.enable=false \
  --publish 127.0.0.1:18881:8080 --read-only --cap-drop ALL --security-opt no-new-privileges \
  --user "$(id -u):$(id -g)" -v "$base/first-party-api-gateway.mjs:/app/gateway.mjs:ro" \
  -v "$key:/origin.key:ro" node:22-bookworm-slim node /app/gateway.mjs >/dev/null
ok=0
trap 'if [ "$ok" = 0 ]; then sudo -n docker rm -f hassoun-first-party-api >/dev/null; fi' EXIT
for i in 1 2 3 4 5; do
 if curl -fsS --max-time 3 -H 'Host: api.hassoun.app' http://127.0.0.1:18881/health | grep -Fq '"ok":true'; then break; fi
 sleep 1
done
test "$(curl -sS --max-time 3 -o /dev/null -w '%{http_code}' -H 'Host: api.hassoun.app' http://127.0.0.1:18881/app/runtime)" = 200
test "$(curl -sS --max-time 3 -o /dev/null -w '%{http_code}' -H 'Host: api.hassoun.app' http://127.0.0.1:18881/admin/me)" = 401
test "$(curl -sS --max-time 3 -o /dev/null -w '%{http_code}' -H 'Host: api.hassoun.app' http://127.0.0.1:18881/_hassoun_d1_transfer_final)" = 404
ok=1
printf '%s\n' 'PASS locally verified first-party API health, runtime, and protection; public traffic unchanged'
