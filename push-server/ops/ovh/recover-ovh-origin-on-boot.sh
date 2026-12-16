#!/usr/bin/env bash
# Recreate only Hassoun's volatile config after a host restart. Never restarts a healthy container.
set -Eeuo pipefail
umask 077
arg=${1:---recover}
case "$arg" in --check|--recover) ;; *) exit 2;; esac
name=hassoun-final-writable
base="$(realpath "$(dirname "$0")/..")"
inspect(){ sudo -n /usr/bin/docker inspect -f "$1" "$name"; }
state="$(inspect '{{range .Mounts}}{{if eq .Destination "/state"}}{{.Source}}{{end}}{{end}}')"
cfg="$(inspect '{{range .Mounts}}{{if eq .Destination "/config.json"}}{{.Source}}{{end}}{{end}}')"
case "$state" in "$base"/final/verified-restore/*) ;; *) exit 2;; esac
[[ "${state##*/}" =~ ^[a-f0-9]{64}$ ]]
[[ "$cfg" =~ ^/dev/shm/hassoun-live-config\.[A-Za-z0-9]{6}/config\.json$ ]]
test -f "$state/production-writes.enabled"
test -f "$state/watchdog-disarmed"
cmp -s "$state/production-writes.enabled" "$state/watchdog-disarmed"
test -s "$state/app.db" && test ! -L "$state/app.db"
test -x "$HOME/hassoun-web-rehearsal/api-guard-928a49b/hosted-d1/node"
test -f "$base/final/assemble-origin-config.mjs"
if [ "$arg" = --check ]; then
  test "$(inspect '{{.State.Running}}')" = true
  test -f "$cfg" && test ! -L "$cfg"
  test "$(stat -c '%u:%a' "$cfg")" = "$(id -u):600"
  printf '%s\n' 'PASS live-state and credential-mount checks; no restart performed'
  exit
fi
if [ "$(inspect '{{.State.Running}}')" = true ]; then exit; fi
dir="${cfg%/*}"
if [ ! -e "$dir" ]; then mkdir -m 700 -- "$dir"; fi
test ! -L "$dir"
test "$(stat -c '%u:%a' "$dir")" = "$(id -u):700"
if [ ! -e "$cfg" ]; then
  "$HOME/hassoun-web-rehearsal/api-guard-928a49b/hosted-d1/node" "$base/final/assemble-origin-config.mjs" "$cfg"
fi
test -f "$cfg" && test ! -L "$cfg"
test "$(stat -c '%u:%a' "$cfg")" = "$(id -u):600"
sudo -n /usr/bin/docker start "$name" >/dev/null
test "$(inspect '{{.State.Running}}')" = true
