<?php

declare(strict_types=1);

require_once '../mysql.php';
require_once '../functions/cors.php';
require_once '../functions/validation.php';
require_once '../functions/getAmazonASIN.php';
require_once '../functions/getAmazonRegion.php';
require_once '../functions/getAmazonPrice.php';
require_once '../functions/price/cache.php';
require_once '../functions/autoloadBatch.php';
require_once '../functions/requestEmail.php';
require_once '../functions/apiGuard.php';
require_once '../functions/apiErrors.php';

if (yaaw_api_json_endpoint_bootstrap()) {
    return;
}
yaaw_api_require_post();

$body = yaaw_read_json_body();

$productUrl = $body['product_url'] ?? null;
if (!is_string($productUrl) || trim($productUrl) === '') {
    echo json_encode([
        'ok' => false,
        'code' => 'missing_product_url',
        'error' => yaaw_api_message('missing_product_url'),
    ]);
    exit;
}

$productUrl = yaaw_normalize_user_product_url($productUrl);
$validatedUrl = yaaw_validate_amazon_product_url($productUrl);
if ($validatedUrl === null) {
    echo json_encode([
        'ok' => false,
        'code' => 'no_asin_in_url',
        'error' => yaaw_api_message('no_asin_in_url'),
    ]);
    exit;
}

$rawAsin = getAmazonASIN($validatedUrl);
$region = yaaw_normalize_shop_region(getAmazonRegion($validatedUrl));
$asin = yaaw_normalize_asin(is_string($rawAsin) ? $rawAsin : null);

if ($asin === null) {
    echo json_encode([
        'ok' => false,
        'code' => 'no_asin_in_url',
        'error' => yaaw_api_message('no_asin_in_url'),
    ]);
    exit;
}

$cachedBefore = yaaw_price_cache_get($region, $asin) !== null;
$product = getAmazonPrice($region, $asin);

if (!yaaw_product_fetch_succeeded($product)) {
    echo json_encode([
        'ok' => false,
        'code' => 'no_price',
        'error' => yaaw_api_message('no_price'),
    ]);
    exit;
}

echo json_encode([
    'ok' => true,
    'current_price' => $product['price'],
    'currency' => $product['code'] ?? 'EUR',
    'cached' => $cachedBefore,
], JSON_THROW_ON_ERROR);