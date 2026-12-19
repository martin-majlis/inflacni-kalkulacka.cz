#!/usr/bin/env bash
# Read-only smoke test of the deployed beta (one pass, about a dozen requests; no load).
# Usage: scripts/ci/beta-smoke.sh [base-url]   (default https://beta.inflacni-kalkulacka.cz/)
# The alias https://inflacni-kalkulacka.cz/beta/ also works but is rate limited (HTTP 503 on bursts).
set -euo pipefail
base="${1:-https://beta.inflacni-kalkulacka.cz/}"
base="${base%/}/"
fail=0
ok() { printf 'ok    %s\n' "$1"; }
bad() { printf 'FAIL  %s\n' "$1"; fail=1; }
finish() {
  if [ "$fail" = 0 ]; then echo 'beta smoke: OK'; else echo 'beta smoke: FAILED'; fi
  exit "$fail"
}
curl_opts=(--max-time 20 --retry 2 --retry-delay 2)

status() { curl -s -o /dev/null -w '%{http_code}' "${curl_opts[@]}" "$1" || echo 000; }
check_url() {
  local code
  code="$(status "$base$1")"
  if [ "$code" = 200 ]; then ok "$1"; else bad "$1 -> HTTP $code"; fi
}

html="$(curl -sf "${curl_opts[@]}" "$base")" || { bad "GET $base"; finish; }
ok "GET $base"
if grep -q 'name="robots" content="noindex"' <<<"$html"; then ok 'noindex'; else bad 'noindex missing'; fi
if grep -q 'rel="canonical"' <<<"$html"; then bad 'static canonical in beta HTML'; else ok 'no static canonical'; fi

# Every relative asset the page references (./assets/..., ./favicon.svg).
assets="$(grep -oE '(src|href)="\./[^"]+"' <<<"$html" | sed -E 's/^(src|href)="\.\///; s/"$//' | sort -u || true)"
if [ -z "$assets" ]; then bad 'no assets found in the HTML'; fi
for path in $assets; do check_url "$path"; done

manifest="$(curl -sf "${curl_opts[@]}" "${base}data/manifest.json")" || { bad 'data/manifest.json'; finish; }
ok 'data/manifest.json'
ids="$(grep -oE '"id": *"[^"]+"' <<<"$manifest" | sed -E 's/.*: *"//; s/"$//' | sort || true)"
if [ -z "$ids" ]; then bad 'no data versions in the manifest'; fi
for id in $ids; do check_url "data/$id/version.json"; done
# Series files of the newest version (ids are dates, so the last in sort order). Series are
# read from that version's own entry in the manifest.
latest="$(tail -1 <<<"$ids")"
series="$(tr -d '\n' <<<"$manifest" | grep -oE "\"id\": *\"$latest\"[^}]*" | grep -oE '"series": *\[[^]]*\]' | grep -oE '"[a-z]+"' | grep -v '"series"' | tr -d '"' || true)"
if [ -z "$series" ]; then bad "no series for $latest in the manifest"; fi
for name in $series; do check_url "data/$latest/$name.json"; done
finish
