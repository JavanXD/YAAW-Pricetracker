#!/usr/bin/env php
<?php
/**
 * Live Apify price smoke test — run on the server when APIFY_TOKEN is set.
 *
 * Usage:
 *   php scripts/price-smoke.php B079QHMFWC de
 *   php scripts/price-smoke.php --url https://www.amazon.com/dp/B005ZAJTZ2
 *   php scripts/price-smoke.php --suite
 */
declare(strict_types=1);

$root = dirname(__DIR__);
if (!is_readable($root . '/core/secrets.php')) {
    fwrite(STDERR, "Missing core/secrets.php on this host.\n");
    exit(2);
}

require_once $root . '/core/functions/getAmazonASIN.php';
require_once $root . '/core/functions/getAmazonRegion.php';
require_once $root . '/core/functions/validation.php';
require_once $root . '/core/functions/getAmazonPrice.php';

/** @return list<array{asin: string, region: string, label: string}> */
function yaaw_price_smoke_default_suite(): array
{
    return [
        ['label' => 'amazon.de EUR', 'asin' => 'B079QHMFWC', 'region' => 'de'],
        ['label' => 'amazon.com USD', 'asin' => 'B005ZAJTZ2', 'region' => 'com'],
        ['label' => 'amazon.co.uk GBP', 'asin' => 'B00GIYGF12', 'region' => 'uk'],
    ];
}

$argv = $argv ?? [];
array_shift($argv);

$cases = [];
if ($argv !== [] && $argv[0] === '--suite') {
    $cases = yaaw_price_smoke_default_suite();
} elseif ($argv !== [] && $argv[0] === '--url' && isset($argv[1])) {
    $url = yaaw_validate_amazon_product_url($argv[1]);
    if ($url === null) {
        fwrite(STDERR, "Invalid or disallowed Amazon URL.\n");
        exit(2);
    }
    $asin = yaaw_normalize_asin(is_string(getAmazonASIN($url)) ? getAmazonASIN($url) : null);
    if ($asin === null) {
        fwrite(STDERR, "Could not extract ASIN from URL.\n");
        exit(2);
    }
    $region = yaaw_normalize_shop_region(getAmazonRegion($url));
    $cases[] = ['label' => $url, 'asin' => $asin, 'region' => $region];
} elseif (count($argv) >= 1) {
    $asin = yaaw_normalize_asin($argv[0]) ?? $argv[0];
    $region = yaaw_normalize_shop_region($argv[1] ?? 'de');
    $cases[] = ['label' => $asin . ' @ ' . $region, 'asin' => $asin, 'region' => $region];
} else {
    $cases = [yaaw_price_smoke_default_suite()[0]];
}

$exit = 0;
foreach ($cases as $case) {
    $result = getAmazonPrice($case['region'], $case['asin']);
    if ($result === false) {
        fwrite(STDERR, "FAIL [{$case['label']}]: getAmazonPrice failed — see error_log.\n");
        $exit = 1;
        continue;
    }
    $payload = [
        'label' => $case['label'],
        'region' => $case['region'],
        'asin' => $case['asin'],
        'expected_currency' => yaaw_region_default_currency($case['region']),
        'result' => $result,
    ];
    echo json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
}

exit($exit);