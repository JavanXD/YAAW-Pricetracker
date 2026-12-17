# Security hardening (YAAW-Pricetracker)

Infrastructure and runtime configuration only (not CSP / browser security-header suites). AI crawler and search-engine **GET** access unchanged by design.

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
| Setting | Status | Notes |
|---------|--------|-------|
| `expose_php=Off`, errors logged not displayed | applied (repo) | Server copy still required on Plesk |
| `allow_url_include=Off`, `allow_url_fopen=Off` | applied (repo) | Outbound HTTP uses cURL |
| `file_uploads=Off`, tight post/memory limits | applied (repo) | No upload endpoints |
| `session.cookie_*` httponly/secure/samesite | applied (repo) | For future session use |
| `disable_functions` (exec, pcntl_*, …) | applied (snippet) | Set in Plesk/php.ini — not in `.user.ini` on many builds |
| `open_basedir` to vhost | proposed | Needs server path; can break CLI/cron if wrong |
| Amazon cURL TLS verify | applied | `core/functions/getAmazonPrice.php` |

### Apache (`.htaccess`, `core/.htaccess`)
| Setting | Status | Notes |
|---------|--------|-------|
| `Options -Indexes` | applied | Root + `core/` |
| Block `docs/Database/`, `.git`, `hardening/` | applied | Root rewrite rules |
| Deny web access to `secrets.php`, `mysql.php` | applied | `core/.htaccess` |
| Deny `core/functions/` direct HTTP | applied | `core/.htaccess` |
| Deny `unittest.php` in production | applied | `core/.htaccess` |

### Secrets & config
| Setting | Status | Notes |
|---------|--------|-------|
| `core/secrets.php` gitignored | applied | was already |
| `core/secrets.php.example` template | applied | |
| `.env` / keys in `.gitignore` | applied | |
| Rotate `ADMIN_PASSWORD`; cron via env file | proposed | Needs host change; see `hardening/cron/` |
| Move admin auth off `?admin=` query string | proposed | Needs cron + autoload change |

### MySQL (`hardening/mysql/least-privilege.sql`)
| Setting | Status | Notes |
|---------|--------|-------|
| Dedicated app user, minimal GRANTs | proposed | Run on server |

### Cron / systemd (`hardening/cron/`, `hardening/systemd/`)
| Setting | Status | Notes |
|---------|--------|-------|
| `curl` TLS 1.2+, timeout, env-based secret | applied (scripts) | Install on host |
| systemd `NoNewPrivileges`, `ProtectSystem=strict`, … | applied (units) | Optional; Pi/VM |

### Node / front-end
| Setting | Status | Notes |
|---------|--------|-------|
| Dependabot npm | applied | `.github/dependabot.yml` |
| Vendored assets only (no runtime Node) | n/a | |

### GitHub Actions (`.github/workflows/validate.yml`)
| Setting | Status | Notes |
|---------|--------|-------|
| `permissions: contents: read` | applied | |
| Third-party actions pinned to commit SHA | applied | |
| PHP syntax + `npm ci` on push | applied | |

### Dependabot
| Setting | Status | Notes |
|---------|--------|-------|
| npm | applied | |
| github-actions | applied | Added this hardening pass |

### Cloudflare (yaaw.de)
| Setting | Status | Notes |
|---------|--------|-------|
| HSTS on live responses | applied (platform) | Observed on production |
| AI bots / crawlers blocked | not applicable | Baseline: Allow — do not change for this task |
| `workers_dev` / Pages preview | not applicable | No Worker in repo |

### Android app (`de.javan.yaaw`)
| Setting | Status | Notes |
|---------|--------|-------|
| cleartext / backup / exported components | not applicable | Source not in this repository |

## Deployment

| Target | Mechanism | Status |
|--------|-----------|--------|
| GitHub `master` | git push | Source of truth |
| GitHub Actions `Validate` | push | Runs PHP lint + npm ci |
| **www.yaaw.de (Plesk)** | **Manual / Plesk Git pull** | **Not automated from this repo** — apply per `hardening/plesk/APPLY.md` after push |

## Apply on production (manual)

After merging to `master`, on Plesk: pull/deploy files, merge PHP snippet in panel, install cron script, smoke-test endpoints.