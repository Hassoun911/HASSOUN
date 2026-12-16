#!/usr/bin/env bash
# Short-lived, one-use TLS download of an exact already-encrypted snapshot.
set -Eeuo pipefail
umask 077
base="$(realpath "$(dirname "$0")")"
f="$base/production-backups/hassoun-live-2026-12-16T20-33-13.743Z.sqlite3.aes256gcm"
expected=9328be46af741f929be3397843b36e51e42cc00c64b5ae2937e655608d4ed9dd
id="${1:?missing transfer scope}"
digest="${2:?missing bearer digest}"
[[ "$id" =~ ^[a-f0-9]{16}$ && "$digest" =~ ^[a-f0-9]{64}$ ]]
[[ -f "$f" && ! -L "$f" && "$(stat -c '%u:%a' "$f")" == "$(id -u):600" ]]
printf '%s  %s\n' "$expected" "$f" | sha256sum -c --status
name="hassoun-sealed-${id}"
scope="/_hassoun_backup_${id}"
route="/data/coolify/proxy/dynamic/${name}.yml"
work="$(mktemp -d /dev/shm/hassoun-transfer.XXXXXX)"
cleanup(){ sudo -n rm -f -- "$route"; sudo -n docker rm -f "$name" >/dev/null 2>&1 || true; rm -rf -- "$work"; }
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
sudo -n test ! -e "$route"
cat >"$work/server.mjs" <<'NODE'
import http from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
import {createReadStream,statSync} from 'node:fs';
import {pipeline} from 'node:stream';
const {EXPECTED_BEARER_DIGEST,SCOPE}=process.env;
const target=Buffer.from(EXPECTED_BEARER_DIGEST,'hex');
let used=false;
const server=http.createServer({requestTimeout:10000,headersTimeout:5000,maxHeaderSize:4096},(req,res)=>{
 const value=req.headers.authorization??'';
 if(used||req.method!=='GET'||req.url!==SCOPE||!/^Bearer [a-f0-9]{64}$/.test(value)||
    !timingSafeEqual(createHash('sha256').update(value.slice(7)).digest(),target)){
   res.writeHead(404,{'cache-control':'no-store'}).end();return;
 }
 used=true;
 res.writeHead(200,{'content-type':'application/octet-stream','content-length':statSync('/sealed').size,'cache-control':'private, no-store','x-content-type-options':'nosniff'});
 pipeline(createReadStream('/sealed'),res,(error)=>process.exitCode=error?1:0);
 res.on('close',()=>server.close());
});
server.listen(8080,'0.0.0.0');
setTimeout(()=>{server.closeAllConnections();server.close();},90000).unref();
NODE
cat >"$work/route.yml" <<YAML
http:
  routers:
    ${name}:
      rule: "Host(\`api.hassoun.app\`) && Path(\`${scope}\`) && Method(\`GET\`)"
      entryPoints: [https]
      priority: 999
      tls:
        certResolver: letsencrypt
      service: ${name}
  services:
    ${name}:
      loadBalancer:
        servers:
          - url: "http://${name}:8080"
YAML
sudo -n docker run -d --name "$name" --network coolify --label traefik.enable=false --read-only \
  --cap-drop ALL --security-opt no-new-privileges --memory 96m --pids-limit 64 --user "$(id -u):$(id -g)" \
  -e EXPECTED_BEARER_DIGEST="$digest" -e SCOPE="$scope" \
  -v "$f:/sealed:ro" -v "$work/server.mjs:/server.mjs:ro" node:22-bookworm-slim node /server.mjs >/dev/null
sudo -n install -m 600 "$work/route.yml" "$route"
echo 'Sealed transfer ready for one download'
sudo -n timeout 100 docker wait "$name" | grep -Fx 0 >/dev/null
