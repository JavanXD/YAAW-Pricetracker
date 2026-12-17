# YAAW cron — price refresh and alert emails

YAAW refreshes stale Amazon prices (Apify) and sends alert emails when a price drops below a track’s alarm threshold.

## Recommended: PHP CLI (`bin/yaaw-cron`)

Runs the same logic as `core/control/autoload.php` without HTTP, admin headers, or `curl` timeouts.

```bash
# From the repo checkout on the server (adjust path):
0 * * * * /opt/yaaw/YAAW-Pricetracker/bin/yaaw-cron --verbose >> /var/log/yaaw-cron.log 2>&1
```

Features:

- **CLI-only** (`php_sapi_name() === 'cli'`)
- **`flock`** on `data/yaaw-cron.lock` (override with `--lock-file=` or `YAAW_CRON_LOCK_FILE`)
- **`--dry-run`** — no DB writes, no mail
- **`--limit=N`** — batch size (default `YAAW_AUTOLOAD_BATCH_LIMIT` or 50)
- **`--time-budget=N`** — stop after N seconds (default 170)
- Exit codes: `0` ok, `1` error, `2` lock held

### Plesk scheduled task

Run a **PHP script** (not URL):

- Script: `/opt/yaaw/YAAW-Pricetracker/scripts/yaaw-cron.php`
- PHP 8.3+ CLI binary
- Schedule: hourly (`0 * * * *`)

### systemd (VM / Pi)

See `hardening/systemd/yaaw-autoload.{service,timer}`. Point `ExecStart` at:

```ini
ExecStart=/opt/yaaw/YAAW-Pricetracker/bin/yaaw-cron --verbose
```

Optional hardening: `DynamicUser=true`, `ProtectSystem=strict`, `PrivateTmp=true` (already in the shipped unit).

### Docker Compose (sidecar)

```yaml
services:
  yaaw-cron:
    image: your-php-image
    working_dir: /var/www/yaaw
    volumes:
      - ./YAAW-Pricetracker:/var/www/yaaw
    command: sh -c "while true; do php scripts/yaaw-cron.php --verbose; sleep 3600; done"
    env_file: .env
```

Ensure `core/secrets.php` or env vars are visible inside the container.

## Legacy: HTTP autoload + `curl`

`core/control/autoload.php` remains for backwards compatibility (`X-Yaaw-Admin` header). `hardening/cron/yaaw-autoload.sh` can still call it via HTTPS.

Set `YAAW_REPO_ROOT=/opt/yaaw/YAAW-Pricetracker` in `/etc/yaaw/autoload.env` to make the shell script invoke **CLI** instead of `curl`.

## Default price alarm

If a track is saved **without** a Wunschpreis (`PriceAlarm` = 0), no alert emails are sent until the cron job records the **first successful price**. Then the server sets the alarm to **90 % of that price** (same rule as the UI suggestion). Users can change it anytime on the list page.

## Frequency and Apify cost

- **`YAAW_REFRESH_SECONDS`** (default 86400): each product is fetched at most once per 24 hours.
- **Hourly cron** is enough: most runs find nothing due.
- Apify free tier: each batch run consumes actor credits; lowering `--limit` or running less often reduces usage.

## Web exposure

`bin/` and `scripts/` must **not** be web-reachable. The repo ships `bin/.htaccess` and `scripts/.htaccess` (`Require all denied`) plus root rewrite rules. Confirm your Plesk document root does not publish these paths.