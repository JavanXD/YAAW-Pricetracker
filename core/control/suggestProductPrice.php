<?php

declare(strict_types=1);

require_once '../mysql.php';
require_once '../functions/cors.php';
require_once '../functions/validation.php';
require_once '../functions/getAmazonASIN.php';
require_once '../functions/getAmazonRegion.php';
require_once '../functions/getAmazonPrice.php';
require_once '../functions/priceAlarm.php';
require_once '../functions/price/cache.php';
require_once '../functions/autoloadBatch.php';
require_once '../functions/requestEmail.php';
require_once '../functions/apiGuard.php';

if (yaaw_api_json_endpoint_bootstrap()) {
    return;
}
yaaw_api_require_post();

$body = yaaw_read_json_body();

$productUrl = $body['product_url'] ?? null;
if (!is_string($productUrl) || trim($productUrl) === '') {
    echo json_encode(['ok' => false, 'code' => 'invalid_input', 'error' => 'Keine Produkt-URL.']);
    exit;
}

$validatedUrl = yaaw_validate_amazon_product_url($productUrl);
if ($validatedUrl === null) {
    echo json_encode(['ok' => false, 'code' => 'invalid_asin', 'error' => 'Keine ASIN in der URL erkannt.']);
    exit;
}

$rawAsin = getAmazonASIN($validatedUrl);
$region = yaaw_normalize_shop_region(getAmazonRegion($validatedUrl));
$asin = yaaw_normalize_asin(is_string($rawAsin) ? $rawAsin : null);

if ($asin === null) {
    echo json_encode(['ok' => false, 'code' => 'invalid_asin', 'error' => 'Keine ASIN in der URL erkannt.']);
    exit;
}

$cachedBefore = yaaw_price_cache_get($region, $asin) !== null;
$product = getAmazonPrice($region, $asin);

if (!yaaw_product_fetch_succeeded($product)) {
    echo json_encode([
        'ok' => false,
        'code' => 'no_price',
        'error' => 'Aktueller Preis noch nicht verfügbar. Du kannst das Produkt trotzdem speichern.',
    ]);
    exit;
}

$current = (float) $product['price'];
$suggested = yaaw_suggest_price_alarm_from_current($current);

echo json_encode([
    'ok' => true,
    'asin' => $asin,
    'region' => $region,
    'current_price' => $product['price'],
    'currency' => $product['code'] ?? 'EUR',
    'suggested_alarm' => (string) $suggested,
    'title' => html_entity_decode($product['title'], ENT_QUOTES, 'UTF-8'),
    'cached' => $cachedBefore,
], JSON_THROW_ON_ERROR);