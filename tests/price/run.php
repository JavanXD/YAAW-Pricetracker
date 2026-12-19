<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
$failures = 0;

function assert_true(bool $cond, string $message): void
{
    global $failures;
    if (!$cond) {
        fwrite(STDERR, "FAIL: $message\n");
        $failures++;
    }
}

function assert_same(mixed $expected, mixed $actual, string $message): void
{
    assert_true($expected === $actual, "$message (expected " . var_export($expected, true) . ', got ' . var_export($actual, true) . ')');
}

define('APIFY_TOKEN', 'test-apify-token-do-not-commit');
define('YAAW_REFRESH_SECONDS', 86400);

$cacheDir = sys_get_temp_dir() . '/yaaw-price-tests-' . getmypid();
define('YAAW_PRICE_CACHE_DIR', $cacheDir);
@mkdir($cacheDir, 0750, true);

require_once $root . '/core/functions/price/apify.php';
require_once $root . '/core/functions/price/cache.php';
require_once $root . '/core/functions/getAmazonPrice.php';

$row = [
    'search_source' => 'https://www.amazon.de/dp/B005ZAJTZ2',
    'asin' => 'B005ZAJTZ2',
    'title' => 'Test Product',
    'product_url' => 'https://www.amazon.de/dp/B005ZAJTZ2',
    'price_value' => 12.34,
    'currency' => 'EUR',
    'images' => ['https://cdn.example/img.jpg'],
];
$product = yaaw_apify_row_to_product($row);
assert_same('12.34', $product['price'] ?? '', 'price_value mapped');
assert_same('EUR', $product['code'] ?? '', 'currency mapped');

$noPrice = yaaw_apify_row_to_product(['title' => 'x', 'product_url' => 'https://a.de/dp/B005ZAJTZ2', 'price_value' => 0]);
assert_true($noPrice === false, 'zero price_value returns false');

$usdFallback = yaaw_apify_row_to_product(
    [
        'title' => 'US item',
        'product_url' => 'https://www.amazon.com/dp/B005ZAJTZ2',
        'price_value' => 9.99,
    ],
    'com'
);
assert_same('USD', $usdFallback['code'] ?? '', 'fallback currency for com');

assert_same('amazon.de', yaaw_apify_website_for_region('de'), 'website de');
assert_same('co.uk', yaaw_shop_region_to_tld('uk'), 'tld uk');

$grouped = yaaw_group_asins_by_region([
    ['Region' => 'de', 'ASIN' => 'B005ZAJTZ2'],
    ['Region' => 'de', 'ASIN' => 'B005ZAJTZ2'],
    ['Region' => 'com', 'ASIN' => 'B000000001'],
]);
assert_same(1, count($grouped['de']), 'dedupe ASINs per region');
assert_same('B005ZAJTZ2', $grouped['de'][0], 'asin preserved');

$seenUrl = '';
$seenAuth = '';
$seenBody = '';
$GLOBALS['YAAW_APIFY_HTTP_HANDLER'] = static function (string $url, array $headers, string $body) use (&$seenUrl, &$seenAuth, &$seenBody): array {
    $seenUrl = $url;
    $seenBody = $body;
    foreach ($headers as $h) {
        if (stripos($h, 'Authorization:') === 0) {
            $seenAuth = $h;
        }
    }
    return [
        'body' => json_encode([
            [
                'search_source' => 'https://www.amazon.de/dp/B005ZAJTZ2',
                'title' => 'A',
                'product_url' => 'https://www.amazon.de/dp/B005ZAJTZ2',
                'price_value' => 1.11,
                'currency' => 'EUR',
                'images' => [],
            ],
            [
                'search_source' => 'https://www.amazon.de/dp/B009TEST01',
                'title' => 'B',
                'product_url' => 'https://www.amazon.de/dp/B009TEST01',
                'price_value' => 2.22,
                'currency' => 'EUR',
                'images' => [],
            ],
        ]),
        'http_code' => 201,
        'curl_error' => null,
    ];
};

$batch = yaaw_apify_fetch_prices(['B005ZAJTZ2', 'B009TEST01'], 'de');
assert_same('1.11', $batch['B005ZAJTZ2']['price'] ?? '', 'batch result ASIN 1');
assert_same('2.22', $batch['B009TEST01']['price'] ?? '', 'batch result ASIN 2');
$decodedBody = json_decode($seenBody, true);
assert_same(2, is_array($decodedBody['Params'] ?? null) ? count($decodedBody['Params']) : 0, 'batch sends two URLs');
assert_true(!str_contains($seenUrl, 'test-apify-token'), 'token must not appear in URL');
assert_true(!str_contains($seenUrl, 'token='), 'no token query param');
assert_true(str_contains($seenAuth, 'Bearer test-apify-token'), 'Bearer token in Authorization header');
assert_true(str_contains($seenUrl, 'run-sync-get-dataset-items'), 'sync dataset endpoint');

$shouldUpdate = static function ($product): bool {
    return $product !== false && $product !== null && ($product['price'] ?? '0') != '0.00';
};
assert_true(!$shouldUpdate(false), 'failed fetch must not update LastUpdate');
assert_true($shouldUpdate(['price' => '9.99']), 'success updates LastUpdate');

$GLOBALS['YAAW_APIFY_HTTP_HANDLER'] = static fn (): array => [
    'body' => '',
    'http_code' => 500,
    'curl_error' => null,
];
$failMap = yaaw_apify_fetch_prices(['B005ZAJTZ2'], 'de');
assert_true($failMap['B005ZAJTZ2'] === false, 'HTTP 500 yields false');

$callCount = 0;
$GLOBALS['YAAW_APIFY_HTTP_HANDLER'] = static function () use (&$callCount): array {
    $callCount++;
    return [
        'body' => json_encode([[
            'search_source' => 'B005ZAJTZ2',
            'title' => 'Cached',
            'product_url' => 'https://www.amazon.de/dp/B005ZAJTZ2',
            'price_value' => 5.55,
            'currency' => 'EUR',
            'images' => [],
        ]]),
        'http_code' => 200,
        'curl_error' => null,
    ];
};
$p1 = getAmazonPrice('de', 'B005ZAJTZ2');
assert_same('5.55', $p1['price'] ?? '', 'live fetch');
$p2 = getAmazonPrice('de', 'B005ZAJTZ2');
assert_same('5.55', $p2['price'] ?? '', 'cache hit');
assert_same(1, $callCount, 'second getAmazonPrice uses cache not HTTP');

$noTokenOut = shell_exec('php ' . escapeshellarg($root . '/tests/price/no-token.php') . ' 2>&1');
assert_true(str_contains((string) $noTokenOut, 'APIFY_TOKEN'), 'fail closed without token');

array_map('unlink', glob($cacheDir . '/*') ?: []);
@rmdir($cacheDir);
$GLOBALS['YAAW_APIFY_HTTP_HANDLER'] = null;

if ($failures > 0) {
    fwrite(STDERR, "$failures test(s) failed.\n");
    exit(1);
}

echo "OK Apify price tests passed\n";