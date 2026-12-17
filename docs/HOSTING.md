# YAAW hosting: Plesk API + static frontend

Production today serves **everything** from **www.yaaw.de** on Plesk. This repo also supports a **static frontend** on **GitHub Pages** while the **PHP/MySQL API stays on Plesk**.

## Current URLs

| Role | URL |
|------|-----|
| Production site + API | https://www.yaaw.de |
| GitHub Pages preview (static only) | https://javanxd.github.io/YAAW-Pricetracker/ |
| Android Capacitor app | loads configured API (see `app/`) |

**Do not change DNS or the CNAME for www.yaaw.de** unless you execute a deliberate cutover below.

## How the split works

- **Static**: `index.html`, `list.html`, `impressum.html`, `download.html`, `manifest.json`, `assets/**` (built by `scripts/build-pages.sh`).
- **API**: `core/control/*.php` on Plesk only.
- **Frontend config**: `assets/js/config.js` — `API_BASE: ''` on Plesk (same-origin). GitHub Actions copies `assets/js/config.pages.js` → `config.js` in the Pages artifact (`scripts/build-pages.sh`). **Settings → Pages → Source must be “GitHub Actions”** (not “Deploy from branch”), or the live site will keep the empty `API_BASE` from the repo.
- **CORS**: `CORS_ALLOWED_ORIGINS` in `core/secrets.php` (comma-separated **Origin** values, no path). Defaults include `https://www.yaaw.de` and `https://javanxd.github.io`. No wildcard; no `Access-Control-Allow-Credentials`.
- **Auth**: user email is sent in **POST JSON** (and optional `X-Yaaw-Email`), never in query strings. Cron uses **`X-Yaaw-Admin`** only on the server; the static Pages bundle does not ship `autoload.php` and must not call it.

## GitHub Pages (Actions)

1. In the repo **Settings → Pages**, set **Source** to **GitHub Actions** (not “Deploy from branch”). The legacy `pages-build-and-deployment` workflow publishes the whole repo and should stop once Actions is selected.
2. Workflow: `.github/workflows/pages.yml` — uploads **only** `dist/pages` (`upload-pages-artifact` + `deploy-pages`).

Local preview of the Pages artifact:

```bash
npm run build:pages
npx http-server dist/pages -p 8766 -c-1
# open http://127.0.0.1:8766/
```

After you deploy CORS changes to Plesk, open the live Pages site and add a product / load the list; the browser should call `https://www.yaaw.de/core/control/...` without console CORS errors.

## Plesk deploy (backend / full site)

When running **split** hosting, deploy at least:

- `core/functions/cors.php`
- `core/control/*.php` (CORS + JSON API)
- `core/secrets.php` — add or update `CORS_ALLOWED_ORIGINS` (and existing secrets)
- `core/yaaw-config.php`, `core/mysql.php`, `core/functions/*` as in your release diff

When serving the **classic monolith** on www.yaaw.de, also deploy static files (`index.html`, `assets/**`, etc.) so `API_BASE` stays same-origin.

## Cutover options

### Option A — www.yaaw.de → Pages, API on another hostname

**Goal**: Public HTML/PWA from Pages (or a custom domain on GitHub/Cloudflare), JSON API on e.g. `api.yaaw.de`.

1. **API hostname**: Create `api.yaaw.de` in Plesk/DNS → document root with **only** `core/` (and `index` disabled or minimal). Set `WATCHER_URI` and email links to the user-facing URL.
2. **CORS**: Set `CORS_ALLOWED_ORIGINS` to `https://www.yaaw.de,https://javanxd.github.io` (and any custom Pages domain).
3. **Pages build**: Set `API_BASE` to `https://api.yaaw.de` in `scripts/build-pages.sh` (or a dedicated config).
4. **DNS**: Point `www` CNAME to GitHub Pages (`<user>.github.io`) or to Cloudflare → Pages. **Do not** point `www` at Plesk if the static site moved.
5. **Cloudflare** (if used): Full setup depends on whether origin is Plesk or GitHub; use **SSL/TLS Full (strict)**. Reconcile **Authenticated Origin Pulls**: they apply only to **your origin** (Plesk). GitHub Pages has its own edge cert; AOP between Cloudflare and GitHub is not the same as Cloudflare→Plesk. If API stays on Plesk behind Cloudflare, keep AOP on the **API** subdomain only.
6. **PWA**: `manifest.json` `scope` and `start_url` must match the **public** origin. After moving `www`, regenerate icons/start_url or ship a matching manifest from Pages. The **Android app** (`app/`) uses Capacitor with its own origin; update `app` API base if the API hostname changes.

### Option B — www stays on Plesk; Pages as mirror/preview

**Goal**: No DNS change; production remains Plesk; Pages is staging/demo.

1. Keep `www.yaaw.de` → Plesk (current).
2. Pages preview uses `API_BASE: https://www.yaaw.de` and `CORS_ALLOWED_ORIGINS` includes `https://javanxd.github.io`.
3. Deploy CORS + API files to Plesk whenever you change backend auth or endpoints.

This is the **recommended low-risk** path until you want Option A.

## Authenticated Origin Pulls (Cloudflare → Plesk)

If Cloudflare **Authenticated Origin Pulls** protects Plesk:

- Browsers and GitHub Pages **do not** use AOP; only Cloudflare edge → origin does.
- Split hosting: enable AOP on the **API** host that still hits Plesk, not on GitHub Pages.
- After DNS cutover, verify Cloudflare still connects to the correct origin (Plesk vs GitHub) per hostname.

## Checklist before relying on Pages in production

- [ ] Pages source = GitHub Actions; preview URL loads
- [ ] Plesk has `CORS_ALLOWED_ORIGINS` including `https://javanxd.github.io` (or your custom domain)
- [ ] Manual test: list + add product from Pages preview against live API
- [ ] Email links / `WATCHER_URI` still point at the canonical user-facing URL
- [ ] Decide PWA scope and Android app API endpoint for Option A vs B