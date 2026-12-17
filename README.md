
# YAAW.de -  Yet Another Pricetracker for Amazon
YAAW.de is a price monitoring service for Amazon products that informs you about positive price changes of your desired products.

![YAAW-LOGO](assets/img/AmazonWatcher3.png)

## Usage
- For the registration only the **E-Mail-address** is needed.
- Amazon products can then be saved with the indication of their **URL**.
- Another input field allows you to enter a specific **desired price**, or a **upper price limit** for the product. 
- If the price falls below this value, a **notification** is automatically sent to the corresponding e-mail.
- A list of the monitored products allows a quick overview of the **price history**. 

## Try it live
* Try it [LIVE](https://www.yaaw.de/).
* See also our [Android-App](https://play.google.com/store/apps/details?id=de.javan.yaaw).

```
 __     __                       __          __
 \ \   / /     /\         /\     \ \        / /
  \ \_/ /     /  \       /  \     \ \  /\  / / 
   \   /     / /\ \     / /\ \     \ \/  \/ /  
    | |     / ____ \   / ____ \     \  /\  /   
    |_|    /_/    \_\ /_/    \_\     \/  \/     
    
```

## Used technologies
* PHP used for back-end
* MySql used for database
* jQuery 4, Bootstrap 5, Fontawesome for front-end (vendored under `assets/`)
* Static frontend preview on [GitHub Pages](https://javanxd.github.io/YAAW-Pricetracker/) (API on www.yaaw.de); see `docs/HOSTING.md`

## Contribute
I'm happy about pull requests. I do not actively develop the project because it already meets the basic requirements for a price guard. However, I would be happy about an internationalization. Translations would have to be added. Currently YAAW.de is mostly for the Amazon.de market with german messages.
### Roadmap (To-Dos)
* Multilanguage support 

## Self-hosting

YAAW no longer uses Amazon PA-API. Prices come from an [Apify](https://apify.com/) actor (`delicious_zebu/amazon-product-details-scraper`). A free Apify plan is enough for light personal use; create a token in the Apify Console.

1. **PHP 8.3+** with extensions `curl`, `mysqli`, and outbound HTTPS (TLS verification enabled).
2. **MySQL / MariaDB**: import `docs/Database/yaaw.sql` into a new database.
3. **Secrets**: copy `core/secrets.example.php` (or `core/secrets.php.example`) to `core/secrets.php` and set:
   - `APIFY_TOKEN` — required for live prices (without it, products still save with “price pending” and the cron job retries).
   - `DB_*`, `CORS`, `WATCHER_URI`, `ASSOCIATE_TAG` (Amazon affiliate tag for links in emails), `ADMIN_PASSWORD` (for the cron/autoload header).
4. **Price cache (optional)**: by default caches under `data/price-cache` in the repo; on production set `YAAW_PRICE_CACHE_DIR` in `secrets.php` to a path outside the web root.
5. **Cron** (hourly recommended): prefer the PHP CLI runner (locking, no HTTP admin secret):
   ```
   0 * * * * /opt/yaaw/YAAW-Pricetracker/bin/yaaw-cron --verbose >> /var/log/yaaw-cron.log 2>&1
   ```
   See `docs/CRON.md`. HTTP `autoload.php` + `yaaw-autoload.sh` remain for legacy installs.
6. **Front-end**: static HTML/JS is served from the repository root; API lives under `core/control/`. No hard-coded production URL is required in `assets/js/app.js` when hosted at your site root.

Hardening for production: `SECURITY-HARDENING.md` and `hardening/plesk/APPLY.md`.

Tests and CI: `TESTING.md`.