<?php

require_once dirname(__DIR__, 2) . '/yaaw-config.php';

function yaaw_price_cache_dir(): string
{
    if (defined('YAAW_PRICE_CACHE_DIR') && YAAW_PRICE_CACHE_DIR !== '') {
        return YAAW_PRICE_CACHE_DIR;
    }

    return dirname(__DIR__, 3) . '/data/price-cache';
}

function yaaw_price_cache_path(string $region, string $asin): string
{
    $safeRegion = preg_replace('/[^a-z0-9]/i', '', $region);
    $safeAsin = preg_replace('/[^A-Z0-9]/i', '', $asin);

    return yaaw_price_cache_dir() . '/' . strtolower($safeRegion) . '_' . strtoupper($safeAsin) . '.json';
}

/**
 * @return array{code: string, price: string, image: string, url: string, title: string}|null
 */
function yaaw_price_cache_get(string $region, string $asin): ?array
{
    $path = yaaw_price_cache_path($region, $asin);
    if (!is_readable($path)) {
        return null;
    }
    $raw = file_get_contents($path);
    if ($raw === false) {
        return null;
    }
    try {
        $payload = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        return null;
    }
    if (!is_array($payload) || !isset($payload['saved_at'], $payload['product'])) {
        return null;
    }
    if (time() - (int) $payload['saved_at'] > YAAW_REFRESH_SECONDS) {
        return null;
    }
    $product = $payload['product'];
    if (!is_array($product) || !isset($product['price'])) {
        return null;
    }

    return $product;
}

/**
 * @param array{code: string, price: string, image: string, url: string, title: string} $product
 */
function yaaw_price_cache_set(string $region, string $asin, array $product): void
{
    $dir = yaaw_price_cache_dir();
    if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
        error_log('YAAW cache: cannot create directory');

        return;
    }
    $payload = json_encode([
        'saved_at' => time(),
        'product' => $product,
    ], JSON_THROW_ON_ERROR);
    $path = yaaw_price_cache_path($region, $asin);
    if (@file_put_contents($path, $payload, LOCK_EX) === false) {
        error_log('YAAW cache: write failed');
    }
}