<?php

if (!defined('ASSOCIATE_TAG')) {
    require_once __DIR__ . '/../secrets.php';
}
require_once __DIR__ . '/paapi5/Client.php';
require_once __DIR__ . '/paapi5/Parser.php';

/**
 * Fetch product price/title for an Amazon ASIN.
 *
 * @param string $region Shop region code (e.g. "de", "com") as stored in Products.Region
 * @param string $asin   10-character ASIN
 * @return array{code: string, price: string, image: string, url: string, title: string}|false
 */
function getAmazonPrice(string $region, string $asin): array|false
{
    $asin = trim($asin);
    if (strlen($asin) !== 10) {
        error_log('YAAW getAmazonPrice: invalid ASIN length');

        return false;
    }

    $client = new YaawPaapi5Client();
    $response = $client->getItems($region, [$asin]);
    if ($response === false) {
        return false;
    }

    if (isset($response['Errors']) && is_array($response['Errors']) && $response['Errors'] !== []) {
        return false;
    }

    $items = $response['ItemsResult']['Items'] ?? null;
    if (!is_array($items) || $items === []) {
        return false;
    }

    $first = $items[0];
    if (!is_array($first)) {
        return false;
    }

    return yaaw_paapi5_item_to_product($first);
}

/**
 * Raw PA-API 5 GetItems payload (for debugging/scripts). Prefer getAmazonPrice() in app code.
 *
 * @return array<string, mixed>|false
 */
function getAmazonProductDetails(string $asin, string $shopRegion = 'de'): array|false
{
    $client = new YaawPaapi5Client();

    return $client->getItems($shopRegion, [$asin]);
}