#!/usr/bin/env bash
# YAAW post-deploy smoke test (runs on the Plesk host as root, talks to the local nginx).
# Exit 0 = healthy. Creates no data and does not call Apify.
# Rollback drill: echo <sha> > /etc/yaaw/smoke-force-fail fails the smoke for that revision only.
set -uo pipefail

HOST=${YAAW_SMOKE_HOST:-www.yaaw.de}
DOCROOT=${YAAW_DOCROOT:-/var/www/vhosts/yaaw.de/yaaw.de}
PHP=${YAAW_PHP:-/opt/plesk/php/8.6/bin/php}
LOG=${YAAW_SMOKE_LOG:-/var/log/yaaw/deploy.log}
BASEURL="https://$HOST"
ORIGIN_IP=${YAAW_SMOKE_IP:-87.106.157.205}  # nginx listens on the public IP; it counts as a local peer (no AOP cert needed)
CURL=(curl -sS --max-time 20 --resolve "$HOST:443:$ORIGIN_IP")
fail=0
ok()  { printf '  ok   %s\n' "$*"; }
bad() { printf '  FAIL %s\n' "$*"; fail=1; }

code() { "${CURL[@]}" -o /dev/null -w '%{http_code}' "$@"; }

expect_code() { # path expected...
  local p=$1; shift; local c; c=$(code "$BASEURL$p")
  for e in "$@"; do [[ "$c" == "$e" ]] && { ok "$p -> $c"; return; }; done
  bad "$p -> $c (want $*)"
}

{
echo "$(date -Is) yaaw-smoke: start"

# Rollback drill: an empty file fails every smoke; a file with SHAs fails only for those revisions.
if [[ -e /etc/yaaw/smoke-force-fail ]]; then
  if [[ ! -s /etc/yaaw/smoke-force-fail ]] || grep -qx "${YAAW_SMOKE_REVISION:-none}" /etc/yaaw/smoke-force-fail; then
    bad "forced failure (/etc/yaaw/smoke-force-fail, revision ${YAAW_SMOKE_REVISION:-unknown})"
  fi
fi

# Pages and assets
for p in / /list.html /impressum.html /download.html /manifest.json /assets/js/app.js /assets/js/config.js \
         /assets/js/yaaw-session.js /assets/js/yaaw-price-hint.js /assets/js/jquery-4.1.0.min.js \
         /assets/bootstrap5/css/bootstrap.min.css /assets/bootstrap5/js/bootstrap.bundle.min.js /assets/css/style.css; do
  expect_code "$p" 200
done
"${CURL[@]}" "$BASEURL/assets/js/config.js" | grep -q "API_BASE: ''" && ok "config.js same-origin" || bad "config.js API_BASE not same-origin"
"${CURL[@]}" "$BASEURL/" | grep -qi "yaaw" && ok "index has content" || bad "index content"

# Must not be web-reachable
for p in /core/secrets.php /core/mysql.php /core/functions/cors.php /core/control/unittest.php /scripts/yaaw-cron.php \
         /scripts/price-smoke.php /bin/yaaw-cron /README.md /.gitignore /.git/config /composer.json; do
  expect_code "$p" 403 404
done

# JSON API (no data written)
r=$("${CURL[@]}" -X POST -H 'Content-Type: application/json' --data '{"email":"not-an-email"}' "$BASEURL/core/control/getProductList.php")
[[ "$r" == *'"error"'* ]] && ok "getProductList rejects invalid email" || bad "getProductList: $r"
r=$("${CURL[@]}" -X POST -H 'Content-Type: application/json' --data '{"product_url":"https://example.com/no-asin"}' "$BASEURL/core/control/suggestProductPrice.php")
[[ "$r" == *'invalid_asin'* ]] && ok "suggestProductPrice validates input" || bad "suggestProductPrice: $r"

# CORS
h=$("${CURL[@]}" -i -X OPTIONS -H 'Origin: https://javanxd.github.io' -H 'Access-Control-Request-Method: POST' \
     -H 'Access-Control-Request-Headers: content-type' "$BASEURL/core/control/addProduct.php")
grep -qi '^access-control-allow-origin: https://javanxd.github.io' <<<"$h" && ok "CORS preflight allows GitHub Pages" || bad "CORS preflight for javanxd.github.io"
h=$("${CURL[@]}" -i -X OPTIONS -H 'Origin: https://evil.example' -H 'Access-Control-Request-Method: POST' "$BASEURL/core/control/addProduct.php")
grep -qi '^access-control-allow-origin' <<<"$h" && bad "CORS reflects foreign origin" || ok "CORS denies foreign origin"

# PHP syntax + CLI entry point (as the cron user)
lint=0
while IFS= read -r -d '' f; do "$PHP" -l "$f" >/dev/null 2>&1 || { bad "php -l $f"; lint=1; }; done \
  < <(find "$DOCROOT/core" "$DOCROOT/scripts" -name '*.php' ! -name secrets.php -print0)
[[ $lint == 0 ]] && ok "php -l core/ scripts/"
if id yaaw-cron >/dev/null 2>&1; then
  runuser -u yaaw-cron -- "$PHP" "$DOCROOT/scripts/yaaw-cron.php" --help >/dev/null 2>&1 && ok "yaaw-cron.php --help as yaaw-cron" || bad "yaaw-cron.php --help as yaaw-cron"
fi
[[ -f "$DOCROOT/core/secrets.php" ]] && ok "secrets.php present" || bad "secrets.php missing"

if [[ $fail == 0 ]]; then echo "$(date -Is) yaaw-smoke: PASS"; else echo "$(date -Is) yaaw-smoke: FAIL"; fi
exit "$fail"
} 2>&1 | tee -a "$LOG"
exit "${PIPESTATUS[0]}"
