<?php

declare(strict_types=1);

error_reporting(E_ALL);
ini_set('display_errors', '1');

$root = dirname(__DIR__);

if (!defined('APIFY_TOKEN')) {
    define('APIFY_TOKEN', 'test-apify-token');
}
if (!defined('ASSOCIATE_TAG')) {
    define('ASSOCIATE_TAG', 'yaaw-21');
}
if (!defined('CORS')) {
    define('CORS', 'https://www.yaaw.de');
}
if (!defined('WATCHER_URI')) {
    define('WATCHER_URI', 'https://www.yaaw.de');
}
if (!defined('ADMIN_PASSWORD')) {
    define('ADMIN_PASSWORD', 'test-admin-secret');
}
if (!defined('YAAW_REFRESH_SECONDS')) {
    define('YAAW_REFRESH_SECONDS', 86400);
}
if (!defined('YAAW_PRICE_CACHE_DIR')) {
    $sessionFile = sys_get_temp_dir() . '/yaaw-phpunit-cache-session-id';
    if (!is_readable($sessionFile)) {
        file_put_contents($sessionFile, bin2hex(random_bytes(8)));
    }
    $session = trim((string) file_get_contents($sessionFile));
    // Shared across subprocess control harness invocations (same PHPUnit run).
    define('YAAW_PRICE_CACHE_DIR', sys_get_temp_dir() . '/yaaw-phpunit-cache-' . $session);
}

require_once $root . '/vendor/autoload.php';