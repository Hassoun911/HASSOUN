#!/usr/bin/env bash
# Allow only the authenticated OVH backend on its separate origin host. Does not change canonical traffic.
set -Eeuo pipefail
umask 077
name=hassoun-final-readonly
route=/data/coolify/proxy/dynamic/hassoun-api-origin-readonly.yml
closed=/data/coolify/proxy/dynamic/hassoun-api-origin-closed.yml
test "$#" -eq 1 && [[ "$1" =~ ^[a-f0-9]{64}$ ]]
base="$(realpath "$(dirname "$0")/..")"
state="$base/final/verified-restore/$1"
test "$(cat "$state/restore.verified")" = VERIFIED_ONLY
test ! -e "$state/scheduler.enabled"
test ! -e "$state/production-writes.enabled"
test "$(sudo -n docker inspect -f '{{range .Mounts}}{{if eq .Destination "/state"}}{{.Source}}{{end}}{{end}}' "$name")" = "$state"
sudo -n docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$name" | grep -Fxq HASSOUN_READ_ONLY=1
sudo -n test -f "$closed"
sudo -n test ! -e "$route"
tmp="$(mktemp)"
linked=0
created=0
verified=0
cleanup(){
  if [ "$verified" = 0 ]; then
    if [ "$created" = 1 ]; then sudo -n rm -f -- "$route"; fi
    if [ "$linked" = 1 ]; then sudo -n docker network disconnect coolify "$name" || true; fi
  fi
  rm -f -- "$tmp"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
sudo -n docker network connect coolify "$name"
linked=1
cat >"$tmp" <<'YML'
http:
  routers:
    hassoun-api-origin-readonly:
      rule: "Host(`api-origin.hassoun.app`) && !Path(`/_hassoun_d1_transfer_final`)"
      entryPoints: [https]
      priority: 900
      tls: {}
      service: hassoun-api-origin-readonly
  services:
    hassoun-api-origin-readonly:
      loadBalancer:
        servers:
          - url: "http://hassoun-final-readonly:8765"
YML
sudo -n install -m 600 -- "$tmp" "$route"
created=1
node --input-type=module <<'NODE'
import {readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {setTimeout as sleep} from 'node:timers/promises';
const key=readFileSync(homedir()+'/hassoun-backup-keys/cutover-origin.key','utf8').trim();
const base='https://api-origin.hassoun.app';
const headers={'x-hassoun-origin-auth':key};
const checks=[['/health',{}],['/health',{headers}],['/app/runtime',{headers}],['/admin/me',{headers}],['/app/runtime',{headers,method:'POST'}],['/_hassoun_d1_transfer_final',{method:'HEAD'}]];
for(let i=0;i<9;i++){
  const statuses=await Promise.all(checks.map(async([path,o])=>{
    try{const r=await fetch(base+path,{...o,redirect:'error',signal:AbortSignal.timeout(3000)});return r.status;}catch{return 0;}
  }));
  if(statuses.join()==='404,200,200,401,405,418'){console.log('PASS OVH HTTPS protected origin; receiver remains closed');process.exit(0);}
  if(i===8)throw Error('HTTPS readiness failed: '+statuses.join(' '));
  await sleep(500);
}
NODE
verified=1
