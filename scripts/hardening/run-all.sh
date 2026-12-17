#!/usr/bin/env bash
# Security hardening regression + config posture checks (run in CI and locally).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

echo "== hardening: PHP syntax =="
find core -name '*.php' -print0 | xargs -0 -n1 php -l >/dev/null

php scripts/hardening/verify-disable-functions.php
php scripts/hardening/verify-user-ini.php
php scripts/hardening/verify-php-outbound-tls.php
php scripts/hardening/verify-admin-auth.php
php scripts/hardening/verify-no-admin-query.php
php tests/price/run.php
if [[ -x "$ROOT/vendor/bin/phpunit" ]]; then
  echo "== phpunit =="
  (cd "$ROOT" && vendor/bin/phpunit)
elif [[ -f "$ROOT/vendor/bin/phpunit" ]]; then
  echo "== phpunit =="
  (cd "$ROOT" && php vendor/bin/phpunit)
fi
php scripts/hardening/verify-secrets-example.php
php scripts/hardening/verify-php-snippet-posture.php

bash scripts/hardening/verify-htaccess.sh
bash scripts/hardening/verify-github-actions.sh
bash scripts/hardening/verify-bootstrap5-markup.sh
bash scripts/hardening/verify-dependabot.sh
bash scripts/hardening/verify-no-preview-hosts.sh
bash scripts/hardening/verify-robots-policy.sh
bash scripts/hardening/verify-cron-scripts.sh
bash scripts/build-pages.sh
bash scripts/hardening/verify-pages-config.sh dist/pages/assets/js/config.js

if command -v gitleaks >/dev/null 2>&1; then
  echo "== gitleaks baseline =="
  gitleaks detect --config .gitleaks.toml --no-git --no-banner --redact
  gitleaks detect --config .gitleaks.toml --report-path /tmp/gitleaks-report.json --no-banner --redact || true
  python3 scripts/hardening/gitleaks-assert-baseline.py /tmp/gitleaks-report.json .gitleaks.baseline.json
fi

echo "All hardening checks passed."