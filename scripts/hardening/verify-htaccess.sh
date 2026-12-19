#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
fail() { echo "FAIL htaccess: $*" >&2; exit 1; }

ROOT_HT="$ROOT/.htaccess"
CORE_HT="$ROOT/core/.htaccess"

[[ -f "$ROOT_HT" ]] || fail "missing .htaccess"
grep -q 'Options -Indexes' "$ROOT_HT" || fail "root missing Options -Indexes"
grep -q 'docs/Database/' "$ROOT_HT" || fail "root must block docs/Database/"
grep -q 'hardening/' "$ROOT_HT" || fail "root must block hardening/"
grep -q '\.git' "$ROOT_HT" || fail "root must block .git"

[[ -f "$CORE_HT" ]] || fail "missing core/.htaccess"
grep -q 'Options -Indexes' "$CORE_HT" || fail "core missing Options -Indexes"
grep -q 'secrets' "$CORE_HT" || fail "core must deny secrets.php"
grep -q 'mysql' "$CORE_HT" || fail "core must deny mysql.php"
grep -q 'unittest' "$CORE_HT" || fail "core must deny unittest.php"
grep -q 'functions/' "$CORE_HT" || fail "core must block functions/"

grep -q 'Content-Security-Policy' "$ROOT_HT" || fail "root should set CSP"
grep -q 'X-Content-Type-Options' "$ROOT_HT" || fail "root should set X-Content-Type-Options"
grep -q 'X-Frame-Options' "$ROOT_HT" || fail "root should set X-Frame-Options"
grep -q 'frame-ancestors' "$ROOT_HT" || fail "CSP should include frame-ancestors"
grep -q 'gstatic.com' "$ROOT_HT" && fail "CSP must not allow gstatic.com"

echo "OK .htaccess deny rules present"