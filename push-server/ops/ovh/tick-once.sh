#!/bin/sh
set -eu
test "$#" = 2
state=$1
cfg=$2
test -f "$state/scheduler.enabled" || exit 0
dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
exec flock --nonblock --conflict-exit-code 0 "$state/scheduler.lock" node "$dir/server.mjs" tick "$state" "$cfg"
