#!/usr/bin/env bash
# Authenticate and prepare a fresh local database. Never changes public routing or starts delivery.
set -euo pipefail
umask 077
if [ "$#" -ne 2 ]; then echo 'Usage: restore-final-verified.sh sealed-receipt-file receipt-sha256' >&2; exit 2; fi
base="$(realpath "$(dirname "$0")/..")"
transfer="$1"
receipt="$2"
[[ "$receipt" =~ ^[a-f0-9]{64}$ ]]
mem="$(mktemp -d /dev/shm/hassoun-final-verify.XXXXXX)"
outbase="$base/final/verified-restore"
mkdir -m 700 -p "$outbase"
test -d "$outbase"
test ! -L "$outbase"
test "$(stat -c '%u:%a' "$outbase")" = "$(id -u):700"
ready="$outbase/$receipt"
out=''

cleanup() {
  rm -f -- "$mem/final.sql" "$mem/secondary.db"
  rmdir "$mem"
  if [ -n "$out" ]; then
    rm -f -- "$out/app.db" "$out/receipt.sha256"
    rmdir "$out"
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
test ! -e "$ready"
test ! -L "$ready"
node "$base/final/open-final-envelope.mjs" "$transfer" "$HOME/hassoun-backup-keys/cutover-transfer-x25519.pem" "$receipt" "$mem/final.sql"
python3 "$base/final/restore-verify-preserve.py" restore "$mem/final.sql" "$mem/secondary.db"
out="$(mktemp -d "$outbase/.verify.XXXXXX")"
python3 "$base/final/restore-verify-preserve.py" restore "$mem/final.sql" "$out/app.db"
python3 "$base/final/restore-verify-preserve.py" compare-preserve-stale "$mem/secondary.db" "$out/app.db"
printf '%s\n' "$receipt" > "$out/receipt.sha256"
test ! -e "$out/scheduler.enabled"
# Atomically claim the receipt name. Never replace an existing database or a symlink.
# Publish via a hard link for no-clobber, after the candidate file has been fully written.
if ! mkdir -m 700 -- "$ready"; then echo 'Receipt already registered' >&2; exit 2; fi
if ! ln -T -- "$out/app.db" "$ready/app.db" || ! ln -T -- "$out/receipt.sha256" "$ready/receipt.sha256"; then
  rm -f -- "$ready/app.db" "$ready/receipt.sha256"
  rmdir "$ready"
  exit 2
fi
# Commit only after the database and receipt are in place, and expose no unverified state.
test "$(stat -c %a "$ready/app.db")" = 600
printf '%s\n' VERIFIED_ONLY > "$ready/restore.verified"
sync -f "$ready"
printf '%s\n' 'PASS final receipt restored and compared; routing and scheduler untouched'
