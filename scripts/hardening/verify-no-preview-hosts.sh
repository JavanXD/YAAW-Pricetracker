#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
fail() { echo "FAIL preview-hosts: $*" >&2; exit 1; }

# Application/runtime sources only (exclude docs and this checker).
SEARCH_PATHS=( "$ROOT/core" "$ROOT/assets/js" "$ROOT/hardening/cron" "$ROOT/hardening/systemd" )
for html in "$ROOT"/*.html; do
  [[ -f "$html" ]] && SEARCH_PATHS+=( "$html" )
done

if grep -HnIn -E 'workers\.dev|\.pages\.dev' "${SEARCH_PATHS[@]}" 2>/dev/null; then
  fail "found workers.dev or pages.dev reference in application sources"
fi

echo "OK no workers.dev / pages.dev references in repo sources"