#!/usr/bin/env bash
# Hardened cron runner for price autoload — install on the Plesk host, not in the web root.
# Apply: chmod 700; chown yaaw-cron:yaaw-cron; store secret in /etc/yaaw/autoload.env (mode 600).
#
# Example crontab (hourly; YAAW_REFRESH_SECONDS=86400 gates Apify fetches):
# 0 * * * * /opt/yaaw/bin/yaaw-autoload.sh >/dev/null 2>&1

set -euo pipefail

ENV_FILE="${YAAW_ENV_FILE:-/etc/yaaw/autoload.env}"
if [[ ! -r "$ENV_FILE" ]]; then
  echo "missing env file: $ENV_FILE" >&2
  exit 1
fi
# shellcheck disable=SC1090
source "$ENV_FILE"

if [[ -n "${YAAW_REPO_ROOT:-}" && -x "${YAAW_REPO_ROOT}/bin/yaaw-cron" ]]; then
  exec "${YAAW_REPO_ROOT}/bin/yaaw-cron" --verbose
fi

: "${YAAW_BASE_URL:?}"
: "${YAAW_ADMIN_PASSWORD:?}"

# Legacy HTTP fallback — prefer YAAW_REPO_ROOT + bin/yaaw-cron (see docs/CRON.md).
exec /usr/bin/curl \
  --fail --silent --show-error \
  --max-time 59 \
  --tlsv1.2 \
  --proto '=https' \
  --proto-redir '=https' \
  -H "X-Yaaw-Admin: ${YAAW_ADMIN_PASSWORD}" \
  "${YAAW_BASE_URL%/}/core/control/autoload.php"