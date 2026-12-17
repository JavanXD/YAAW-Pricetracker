#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
CRON_SH="$ROOT/hardening/cron/yaaw-autoload.sh"
fail() { echo "FAIL cron: $*" >&2; exit 1; }

[[ -x "$CRON_SH" ]] || fail "yaaw-autoload.sh must be executable"
[[ -x "$ROOT/bin/yaaw-cron" ]] || fail "bin/yaaw-cron must be executable"
[[ -f "$ROOT/scripts/yaaw-cron.php" ]] || fail "scripts/yaaw-cron.php must exist"
bash -n "$CRON_SH" || fail "yaaw-autoload.sh bash syntax"

grep -q 'X-Yaaw-Admin' "$CRON_SH" || fail "cron script must use X-Yaaw-Admin header"
grep -q "autoload.php?admin=" "$CRON_SH" && fail "cron script must not put admin password in URL"

for unit in "$ROOT/hardening/systemd/"*.service "$ROOT/hardening/systemd/"*.timer; do
  [[ -f "$unit" ]] || continue
  grep -q 'NoNewPrivileges=true' "$ROOT/hardening/systemd/yaaw-autoload.service" || fail "systemd service missing NoNewPrivileges"
  grep -q 'ProtectSystem=strict' "$ROOT/hardening/systemd/yaaw-autoload.service" || fail "systemd service missing ProtectSystem"
  break
done

echo "OK cron/systemd hardening scripts"