# Security hardening (YAAW-Pricetracker)

Infrastructure and runtime configuration only (not CSP / browser security-header suites). Search-engine and AI bot **GET** access must stay allowed (no blanket `Disallow: /` in `robots.txt`).

## Tests (CI)

GitHub Actions job **security-hardening** (`scripts/hardening/run-all.sh`) on every push:

| Script | Guards |
|--------|--------|
| `verify-disable-functions.php` | No `core/` call uses a function listed in `hardening/php/php-production.ini.snippet` `disable_functions` |
| `verify-user-ini.php` | `core/.user.ini` hardened keys/values |
| `verify-php-snippet-posture.php` | `php-production.ini.snippet` + `open_basedir.plesk.template` present |
| `verify-php-outbound-tls.php` | Apify HTTP client cURL `SSL_VERIFYPEER` / `VERIFYHOST` |
| `verify-admin-auth.php` | `X-Yaaw-Admin` header only (`hash_equals`) |
| `verify-no-admin-query.php` | No `$_GET['admin']` / `?admin=` in app sources |
| `tests/price/run.php` | Apify parse, batch, Bearer header (no token in URL), cache, fail-closed |
| `verify-secrets-example.php` | `secrets.php.example` defines + `.gitignore` blocks `core/secrets.php` |
| `verify-htaccess.sh` | Root + `core/.htaccess` deny/index rules |
| `verify-github-actions.sh` | Workflow `permissions.contents: read`; actions pinned to 40-char SHA |
| `verify-dependabot.sh` | npm + github-actions ecosystems |
| `verify-no-preview-hosts.sh` | No `workers.dev` / `.pages.dev` in app sources |
| `verify-robots-policy.sh` | No restrictive `robots.txt` |
| `verify-cron-scripts.sh` | Cron uses header auth, bash -n, systemd unit posture |
| (inline) `php -l` | All `core/**/*.php` syntax |

**Live smoke:** every Plesk deploy runs `hardening/deploy/yaaw-smoke.sh` on the server and restores the previous release on failure; `live-cors.yml` checks Pages → API CORS every 6 h. See `docs/DEPLOY.md`.

### Amazon prices (Apify actor)
| Setting | Status | Tests |
|---------|--------|-------|
| `APIFY_TOKEN` in `secrets.php` only (Bearer header) | applied | `verify-secrets-example.php`, `tests/price/run.php` |
| Actor `delicious_zebu~amazon-product-details-scraper` | applied (default) | optional `APIFY_ACTOR` |
| `de` → `amazon.de` product URLs | applied | `tests/price/run.php` |
| 24h refresh (`YAAW_REFRESH_SECONDS`) + file cache | applied | `tests/price/run.php`, `autoload.php` |
| Failed fetch leaves `LastUpdate` unchanged | applied | `tests/price/run.php` + `autoload.php` |
| Hourly cron (not every minute) | applied (docs) | `DEPLOY-MANIFEST.md`, systemd timer |

### Deploy to Plesk (auto-deploy)
| Setting | Status | Tests |
|---------|--------|-------|
| `deploy` branch only gets commits whose PHPUnit, Playwright, Validate and Gitleaks runs all succeeded | applied | `.github/workflows/deploy-branch.yml` gate job |
| No SSH/Plesk credentials in GitHub; `contents: write` only on the push job; SHA-pinned actions | applied | `verify-github-actions.sh` |
| Plesk Git (webhook, automatic) only writes a trigger checkout outside the docroot; root deploy builds from its own GitHub mirror | applied | `hardening/deploy/yaaw-deploy.sh` (parent == DEPLOY_REVISION, SHA on master) |
| Allowlist sync, `core/secrets.php` never written/deleted, `yaaw_de:psacln`, no group/world-writable files | applied | deploy script + smoke (`secrets.php present`) |
| Post-deploy smoke + automatic restore of the previous release, last 3 releases kept | applied | `hardening/deploy/yaaw-smoke.sh`, rollback drill (`/etc/yaaw/smoke-force-fail`) |
| nginx denies `/scripts/ /bin/ /tests/ /vendor/ /docs/ /app/`, dotfiles, `*.md`, composer/npm files | applied (server) | smoke: 403/404 checks |
| Cron via PHP CLI (`yaaw-cron-run.sh`, open_basedir, flock, `/var/log/yaaw/cron.log` + logrotate) instead of HTTP + admin header | applied (server) | smoke: `yaaw-cron.php --help` as `yaaw-cron` |
| Historical `?email=` / `?admin=` query values redacted in yaaw.de web logs | applied (server, 2026-12-17) | — |

## Component inventory

| Component | In repo | Production |
|-----------|---------|------------|
| PHP backend (`core/`) | yes | Plesk / Apache |
| MySQL | schema in `docs/Database/` | managed on host |
| Static front-end + PWA | yes | same vhost |
| jQuery / Bootstrap (vendored) | yes | npm metadata for Dependabot |
| Apache `.htaccess` | yes | Plesk |
| Cloudflare (TLS, caching) | — | yaaw.de zone |
| GitHub Actions | yes | validate on push |
| Dependabot | yes | npm + github-actions |
| Docker / Workers / Electron / Android sources | — | not in this repo |

