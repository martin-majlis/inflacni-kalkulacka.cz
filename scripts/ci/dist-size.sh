#!/usr/bin/env bash
# Prints raw and gzip sizes of the built assets in dist/ (informational; budgets come with IKA-23).
set -euo pipefail
cd "${1:-dist}"
du -sh .
find . -type f \( -name '*.js' -o -name '*.css' -o -name '*.html' \) | sort | while read -r f; do
  printf '%s raw=%s gzip=%s\n' "$f" "$(wc -c <"$f")" "$(gzip -9 -c "$f" | wc -c)"
done
