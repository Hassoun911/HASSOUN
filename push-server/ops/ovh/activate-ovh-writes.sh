#!/usr/bin/env bash
# Enable origin writes only after the human-authorized final read-only handoff and explicit watchdog disarm.
# Does NOT switch canonical Cloudflare traffic or start the reminder scheduler.
set -Eeuo pipefail
umask 077
[[ "$#" -eq 2 && "$1" =~ ^[a-f0-9]{64}$ && "$2" =~ ^[a-f0-9]{32}$ ]]
base="$(realpath "$(dirname "$0")/..")"
state="$base/final/verified-restore/$1"
ro=hassoun-final-readonly
rw=hassoun-final-writable
ro_route=/data/coolify/proxy/dynamic/hassoun-api-origin-readonly.yml
rw_route=/data/coolify/proxy/dynamic/hassoun-api-origin-writable.yml
test "$(cat "$state/restore.verified")" = VERIFIED_ONLY
test "$(cat "$state/watchdog-disarmed")" = "$2"
test ! -e "$state/scheduler.enabled"
test "$(sudo -n docker inspect -f '{{range .Mounts}}{{if eq .Destination "/state"}}{{.Source}}{{end}}{{end}}' "$ro")" = "$state"
cfg="$(sudo -n docker inspect -f '{{range .Mounts}}{{if eq .Destination "/config.json"}}{{.Source}}{{end}}{{end}}' "$ro")"
case "$cfg" in /dev/shm/hassoun-live-config.*/config.json) ;; *) exit 2;; esac
test "$(stat -c '%a' "$cfg")" = 600
sudo -n test -f "$ro_route"
sudo -n test ! -e "$rw_route"
tmp="$(mktemp)"
started=0
published=0
cleanup(){
  rm -f -- "$tmp"
  if [ "$published" = 0 ] && [ "$started" = 1 ]; then sudo -n docker rm -f "$rw" >/dev/null; fi
}
trap cleanup EXIT
sudo -n docker run -d --name "$rw" --label traefik.enable=false --network coolify \
  --cap-drop ALL --security-opt no-new-privileges --read-only --restart unless-stopped \
  --user "$(id -u):$(id -g)" -e HASSOUN_LIVE=1 -e HASSOUN_READ_ONLY=0 \
  -e HASSOUN_BIND_HOST=0.0.0.0 -e HASSOUN_ORIGIN_KEY_FILE=/origin.key \
  -v "$base/app:/app:ro" -v "$state:/state" -v "$cfg:/config.json:ro" \
  -v "$HOME/hassoun-backup-keys/cutover-origin.key:/origin.key:ro" \
  node:22-bookworm-slim node /app/server.mjs serve /state /config.json >/dev/null
started=1
sudo -n docker exec -i "$rw" node --input-type=module <<'NODE'
import {readFileSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
const base='http://127.0.0.1:8765';
const headers={'x-hassoun-origin-auth':readFileSync('/origin.key','utf8').trim()};
for(let i=0;i<12;i++){
 try{
  const got=await Promise.all([fetch(base+'/health'),fetch(base+'/health',{headers}),fetch(base+'/admin/me',{headers})]);
  if(got.map(r=>r.status).join()==='404,200,401')process.exit(0);
 }catch{}
 await sleep(300);
}
throw Error('Writable container failed protected local smoke checks');
NODE
cat >"$tmp" <<'YML'
http:
  routers:
    hassoun-api-origin-writable:
      rule: "Host(`api-origin.hassoun.app`) && !Path(`/_hassoun_d1_transfer_final`)"
      entryPoints: [https]
      priority: 950
      tls: {}
      middlewares: [hassoun-write-origin-proof]
      service: hassoun-api-origin-writable
  middlewares:
    hassoun-write-origin-proof:
      headers:
        customResponseHeaders:
          X-Hassoun-OVH-Mode: writable
  services:
    hassoun-api-origin-writable:
      loadBalancer:
        servers:
          - url: "http://hassoun-final-writable:8765"
YML
# From publication no automatic return to the source is allowed unless absence of all writes is proved.
(set -o noclobber; printf '%s\n' "$2" > "$state/production-writes.enabled")
sudo -n install -m 600 -- "$tmp" "$rw_route"
published=1
node --input-type=module <<'NODE'
import {readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {setTimeout as sleep} from 'node:timers/promises';
const headers={'x-hassoun-origin-auth':readFileSync(homedir()+'/hassoun-backup-keys/cutover-origin.key','utf8').trim()};
const base='https://api-origin.hassoun.app';
for(let i=0;i<10;i++){
 const [a,b]=await Promise.all([fetch(base+'/health',{headers,signal:AbortSignal.timeout(4000)}),fetch(base+'/health',{signal:AbortSignal.timeout(4000)})]);
 if(a.status===200&&a.headers.get('x-hassoun-ovh-mode')==='writable'&&b.status===404){
  console.log('PASS protected writable origin is ready; scheduler is still off');process.exit(0);
 }
 await sleep(500);
}
throw Error('Origin activation requires investigation; do not auto-revert to stale source');
NODE
