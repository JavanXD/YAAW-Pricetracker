# Plesk deploy manifest (after `git pull` on master)

Document root on server: **`/var/www/vhosts/yaaw.de/yaaw.de/`** (paths below are relative to repo root → same path under that directory unless noted).

## Required — price fix + admin header auth

| Repo path | Server path |
|-----------|-------------|
| `core/functions/getAmazonPrice.php` | `core/functions/getAmazonPrice.php` |
| `core/functions/paapi5/Marketplace.php` | `core/functions/paapi5/Marketplace.php` |
| `core/functions/paapi5/Signer.php` | `core/functions/paapi5/Signer.php` |
| `core/functions/paapi5/Parser.php` | `core/functions/paapi5/Parser.php` |
| `core/functions/paapi5/Client.php` | `core/functions/paapi5/Client.php` |
| `core/functions/adminAuth.php` | `core/functions/adminAuth.php` |
| `core/control/autoload.php` | `core/control/autoload.php` |
| `core/control/unittest.php` | `core/control/unittest.php` |

## Recommended (unchanged if already deployed)

| Repo path | Server path |
|-----------|-------------|
| `core/.htaccess` | `core/.htaccess` |
| `core/.user.ini` | `core/.user.ini` |
| `.htaccess` | `.htaccess` |
| `hardening/cron/yaaw-autoload.sh` | `/opt/yaaw/bin/yaaw-autoload.sh` (not under httpdocs) |

## Do not upload

- `tests/`, `scripts/hardening/`, `node_modules/`, `.git/`
- `core/secrets.php` — edit **in place** on server only

## Server config (no secret values in git)

1. **`core/secrets.php`** — keep existing `AWS_*`, `ASSOCIATE_TAG`, DB_*; **rotate `ADMIN_PASSWORD`** (recommended — old value may be in access logs from `?admin=`).
2. **Cron** — must use `hardening/cron/yaaw-autoload.sh` with `X-Yaaw-Admin` (remove any crontab line with `?admin=`).
3. **PHP** — ensure **cURL** and **json** extensions enabled; paste `hardening/php/php-production.ini.snippet` in Plesk if not already done.

## Smoke commands (on server)

```bash
# From vhost root (or repo checkout):
php scripts/price-smoke.php B079QHMFWC de

# HTTP (no password in URL):
curl -sS -o /dev/null -w '%{http_code}\n' https://www.yaaw.de/
curl -sS -H 'X-Yaaw-Admin: YOUR_ADMIN_PASSWORD' 'https://www.yaaw.de/core/control/autoload.php' | head -c 120
curl -sS -o /dev/null -w '%{http_code}\n' 'https://www.yaaw.de/core/control/autoload.php?admin=anything'
# Last should still show Failed authentication. (no 200 HTML autoload without header)
```

Replace `YOUR_ADMIN_PASSWORD` locally when running curl — do not commit it.