#!/usr/bin/env bash
# Start an already-verified database, with scheduling disabled. Private loopback only.
set -euo pipefail
umask 077
if [ "$#" -ne 1 ] || [[ ! "$1" =~ ^[a-f0-9]{64}$ ]]; then exit 2; fi
base="$(realpath "$(dirname "$0")/..")"
state="$base/final/verified-restore/$1"
keys="$HOME/hassoun-backup-keys"
container=hassoun-final-readonly
test -d "$state" && test ! -L "$state"
test "$(stat -c '%u:%a' "$state")" = "$(id -u):700"
test "$(cat "$state/restore.verified")" = VERIFIED_ONLY
test "$(cat "$state/receipt.sha256")" = "$1"
test -f "$state/app.db" && test ! -L "$state/app.db"
test "$(stat -c '%u:%a' "$state/app.db")" = "$(id -u):600"
test ! -e "$state/scheduler.enabled"
test ! -e "$state/production-writes.enabled"
dir="$(mktemp -d /dev/shm/hassoun-live-config.XXXXXX)"
started=0
healthy=0
cleanup(){
  if [ "$healthy" = 0 ]; then
    if [ "$started" = 1 ]; then sudo -n docker rm -f "$container" >/dev/null; fi
    rm -f -- "$dir/config.json"
    rmdir "$dir"
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
node "$base/final/assemble-origin-config.mjs" "$dir/config.json"
sudo -n docker run -d --name "$container" \
  --label traefik.enable=false --network bridge -p 127.0.0.1:18765:8765 \
  --cap-drop ALL --security-opt no-new-privileges --read-only \
  --user "$(id -u):$(id -g)" -e HASSOUN_LIVE=1 -e HASSOUN_READ_ONLY=1 \
  -e HASSOUN_BIND_HOST=0.0.0.0 -e HASSOUN_ORIGIN_KEY_FILE=/origin.key \
  -v "$base/app:/app:ro" -v "$state:/state" \
  -v "$dir/config.json:/config.json:ro" -v "$keys/cutover-origin.key:/origin.key:ro" \
  node:22-bookworm-slim node /app/server.mjs serve /state /config.json >/dev/null
started=1
sudo -n docker exec -i "$container" node --input-type=module <<'NODE'
import {readFileSync} from 'node:fs';
const headers={'x-hassoun-origin-auth':readFileSync('/origin.key','utf8').trim()};
const base='http://127.0.0.1:8765';
for(let i=0;i<20;i++){
  try{
    const statuses=await Promise.all(['/health','/app/runtime','/admin/me'].map(p=>fetch(base+p,{headers,signal:AbortSignal.timeout(1500)}).then(r=>r.status)));
    const noKey=await fetch(base+'/health',{signal:AbortSignal.timeout(1500)});
    const noWrite=await fetch(base+'/app/runtime',{method:'POST',headers,signal:AbortSignal.timeout(1500)});
    if(statuses.join()==='200,200,401'&&noKey.status===404&&noWrite.status===405){
       console.log('PASS private OVH startup, protected reads and rejected writes');
       process.exit(0);
    }
    throw Error('Unexpected protected route result');
  }catch(e){if(i===19)throw e; await new Promise(r=>setTimeout(r,250));}
}
NODE
test "$(curl -sS -o /dev/null -w '%{http_code}' 'http://127.0.0.1:18765/health')" = 404
healthy=1
printf '%s\n' 'PASS read-only origin listening on loopback; public routing and scheduler unchanged'
