#!/usr/bin/env bash
# YAAW hourly price cron (user yaaw-cron). PHP CLI, no HTTP, no admin secret.
# Installed as /opt/yaaw/bin/yaaw-cron-run.sh; crontab: 0 * * * * /opt/yaaw/bin/yaaw-cron-run.sh
set -uo pipefail
DOCROOT=${YAAW_DOCROOT:-/var/www/vhosts/yaaw.de/yaaw.de}
PHP=${YAAW_PHP:-/opt/plesk/php/8.6/bin/php}
LOG=${YAAW_CRON_LOG:-/var/log/yaaw/cron.log}
LOCK=${YAAW_CRON_LOCK_FILE:-/var/lib/yaaw/cron/yaaw-cron.lock}
{
  echo "$(date -Is) start"
  "$PHP" -d open_basedir="$DOCROOT/:/var/lib/yaaw/:/tmp/" -d display_errors=stderr -d log_errors=0 \
    "$DOCROOT/scripts/yaaw-cron.php" --verbose --lock-file="$LOCK" "$@"
  rc=$?
  echo "$(date -Is) exit=$rc"
  exit $rc
} >>"$LOG" 2>&1
