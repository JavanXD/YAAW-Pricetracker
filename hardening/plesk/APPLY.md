# Applying YAAW hardening on Plesk (yaaw.de)

Production runs **Apache + PHP (PleskLin)** behind Cloudflare. Git push updates GitHub only; you deploy this tree to the vhost yourself.

## Checklist (order)

1. **Deploy** files from `master` to the vhost document root (Plesk Git, SFTP, or rsync).
2. **Secrets:** `cp core/secrets.php.example core/secrets.php` on the server (never commit); set strong `ADMIN_PASSWORD`.
3. **Per-directory (from repo):** confirm `core/.user.ini` and `core/.htaccess` are present after deploy.
4. **PHP (Plesk panel):** *Domains → yaaw.de → PHP Settings → Additional configuration directives*
   - Paste body of `hardening/php/php-production.ini.snippet` (all lines except the commented `open_basedir` example).
   - Add `open_basedir` from `hardening/php/open_basedir.plesk.template` (replace `{DOCUMENT_ROOT}` with the vhost path, e.g. `/var/www/vhosts/yaaw.de/httpdocs`).
   - Run **CI parity:** locally or on a build agent, `bash scripts/hardening/run-all.sh` must pass before/after you change PHP directives.
5. **Cron:** install `hardening/cron/yaaw-autoload.sh` as `/opt/yaaw/bin/yaaw-autoload.sh` (mode `700`), create `/etc/yaaw/autoload.env` from `hardening/cron/autoload.env.example` (mode `600`). Crontab: `* * * * * /opt/yaaw/bin/yaaw-autoload.sh >/dev/null 2>&1`  
   - Uses **`X-Yaaw-Admin` header only** — remove any crontab URL with `?admin=`.
6. **MySQL (optional):** run `hardening/mysql/least-privilege.sql` as DBA; point `core/secrets.php` at the new user.
7. **Smoke (production):**
   - `curl -sS -o /dev/null -w '%{http_code}\n' https://www.yaaw.de/` → `200`
   - `curl -sS 'https://www.yaaw.de/core/control/getProductList.php'` → JSON error for missing email
   - `curl -sS 'https://www.yaaw.de/core/control/autoload.php'` → `Failed authentication.`
   - After deploy: `curl -sS -o /dev/null -w '%{http_code}\n' https://www.yaaw.de/core/control/unittest.php` → `403`
   - Do **not** add a restrictive `robots.txt` (search/AI crawlers must stay allowed).

## Deploy manifest

See **`hardening/plesk/DEPLOY-MANIFEST.md`** for the exact file list and post-deploy smoke commands.

## PA-API note

The backend uses **PA-API 5** (SigV4 + `webservices.amazon.de` for `de`). Amazon deprecates PA-API 5 in favor of **Creators API** (OAuth 2.0); plan migration before the published cutoff. The client requests **OffersV2.Listings.Price** (and legacy **Offers.Listings.Price** as fallback).

## CI tests (repo)

On every push, GitHub Actions job **security-hardening** runs `scripts/hardening/run-all.sh` and `tests/paapi5/run.php`. See `SECURITY-HARDENING.md` → *Tests*.