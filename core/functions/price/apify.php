<?php

/**
 * Apify actor delicious_zebu/amazon-product-details-scraper — price source for YAAW.
 */

require_once dirname(__DIR__) . '/validation.php';

if (!defined('APIFY_TOKEN') && file_exists(dirname(__DIR__, 2) . '/secrets.php')) {
    require_once dirname(__DIR__, 2) . '/secrets.php';
}

/** @var null|callable(string,list<string>,string): array{body: string, http_code: int, curl_error: ?string} */
$GLOBALS['YAAW_APIFY_HTTP_HANDLER'] = $GLOBALS['YAAW_APIFY_HTTP_HANDLER'] ?? null;

function yaaw_apify_default_actor_id(): string
{
    return 'delicious_zebu~amazon-product-details-scraper';
}

function yaaw_apify_actor_id(): string
{
    if (defined('APIFY_ACTOR') && APIFY_ACTOR !== '') {
        return str_replace('/', '~', APIFY_ACTOR);
    }

    return yaaw_apify_default_actor_id();
}

function yaaw_shop_region_to_tld(string $region): string
{
    $region = yaaw_normalize_shop_region($region);
    $map = [
        'de' => 'de',
        'com' => 'com',
        'uk' => 'co.uk',
        'fr' => 'fr',
        'it' => 'it',
        'es' => 'es',
    ];

    return $map[$region] ?? 'de';
}

function yaaw_apify_website_for_region(string $region): string
{
    return 'amazon.' . yaaw_shop_region_to_tld($region);
}

/**
 * @param list<string> $asins
 * @return list<string>
 */
function yaaw_apify_params_from_asins(array $asins, string $region): array
{
    $tld = yaaw_shop_region_to_tld($region);
    $params = [];
    foreach ($asins as $asin) {
        $asin = strtoupper(trim($asin));
        if (strlen($asin) !== 10) {
            continue;
        }
        $params[] = "https://www.amazon.$tld/dp/$asin";
    }

    return $params;
}

function yaaw_apify_extract_asin_from_source(string $source): ?string
{
    $source = trim($source);
    if (preg_match('#/([A-Z0-9]{10})(?:[/?]|$)#i', $source, $m)) {
        return strtoupper($m[1]);
    }
    if (preg_match('/^[A-Z0-9]{10}$/i', $source)) {
        return strtoupper($source);
    }

    return null;
}

/**
 * @return array{code: string, price: string, image: string, url: string, title: string}|false
 */
function yaaw_apify_row_to_product(array $row): array|false
{
    $priceValue = $row['price_value'] ?? null;
    if ($priceValue === null || $priceValue === '') {
        return false;
    }
    $amount = (float) $priceValue;
    if ($amount <= 0.0) {
        return false;
    }

    $title = $row['title'] ?? '';
    $url = $row['product_url'] ?? '';
    if (!is_string($title) || $title === '' || !is_string($url) || $url === '') {
        return false;
    }

    $currency = $row['currency'] ?? 'EUR';
    if (!is_string($currency) || $currency === '') {
        $currency = 'EUR';
    }

    $image = '';
    $images = $row['images'] ?? [];
    if (is_array($images) && isset($images[0]) && is_string($images[0])) {
        $image = $images[0];
    }

    return [
        'code' => htmlspecialchars($currency, ENT_QUOTES, 'UTF-8'),
        'price' => number_format($amount, 2, '.', ''),
        'image' => htmlspecialchars($image, ENT_QUOTES, 'UTF-8'),
        'url' => htmlspecialchars($url, ENT_QUOTES, 'UTF-8'),
        'title' => htmlspecialchars($title, ENT_QUOTES, 'UTF-8'),
    ];
}

/**
 * @param list<string> $asins 10-character ASINs
 * @return array<string, array{code: string, price: string, image: string, url: string, title: string}|false> keyed by uppercase ASIN
 */
