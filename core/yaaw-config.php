<?php

/**
 * Non-secret defaults (override via core/secrets.php or env).
 * CORS allow-list: CORS_ALLOWED_ORIGINS (comma-separated Origin headers, no paths).
 */

/** Seconds between product price refreshes (Apify batch / file cache TTL). */
if (!defined('YAAW_REFRESH_SECONDS')) {
    define('YAAW_REFRESH_SECONDS', 86400);
}