#!/usr/bin/env bash
# Only open the one-time GitHub OIDC receiver. Does not serve app routes or change public DNS.
set -Eeuo pipefail
umask 077
[ "$#" -eq 1 ] || exit 2
smoke=0
if [ "$1" = --smoke ]; then
  smoke=1
  sha=0000000000000000000000000000000000000000
else
  [[ "$1" =~ ^[a-f0-9]{40}$ ]] || exit 2
  test "$1" != 0000000000000000000000000000000000000000 || exit 2
  sha="$1"
fi
base="$(realpath "$(dirname "$0")/..")"
outbase="$base/final/encrypted-receipts"
mkdir -p -m 700 -- "$outbase"
test "$(stat -c '%u:%a' "$outbase")" = "$(id -u):700"
if [ "$smoke" = 1 ]; then out="$(mktemp -d "$outbase/.smoke.XXXXXX")"; else out="$outbase/$sha"; mkdir -m 700 -- "$out"; fi
secret="$HOME/hassoun-backup-keys/cutover-transfer-x25519.pem"
test -f "$secret" && test ! -L "$secret"
test "$(stat -c '%u:%a' "$secret")" = "$(id -u):600"
cfg=/data/coolify/proxy/dynamic/hassoun-d1-final-transfer-once.yml
name=hassoun-d1-final-transfer-once
route_set=0
started=0
tmp="$(mktemp)"
cleanup(){
  if [ "$route_set" = 1 ]; then sudo -n rm -f -- "$cfg"; fi
  if [ "$started" = 1 ]; then sudo -n docker rm -f "$name" >/dev/null 2>&1 || true; fi
  rm -f -- "$tmp"
  if [ "$smoke" = 1 ]; then rmdir "$out"; fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
sudo -n test -f /data/coolify/proxy/dynamic/hassoun-api-origin-closed.yml
sudo -n test ! -e "$cfg"
test "$(curl -sS --max-time 7 -o /dev/null -w '%{http_code}' -I https://api-origin.hassoun.app/_hassoun_d1_transfer_final)" = 418
sudo -n docker run -d --name "$name" --network coolify --label traefik.enable=false \
  --read-only --cap-drop ALL --security-opt no-new-privileges --user "$(id -u):$(id -g)" \
  -v "$base/final/d1-final-receiver.mjs:/srv/receiver.mjs:ro" \
  -v "$secret:/key/exchange.pem:ro" -v "$out:/vault" \
  -e EXPECTED_SHA="$sha" node:22-bookworm-slim node /srv/receiver.mjs serve >/dev/null
started=1
cat >"$tmp" <<'YML'
http:
  routers:
    hassoun-d1-final-transfer-once:
      rule: "Host(`api-origin.hassoun.app`) && Path(`/_hassoun_d1_transfer_final`)"
      entryPoints: [https]
      priority: 1000
      tls: {}
      service: hassoun-d1-final-transfer-once
  services:
    hassoun-d1-final-transfer-once:
      loadBalancer:
        servers:
          - url: "http://hassoun-d1-final-transfer-once:3320"
YML
sudo -n install -m 600 -- "$tmp" "$cfg"
route_set=1
ready=0
for i in 1 2 3 4 5 6; do
  if [ "$(curl -sS --max-time 7 -o /dev/null -w '%{http_code}' -I https://api-origin.hassoun.app/_hassoun_d1_transfer_final)" = 204 ]; then ready=1; break; fi
  sleep 1
done
test "$ready" = 1
test "$(curl -sS --max-time 7 -o /dev/null -w '%{http_code}' -X POST https://api-origin.hassoun.app/_hassoun_d1_transfer_final)" = 403
printf '%s\n' RECEIVER_READY
if [ "$smoke" = 0 ]; then
  timeout 310 sudo -n docker wait "$name" >/dev/null
  test -f "$out/transfer.sealed"
else
  test ! -e "$out/transfer.sealed"
fi
cleanup
trap - EXIT INT TERM
closed=0
for i in 1 2 3 4 5 6; do
  if [ "$(curl -sS --max-time 7 -o /dev/null -w '%{http_code}' -I https://api-origin.hassoun.app/_hassoun_d1_transfer_final)" = 418 ]; then closed=1; break; fi
  sleep 1
done
test "$closed" = 1
if [ "$smoke" = 0 ]; then sha256sum "$out/transfer.sealed"; fi
printf '%s\n' RECEIVER_CLOSED
