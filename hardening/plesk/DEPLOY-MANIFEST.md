# Plesk deploy manifest (after `git pull` on master)

Document root: **`/var/www/vhosts/yaaw.de/yaaw.de/`**

## Required — Apify price source

| Repo path | Server path |
|-----------|-------------|
| `core/yaaw-config.php` | `core/yaaw-config.php` |
| `core/functions/getAmazonPrice.php` | `core/functions/getAmazonPrice.php` |
| `core/functions/price/apify.php` | `core/functions/price/apify.php` |
| `core/functions/price/cache.php` | `core/functions/price/cache.php` |
| `core/control/autoload.php` | `core/control/autoload.php` |
| `core/functions/adminAuth.php` | `core/functions/adminAuth.php` |

## Remove from server (retired PA-API 5)

| Remove path |
|-------------|
| `core/functions/paapi5/` (entire directory) |

## Secrets (`core/secrets.php` — edit on server only)

Add (see `core/secrets.php.example`):

- `APIFY_TOKEN` — Apify Console → Integrations → personal API token  
- Optional `APIFY_ACTOR` (default `delicious_zebu~amazon-product-details-scraper`)  
- Optional `YAAW_PRICE_CACHE_DIR` — e.g. `/var/lib/yaaw/price-cache` (writable by PHP, **outside** httpdocs)

Keep existing: `ASSOCIATE_TAG`, DB_*, `ADMIN_PASSWORD`, `CORS`, `WATCHER_URI`.

**Recommended:** rotate `ADMIN_PASSWORD` after deploy.

## Cron (hourly)

`YAAW_REFRESH_SECONDS` is **86400** (24h). Apify runs only when a product is stale; **hourly** cron is enough.

```cron
0 * * * * /opt/yaaw/bin/yaaw-autoload.sh >/dev/null 2>&1
```

Install script: `hardening/cron/yaaw-autoload.sh` → `/opt/yaaw/bin/` (mode `700`), env `/etc/yaaw/autoload.env` (mode `600`).

## Smoke (on server)

```bash
cd /var/www/vhosts/yaaw.de/yaaw.de
php scripts/price-smoke.php B005ZAJTZ2 de

curl -sS -o /dev/null -w '%{http_code}\n' https://www.yaaw.de/
curl -sS -H 'X-Yaaw-Admin: YOUR_ADMIN_PASSWORD' \
  'https://www.yaaw.de/core/control/autoload.php' | head -c 200
```

Check `error_log` if smoke fails; never log the Apify token.