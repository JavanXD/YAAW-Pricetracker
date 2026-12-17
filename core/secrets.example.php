<?php
/**
 * Copy to core/secrets.php (gitignored) and fill in real values.
 * Never commit secrets.php.
 *
 * Environment override: each key can be set via getenv('KEY') or getenv('YAAW_KEY')
 * (env wins over defines below). Application code should use yaaw_secret() / yaaw_config().
 */

// Amazon Associates (links in emails; price data via Apify below)
define('ASSOCIATE_TAG', 'yaaw-21');

// Apify — delicious_zebu/amazon-product-details-scraper (free tier; token from Apify Console)
define('APIFY_TOKEN', 'APIFY_TOKEN');
// Optional; default delicious_zebu~amazon-product-details-scraper
// define('APIFY_ACTOR', 'delicious_zebu~amazon-product-details-scraper');

// Optional price file cache directory (outside httpdocs). Default: {repo}/data/price-cache
// define('YAAW_PRICE_CACHE_DIR', '/var/lib/yaaw/price-cache');

// MySQL (least privilege: app user with no SUPER, only yaaw schema)
define('DB_HOST', 'localhost');
define('DB_USER', 'DB_USER');
define('DB_PASSWORD', 'DB_PASSWORD');
define('DB_DATABASE', 'DB_DATABASE');

// Application
define('CORS', 'https://www.yaaw.de');
// Comma-separated browser Origin values allowed for cross-origin API (GitHub Pages preview + future custom domain).
define('CORS_ALLOWED_ORIGINS', 'https://www.yaaw.de,https://javanxd.github.io');
define('WATCHER_URI', 'https://www.yaaw.de');

// Cron/autoload secret — X-Yaaw-Admin header only (see hardening/cron/yaaw-autoload.sh). Rotate after removing ?admin= from old logs.
define('ADMIN_PASSWORD', 'CHANGE_ME_LONG_RANDOM');