# YAAW deploy to Plesk (www.yaaw.de)

Production: **www.yaaw.de** on the Plesk host, document root `/var/www/vhosts/yaaw.de/yaaw.de/`
(system user `yaaw_de`, PHP 8.6 FPM served directly by nginx, so `.htaccess` files are **not** evaluated).

## Flow (automatic)

```
push to master
  -> CI: PHPUnit, Playwright, Validate, Gitleaks (all must succeed for the same SHA)
  -> .github/workflows/deploy-branch.yml (workflow_run, gated)
       force-pushes 'deploy' = tested master commit + one marker commit adding DEPLOY_REVISION=<sha>
  -> GitHub webhook (push) -> Plesk Git extension, repo "YAAW-deploy" on yaaw.de, branch deploy,
       automatic deployment into /var/www/vhosts/yaaw.de/yaaw-deploy-trigger/ (NOT the docroot)
  -> systemd yaaw-deploy.path sees DEPLOY_REVISION change -> yaaw-deploy.service (root)
  -> /opt/yaaw/bin/yaaw-deploy.sh auto
       1. fetches its own root-owned mirror from GitHub (HTTPS, public repo)
       2. checks: deploy head parent == DEPLOY_REVISION, SHA is on master, not already deployed,
          not a SHA whose smoke failed before
       3. builds a release from git objects (allowlist only), cache-busts JS/CSS (?v=<sha7>)
       4. syncs it into the docroot (core/secrets.php is excluded and never written or deleted)
       5. runs /opt/yaaw/bin/yaaw-smoke.sh; on failure re-activates the previous release
```

* No SSH keys, passwords or Plesk credentials are stored in GitHub. The workflow only has
  `contents: write` on the one job that pushes `deploy` (GITHUB_TOKEN, SHA-pinned checkout).
* The Plesk checkout is written by the subscription user and is **only a trigger**; files are never
  copied from it. A compromised web user therefore cannot inject code into the root deploy.
* Fallback: `yaaw-deploy.timer` runs the same `auto` check hourly (minute 20) in case a webhook is missed.
* Manual: run the workflow "Deploy branch (Plesk auto-deploy)" via *workflow_dispatch* (still gated on green CI).

## What is deployed (allowlist)

| Repo path | Docroot |
|-----------|---------|
| `index.html list.html impressum.html download.html manifest.json .htaccess` | copied |
| `assets/` (vendored Bootstrap 5, jQuery 4, Font Awesome, `config.js` with `API_BASE: ''`) | rsync --delete |
| `core/` without `secrets.php`, `secrets.example.php`, `secrets.php.example` | rsync --delete, `secrets.php` protected |
| `bin/yaaw-cron`, `scripts/yaaw-cron.php`, `scripts/price-smoke.php` (+ their `.htaccess`) | rsync --delete (web access denied by nginx) |

Never deployed: `tests/ app/ docs/ hardening/ .github/ node_modules/`, composer/npm/playwright files, `*.md`.
Files in the docroot outside the managed paths (`.well-known/`, Google verification file, `LICENSE`) are left alone.
Ownership `yaaw_de:psacln`, dirs 0755, files 0644, nothing group/world-writable.

## Releases and rollback

* `/opt/yaaw/deploy/releases/<timestamp>-<sha7>/` — last 3 releases kept (current and previous never pruned).
* `/opt/yaaw/deploy/current`, `previous` symlinks, `deployed-sha`, `failed-shas`.
* Log: `/var/log/yaaw/deploy.log` (logrotate monthly, 12 kept).

```bash
/opt/yaaw/bin/yaaw-deploy.sh status
/opt/yaaw/bin/yaaw-deploy.sh rollback          # previous release + smoke
/opt/yaaw/bin/yaaw-deploy.sh deploy <sha>      # any commit on GitHub (bypasses the CI gate - use with care)
echo <sha> > /etc/yaaw/smoke-force-fail        # rollback drill: smoke fails for that revision only; rm afterwards
```

A SHA whose smoke failed is written to `failed-shas` and is not retried automatically; push a fix
(new SHA) or deploy manually.

## Smoke test (`hardening/deploy/yaaw-smoke.sh`)

Local requests via `--resolve www.yaaw.de:443:<server IP>` (exempt from the Cloudflare origin lock / AOP):

* 200 for `/ /list.html /impressum.html /download.html /manifest.json` and the JS/CSS bundles; `config.js` is same-origin
* 403/404 for `core/secrets.php core/mysql.php core/functions/ unittest.php scripts/ bin/ README.md .gitignore .git/ composer.json`
* `getProductList.php` rejects an invalid email with JSON, `suggestProductPrice.php` validates input (no Apify call, no data written)
* CORS: preflight from `https://javanxd.github.io` gets that `Access-Control-Allow-Origin`; a foreign Origin gets none
* `php -l` on `core/` and `scripts/`; `scripts/yaaw-cron.php --help` as user `yaaw-cron`

## Server-side web blocks (nginx, Plesk "Additional nginx directives" of yaaw.de)

`^~ /scripts/ /bin/ /tests/ /vendor/ /node_modules/ /docs/ /app/ /data/`, dotfiles except `/.well-known/`,
`*.md *.lock *.sh *.ts *.yml *.example *.sql *.log *.bak *.gz *.zip`, `composer.json package*.json phpunit.xml playwright* LICENSE`
-> 403. Existing blocks for `core/secrets.php core/mysql.php core/functions/ unittest.php` stay.

## Cron

User `yaaw-cron`, hourly: `0 * * * * /opt/yaaw/bin/yaaw-cron-run.sh` (see `hardening/deploy/yaaw-cron-run.sh`):
`/opt/plesk/php/8.6/bin/php -d open_basedir=<docroot>/:/var/lib/yaaw/:/tmp/ scripts/yaaw-cron.php --verbose
--lock-file=/var/lib/yaaw/cron/yaaw-cron.lock`, log `/var/log/yaaw/cron.log` (logrotate weekly, 8 kept).
Rollback: `0 * * * * /opt/yaaw/bin/yaaw-autoload.sh` (HTTP + X-Yaaw-Admin, script kept).

## Server files (installed from `hardening/deploy/`)

| File | Server path |
|------|-------------|
| `yaaw-deploy.sh` | `/opt/yaaw/bin/yaaw-deploy.sh` (root, 0700) |
| `yaaw-smoke.sh` | `/opt/yaaw/bin/yaaw-smoke.sh` (root, 0700) |
| `yaaw-cron-run.sh` | `/opt/yaaw/bin/yaaw-cron-run.sh` (root, 0755) |
| `yaaw-deploy.service/.path/.timer` | `/etc/systemd/system/` |
| `logrotate-yaaw` | `/etc/logrotate.d/yaaw` |

Updating these scripts is a manual step (copy + `systemctl daemon-reload`); they are not changed by the auto-deploy.

## Verification log

* 2026-12-17: first manual deploy of 82890c7, then auto-deploys of e191e20 and 0842fc9 via
  deploy branch -> GitHub webhook -> Plesk Git -> systemd path unit (about 6 s end to end), smoke PASS.
* 2026-12-17: rollback drill (forced smoke failure for one revision) restored the previous release automatically.
