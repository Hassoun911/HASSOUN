#!/usr/bin/env bash
# Runs only against the encrypted pre-migration backup, always in a networkless rehearsal.
set -euo pipefail
umask 077
base="$(realpath "$(dirname "$0")/..")"
keys="$HOME/hassoun-backup-keys"
rest="$(mktemp -d /dev/shm/hassoun-precutover.XXXXXX)"
name="hassoun-origin-precutover-$$"
cleanup(){
  if sudo -n docker container inspect "$name" >/dev/null 2>&1; then sudo -n docker rm -f "$name" >/dev/null; fi
  rm -f -- "$rest/config.json" "$rest/source.sql" "$rest/app.db" "$rest/app.db-wal" "$rest/app.db-shm" "$rest/app.db-journal"
  rmdir "$rest"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
export HASSOUN_REHEARSE_BACKUP="$base/../d1-private/hassoun-d1.sql.aes256gcm"
export HASSOUN_REHEARSE_KEY="$keys/d1-snapshot.key"
export HASSOUN_REHEARSE_DIR="$rest"
node --input-type=module <<'NODE'
import { createHash,createDecipheriv } from 'node:crypto';
import { closeSync,constants,fstatSync,openSync,readFileSync,writeFileSync } from 'node:fs';
const mode=(p,bytes)=>{
 const fd=openSync(p,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{const s=fstatSync(fd); if(!s.isFile()||(s.mode&0o077)||s.size!==bytes)throw Error('Bad private input');return readFileSync(fd);}
 finally{closeSync(fd);}
};
let key,partial,last,plain;
try{
  const sealed=mode(process.env.HASSOUN_REHEARSE_BACKUP,6237423);
  if(createHash('sha256').update(sealed).digest('hex')!=='24f29b75998e42878bd5c69f6eb6d0433132afa07f7b864a564bd2f01eb15686')throw Error('Bad backup identity');
  key=mode(process.env.HASSOUN_REHEARSE_KEY,32);
  const d=createDecipheriv('aes-256-gcm',key,sealed.subarray(0,12));
  d.setAuthTag(sealed.subarray(12,28));
  partial=d.update(sealed.subarray(28));last=d.final();
  plain=Buffer.concat([partial,last]);
  writeFileSync(process.env.HASSOUN_REHEARSE_DIR+'/source.sql',plain,{flag:'wx',mode:0o600});
  console.log('PASS original backup authenticated');
}catch{console.error('Blocked: could not authenticate the exact encrypted backup');process.exitCode=1;}
finally{key?.fill(0);partial?.fill(0);last?.fill(0);plain?.fill(0);}
NODE
python3 "$base/final/restore-verify-preserve.py" restore "$rest/source.sql" "$rest/app.db"
rm -- "$rest/source.sql"
node "$base/final/assemble-origin-config.mjs" "$rest/config.json"
test ! -e "$rest/scheduler.enabled"
sudo -n docker run -d --name "$name" --network none --cap-drop ALL --security-opt no-new-privileges \
  --user "$(id -u):$(id -g)" -e HASSOUN_LIVE=1 -e HASSOUN_READ_ONLY=1 \
  -e HASSOUN_BIND_HOST=127.0.0.1 -e HASSOUN_ORIGIN_KEY_FILE=/origin.key \
  -v "$base/app:/app:ro" -v "$rest:/state" -v "$keys/cutover-origin.key:/origin.key:ro" \
  node:22-bookworm-slim node /app/server.mjs serve /state /state/config.json >/dev/null
test "$(sudo -n docker inspect -f '{{.HostConfig.NetworkMode}}' "$name")" = none
sudo -n docker exec -i "$name" node --input-type=module <<'NODE'
import {readFileSync} from 'node:fs';
const base='http://127.0.0.1:8765';
const key=readFileSync('/origin.key','utf8').trim(), headers={'x-hassoun-origin-auth':key};
let ready=false;
for(let i=0;i<20;i++){
 try{if((await fetch(base+'/health',{headers})).status===200){ready=true;break;}}catch{}
 await new Promise(resolve=>setTimeout(resolve,250));
}
if(!ready)throw Error('Protected OVH backend did not start');
const expected=[404,200,200,401,405];
const checks=[
 ['/health',{}],['/health',{headers}],['/app/runtime',{headers}],['/admin/me',{headers}],
 ['/app/runtime',{method:'POST',headers}]
];
const got=[];
for(const [path,options] of checks){
 const r=await fetch(base+path,{...options,redirect:'error',signal:AbortSignal.timeout(3500)});
 got.push(r.status);
 if(path==='/health'&&options.headers&&!(await r.json()).ok)throw Error('Health response not healthy');
}
if(got.join()!==expected.join())throw Error('Protected checks failed: '+got.join());
console.log('PASS authentic backup and production bindings, networkless: '+got.join(' '));
NODE
cleanup
trap - EXIT INT TERM
printf '%s\n' PASS_REHEARSAL_CLEAN
