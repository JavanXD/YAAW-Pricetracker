<?php

if (!defined('ASSOCIATE_TAG') && file_exists(__DIR__ . '/../secrets.php')) {
    require_once __DIR__ . '/../secrets.php';
}
require_once __DIR__ . '/price/apify.php';
require_once __DIR__ . '/price/cache.php';

/**
 * Fetch product price/title for an Amazon ASIN (Apify-backed).
 *
 * @param string $region Shop region code (e.g. "de", "com") as stored in Products.Region
 * @param string $asin   10-character ASIN
 * @return array{code: string, price: string, image: string, url: string, title: string}|false
 */
function getAmazonPrice(string $region, string $asin): array|false
{
    $asin = strtoupper(trim($asin));
    if (strlen($asin) !== 10) {
        error_log('YAAW getAmazonPrice: invalid ASIN length');

        return false;
    }

    $cached = yaaw_price_cache_get($region, $asin);
    if ($cached !== null) {
        return $cached;
    }

    $map = yaaw_apify_fetch_prices([$asin], $region);
    $product = $map[$asin] ?? false;
    if ($product !== false) {
        yaaw_price_cache_set($region, $asin, $product);
    }

    return $product;
}

/**
 * Batch fetch for autoload — populates file cache for successful items.
 *
 * @param list<string> $asins
 * @return array<string, array{code: string, price: string, image: string, url: string, title: string}|false>
 */
function yaaw_fetch_prices_for_region(string $region, array $asins): array
{
    $map = yaaw_apify_fetch_prices($asins, $region);
    foreach ($map as $asin => $product) {
        if ($product !== false) {
            yaaw_price_cache_set($region, $asin, $product);
        }
    }

    return $map;
}