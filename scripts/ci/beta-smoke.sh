#!/usr/bin/env bash
# Read-only smoke test of the deployed beta (one pass, about 15 requests; no load).
# Usage: scripts/ci/beta-smoke.sh [base-url]   (default https://beta.inflacni-kalkulacka.cz/)
# The alias https://inflacni-kalkulacka.cz/beta/ also works but is rate limited (HTTP 503 on bursts).
set -euo pipefail
base="${1:-https://beta.inflacni-kalkulacka.cz/}"
base="${base%/}/"
fail=0
ok() { printf 'ok    %s\n' "$1"; }
bad() { printf 'FAIL  %s\n' "$1"; fail=1; }

status() { curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$1"; }
check_url() {
  local code
  code="$(status "$base$1")"
  if [ "$code" = 200 ]; then ok "$1"; else bad "$1 -> HTTP $code"; fi
}

html="$(curl -sf --max-time 20 "$base")" || { bad "GET $base"; exit 1; }
ok "GET $base"
if grep -q 'name="robots" content="noindex"' <<<"$html"; then ok 'noindex'; else bad 'noindex missing'; fi
if grep -q 'rel="canonical"' <<<"$html"; then bad 'static canonical in beta HTML'; else ok 'no static canonical'; fi

# Every relative asset the page references (./assets/..., ./favicon.svg).
while read -r path; do
  check_url "${path#./}"
done < <(grep -oE '(src|href)="\./[^"]+"' <<<"$html" | sed -E 's/^(src|href)="//; s/"$//' | sort -u)

manifest="$(curl -sf --max-time 20 "${base}data/manifest.json")" || { bad 'data/manifest.json'; exit 1; }
ok 'data/manifest.json'
while read -r id; do
  check_url "data/$id/version.json"
done < <(grep -oE '"id": *"[^"]+"' <<<"$manifest" | sed -E 's/.*: *"//; s/"$//')
# Series files: the latest version lists them in the manifest.
latest="$(grep -oE '"id": *"[^"]+"' <<<"$manifest" | tail -1 | sed -E 's/.*: *"//; s/"$//')"
for series in $(tr -d '\n' <<<"$manifest" | grep -oE '"series": *\[[^]]*\]' | tail -1 | grep -oE '"[a-z]+"' | grep -v series | tr -d '"'); do
  check_url "data/$latest/$series.json"
done
exit "$fail"
