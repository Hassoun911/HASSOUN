#!/usr/bin/env bash
set -euo pipefail
umask 077
f="${RUNNER_TEMP:?}/hassoun-d1-fixture"
name="hassoun-rollback-fixture-${GITHUB_RUN_ID:?}-${GITHUB_RUN_ATTEMPT:?}"
[[ "$name" =~ ^hassoun-rollback-fixture-[0-9]+-[0-9]+$ ]]
[[ "${CLOUDFLARE_ACCOUNT_ID:?}" == f883431754898c8aaf1d551a33e7641d ]]
api="https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/d1/database"
# The bearer never appears in process arguments or step logs.
cf() { printf 'header = "Authorization: Bearer %s"\n' "${CLOUDFLARE_API_TOKEN:?}" | curl --config - --silent --show-error --max-time 25 "$@"; }
lookup() {
  cf -fG --data-urlencode "name=$name" --data-urlencode "per_page=25" "$api" | jq -er --arg n "$name" 'select(.success==true) | [.result[] | select(.name==$n) | .uuid] | if length==0 then "-" elif length==1 then .[0] else error("nonunique fixture name") end'
}
valid() { [[ "$1" =~ ^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$ ]] && [[ "$1" != 332361c8-4df0-4f65-8863-552ce8d50fab ]]; }
case "${1:-}" in
  roundtrip)
    test -s "$f/import.sql"; test -s "$f/before.db"
    test "$(wc -c < "$f/import.sql")" -lt 120000
    test "$(lookup)" = "-"
    touch "$f/create-attempted"
    jq -n --arg name "$name" '{name:$name}' > "$f/create.json"
    cf -f -H 'Content-Type: application/json' --data-binary "@$f/create.json" "$api" > "$f/db.json"
    id="$(jq -er --arg n "$name" 'select(.success==true and .result.name==$n) | .result.uuid' "$f/db.json")"
    valid "$id"; test "$(lookup)" = "$id"
    jq -n --arg n "$name" --arg id "$id" '{name:$n,compatibility_date:"2026-01-01",d1_databases:[{binding:"DB",database_name:$n,database_id:$id}]}' > "$f/d1.json"
    ./node_modules/.bin/wrangler d1 execute "$name" --remote --yes --config "$f/d1.json" --file "$f/import.sql"
    ./node_modules/.bin/wrangler d1 export "$name" --remote --skip-confirmation --config "$f/d1.json" --output "$f/returned.sql" > "$f/wrangler-export.log" 2>&1 || { echo "Hosted D1 export failed" >&2; exit 1; }
    chmod 600 "$f/returned.sql"
    test -s "$f/returned.sql"
    echo 'PASS imported and re-exported synthetic data on hosted D1'
    ;;
  cleanup)
    if [[ ! -f "$f/create-attempted" ]];then echo 'No hosted fixture was created';exit 0;fi
    id="$(lookup)"
    if [[ "$id" = "-" ]];then echo 'Disposable hosted fixture absent';exit 0;fi
    valid "$id"
    if [[ -s "$f/db.json" ]];then test "$(jq -er --arg n "$name" 'select(.success==true and .result.name==$n) | .result.uuid' "$f/db.json")" = "$id";fi
    cf -f -X DELETE "$api/$id" | jq -e '.success==true' >/dev/null
    for i in 1 2 3; do
      if [[ "$(lookup)" = "-" ]];then echo 'PASS disposable hosted fixture removed';exit 0;fi
      sleep 3
    done
    echo 'Disposable fixture removal not yet verified' >&2; exit 1
    ;;
  *) exit 2 ;;
esac