function yaaw_apify_fetch_prices(array $asins, string $region): array
{
    $normalized = [];
    foreach ($asins as $asin) {
        $a = strtoupper(trim($asin));
        if (strlen($a) === 10) {
            $normalized[$a] = true;
        }
    }
    $asinList = array_keys($normalized);
    $result = array_fill_keys($asinList, false);

    if ($asinList === []) {
        return $result;
    }

    if (!defined('APIFY_TOKEN') || APIFY_TOKEN === '') {
        error_log('YAAW Apify: APIFY_TOKEN is not configured in core/secrets.php — price fetch disabled');

        return $result;
    }

    $params = yaaw_apify_params_from_asins($asinList, $region);
    if ($params === []) {
        return $result;
    }

    $input = [
        'Params' => $params,
        'website' => yaaw_apify_website_for_region($region),
    ];
    try {
        $body = json_encode($input, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        error_log('YAAW Apify: failed to encode actor input');

        return $result;
    }

    $actorId = rawurlencode(yaaw_apify_actor_id());
    $url = "https://api.apify.com/v2/acts/$actorId/run-sync-get-dataset-items";
    $headers = [
        'Content-Type: application/json',
        'Authorization: Bearer ' . APIFY_TOKEN,
    ];

    $handler = $GLOBALS['YAAW_APIFY_HTTP_HANDLER'];
    if (is_callable($handler)) {
        $http = $handler($url, $headers, $body);
    } else {
        $http = yaaw_apify_http_post($url, $headers, $body);
    }

    if ($http['curl_error'] !== null) {
        error_log('YAAW Apify: HTTP error: ' . $http['curl_error']);

        return $result;
    }
    if ($http['http_code'] < 200 || $http['http_code'] >= 300) {
        error_log('YAAW Apify: HTTP status ' . $http['http_code']);

        return $result;
    }

    try {
        $dataset = json_decode($http['body'], true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        error_log('YAAW Apify: invalid JSON response');

        return $result;
    }

    if (!is_array($dataset)) {
        return $result;
    }

    foreach ($dataset as $row) {
        if (!is_array($row)) {
            continue;
        }
        $source = (string) ($row['search_source'] ?? $row['asin'] ?? '');
        $key = yaaw_apify_extract_asin_from_source($source);
        if ($key === null || !array_key_exists($key, $result)) {
            continue;
        }
        $product = yaaw_apify_row_to_product($row);
        if ($product !== false) {
            $result[$key] = $product;
        }
    }

    return $result;
}

/**
 * @param list<string> $headers
 * @return array{body: string, http_code: int, curl_error: ?string}
 */
function yaaw_apify_http_post(string $url, array $headers, string $body): array
{
    if (!function_exists('curl_init')) {
        return ['body' => '', 'http_code' => 0, 'curl_error' => 'curl extension missing'];
    }

    $curl = curl_init($url);
    curl_setopt($curl, CURLOPT_HTTPHEADER, $headers);
    curl_setopt($curl, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($curl, CURLOPT_POST, true);
    curl_setopt($curl, CURLOPT_POSTFIELDS, $body);
    curl_setopt($curl, CURLOPT_SSL_VERIFYHOST, 2);
    curl_setopt($curl, CURLOPT_SSL_VERIFYPEER, true);
    curl_setopt($curl, CURLOPT_CONNECTTIMEOUT, 15);
    curl_setopt($curl, CURLOPT_TIMEOUT, 120);

    $responseBody = curl_exec($curl);
    $curlError = curl_errno($curl) ? curl_error($curl) : null;
    $httpCode = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
    curl_close($curl);

    return [
        'body' => is_string($responseBody) ? $responseBody : '',
        'http_code' => $httpCode,
        'curl_error' => $curlError,
    ];
}

/**
 * Group rows for autoload batching: region => list of uppercase ASINs.
 *
 * @param list<array<string, mixed>> $rows
 * @return array<string, list<string>>
 */
function yaaw_group_asins_by_region(array $rows): array
{
    $groups = [];
    foreach ($rows as $row) {
        $region = (string) ($row['Region'] ?? 'de');
        $asin = strtoupper(trim((string) ($row['ASIN'] ?? '')));
        if (strlen($asin) !== 10) {
            continue;
        }
        $groups[$region][$asin] = true;
    }
    $out = [];
    foreach ($groups as $region => $set) {
        $out[$region] = array_keys($set);
    }

    return $out;
}