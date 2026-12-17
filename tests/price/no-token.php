<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
require_once $root . '/core/functions/price/apify.php';

$map = yaaw_apify_fetch_prices(['B005ZAJTZ2'], 'de');
if ($map['B005ZAJTZ2'] !== false) {
    fwrite(STDERR, "expected false without token\n");
    exit(1);
}
exit(0);