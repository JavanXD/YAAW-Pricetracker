#!/usr/bin/env php
<?php
/**
 * Live PA-API price smoke test — run on the server after deploy.
 * Usage: php scripts/price-smoke.php [ASIN] [shop_region]
 * Example: php scripts/price-smoke.php B079QHMFWC de
 * Does not print secrets or raw credentials.
 */
declare(strict_types=1);

$root = dirname(__DIR__);
$asin = $argv[1] ?? 'B079QHMFWC';
$region = $argv[2] ?? 'de';

if (!is_readable($root . '/core/secrets.php')) {
    fwrite(STDERR, "Missing core/secrets.php on this host.\n");
    exit(2);
}

require_once $root . '/core/functions/getAmazonPrice.php';

$result = getAmazonPrice($region, $asin);
if ($result === false) {
    fwrite(STDERR, "getAmazonPrice failed — check error_log on the server.\n");
    exit(1);
}

echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
exit(0);