## Checklist

### PHP (`core/.user.ini`, `hardening/php/php-production.ini.snippet`)
| Setting | Status | Tests |
|---------|--------|-------|
| `expose_php=Off`, errors logged not displayed | applied (repo) | `verify-user-ini.php`, snippet posture |
| `allow_url_include=Off`, `allow_url_fopen=Off` | applied (repo) | same |
| `file_uploads=Off`, tight post/memory limits | applied (repo) | `verify-user-ini.php` |
| `session.cookie_*` httponly/secure/samesite | applied (repo) | `verify-user-ini.php` |
| `disable_functions` (exec, pcntl_*, …) | applied (snippet + CI guard) | `verify-disable-functions.php`; **paste snippet on Plesk** |
| `open_basedir` to vhost | applied (template) | `open_basedir.plesk.template`; **set path on Plesk** |
| Amazon cURL TLS verify | applied | `verify-php-outbound-tls.php` |

### Apache (`.htaccess`, `core/.htaccess`)
| Setting | Status | Tests |
|---------|--------|-------|
| `Options -Indexes` | applied | `verify-htaccess.sh` |
| Block `docs/Database/`, `.git`, `hardening/` | applied | `verify-htaccess.sh` |
| Deny web access to `secrets.php`, `mysql.php` | applied | `verify-htaccess.sh` |
| Deny `core/functions/` direct HTTP | applied | `verify-htaccess.sh` |
| Deny `unittest.php` in production | applied (repo) | `verify-htaccess.sh`; **403 after Plesk deploy** |

### Secrets & admin auth
| Setting | Status | Tests |
|---------|--------|-------|
| `core/secrets.php` gitignored | applied | `verify-secrets-example.php` |
| `core/secrets.example.php` / `secrets.php.example` template | applied | `verify-secrets-example.php` |
| `yaaw_secret()` / env override (`YAAW_*`) | applied | `core/functions/yaawSecrets.php` |
| Gitleaks CI + baseline (historical AWS keys in git history) | applied | `.github/workflows/gitleaks.yml` |
| `.env` / keystores / `google-services.json` in `.gitignore` | applied | `verify-secrets-example.php` |
| Cron via env file + `yaaw-autoload.sh` | applied (repo scripts) | `verify-cron-scripts.sh`; **install on host** |
| `X-Yaaw-Admin` header auth (no secret in URL) | applied | `verify-admin-auth.php`, `verify-cron-scripts.sh` |
| Legacy `?admin=` query auth | **removed** | `verify-no-admin-query.php`, `verify-admin-auth.php` |
| Rotate `ADMIN_PASSWORD` | proposed | Recommended on Plesk (old value in access logs); you rotate on server |

### MySQL (`hardening/mysql/least-privilege.sql`)
| Setting | Status | Tests |
|---------|--------|-------|
| Dedicated app user, minimal GRANTs | proposed | **Manual on server**; no CI DB |

### Cron / systemd (`hardening/cron/`, `hardening/systemd/`)
| Setting | Status | Tests |
|---------|--------|-------|
| `curl` TLS 1.2+, timeout, env-based secret | applied (scripts) | `verify-cron-scripts.sh` |
| systemd hardening directives | applied (units) | `verify-cron-scripts.sh`; optional on Pi/VM |

### Node / front-end
| Setting | Status | Tests |
|---------|--------|-------|
| Dependabot npm | applied | `verify-dependabot.sh` + npm job |
| Vendored assets only (no runtime Node) | n/a | |

### GitHub Actions (`.github/workflows/validate.yml`)
| Setting | Status | Tests |
|---------|--------|-------|
| `permissions: contents: read` | applied | `verify-github-actions.sh` |
| Third-party actions pinned to commit SHA | applied | `verify-github-actions.sh` |
| Hardening regression suite on push | applied | `security-hardening` job |

### Dependabot
| Setting | Status | Tests |
|---------|--------|-------|
| npm | applied | `verify-dependabot.sh` |
| github-actions | applied | `verify-dependabot.sh` |

### Cloudflare (yaaw.de)
| Setting | Status | Tests |
|---------|--------|-------|
| HSTS on live responses | applied (platform) | Live smoke in APPLY.md (manual) |
| AI bots / crawlers blocked | not applicable | `verify-robots-policy.sh`; baseline Allow — no zone change in repo |
| `workers_dev` / Pages preview | not applicable | `verify-no-preview-hosts.sh` |

### Android app (`de.javan.yaaw`)
| Setting | Status | Tests |
|---------|--------|-------|
| cleartext / backup / exported components | not applicable | Source not in this repository |

## Deployment

| Target | Mechanism | Status |
|--------|-----------|--------|
| GitHub `master` | git push | Source of truth |
| GitHub Actions **Validate** | push | `security-hardening` + `npm-metadata` |
| **www.yaaw.de (Plesk)** | **You deploy manually** | `hardening/plesk/APPLY.md` — separate Plesk phase |