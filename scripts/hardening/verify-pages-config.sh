#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
CONFIG="${1:-${ROOT}/dist/pages/assets/js/config.js}"

fail() { echo "FAIL pages-config: $*" >&2; exit 1; }

[[ -f "$CONFIG" ]] || fail "missing $CONFIG"
grep -q "API_BASE" "$CONFIG" || fail "no API_BASE in $CONFIG"
grep -q "https://www.yaaw.de" "$CONFIG" || fail "API_BASE must be https://www.yaaw.de for Pages"
grep -q "API_BASE: ''" "$CONFIG" && fail "API_BASE must not be empty in Pages artifact"

echo "OK Pages config.js targets https://www.yaaw.de"