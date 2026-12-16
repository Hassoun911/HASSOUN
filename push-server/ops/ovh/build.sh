#!/bin/sh
# Build the verified, checked-in source. Do not run the legacy mutation scripts.
set -eu
test "$#" = 1
src="$PWD/ops/ovh"
out="$1"
mkdir -p "$out"
grep -q '^export async function previewEmail' src/emailDelivery.ts
if [ -x node_modules/.bin/esbuild ]; then esbuild=node_modules/.bin/esbuild; else esbuild=/node-deps/.bin/esbuild; fi
"$esbuild" src/entry.ts --bundle --platform=node --format=esm --banner:js='import {createRequire} from "node:module";const require=createRequire(import.meta.url);' --outfile="$out/worker.compiled.mjs"
cp "$src/ai.mjs" "$src/runtime.mjs" "$src/server.mjs" "$src/sqlite-d1.mjs" "$src/runtime.test.mjs" "$out/"
cp "$src/tick-once.sh" "$out/"
env -u HASSOUN_LIVE node --test "$out/runtime.test.mjs"
