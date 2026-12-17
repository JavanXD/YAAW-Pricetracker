#!/usr/bin/env php
<?php

declare(strict_types=1);

/**
 * CLI harness for control endpoint tests (fresh PHP process per invocation).
 *
 * Usage: php tests/Support/run-control.php <script.php> '<json-server>' '<json-body>'
 */

if ($argc < 4) {
    fwrite(STDERR, "usage: run-control.php <control.php> <server-json> <body-json>\n");
    exit(2);
}

$root = dirname(__DIR__, 2);
require_once $root . '/tests/bootstrap.php';
require_once $root . '/core/functions/requestEmail.php';
putenv('YAAW_TEST=1');
ini_set('display_errors', '0');
error_reporting(E_ALL);
$_SERVER = json_decode($argv[2], true, 512, JSON_THROW_ON_ERROR);
$body = json_decode($argv[3], true, 512, JSON_THROW_ON_ERROR);
$GLOBALS['YAAW_TEST_JSON_BODY'] = $body;

if (getenv('YAAW_TEST_APIFY') === 'fail') {
    $GLOBALS['YAAW_APIFY_HTTP_HANDLER'] = static fn (): array => [
        'body' => '',
        'http_code' => 503,
        'curl_error' => null,
    ];
}
if (getenv('YAAW_TEST_APIFY') === 'success') {
    $GLOBALS['YAAW_APIFY_HTTP_HANDLER'] = static function (): array {
        $product = $GLOBALS['YAAW_TEST_APIFY_PRODUCT'] ?? [
            'code' => 'EUR',
            'price' => '29.99',
            'image' => '',
            'url' => 'https://www.amazon.de/dp/B079QHMFWC/',
            'title' => 'Test',
        ];
        $asin = 'B079QHMFWC';
        $payload = json_encode([[
            'search_source' => "https://www.amazon.de/dp/$asin",
            'title' => $product['title'],
            'product_url' => $product['url'],
            'price_value' => (float) $product['price'],
            'currency' => 'EUR',
            'images' => [],
        ]], JSON_THROW_ON_ERROR);

        return ['body' => $payload, 'http_code' => 200, 'curl_error' => null];
    };
}

$script = $argv[1];
$path = $root . '/core/control/' . basename($script);
if (!is_file($path)) {
    fwrite(STDERR, "missing control script: $path\n");
    exit(2);
}

chdir(dirname($path));

ob_start();
$exitCode = 0;
try {
    require $path;
} catch (Throwable $e) {
    ob_end_clean();
    fwrite(STDERR, $e->getMessage());
    exit(1);
}
$responseBody = ob_get_clean();

require_once $root . '/core/functions/cors.php';
$headers = getenv('YAAW_TEST') === '1' ? yaaw_cors_test_headers() : headers_list();
$payload = [
    'headers' => $headers,
    'body' => $responseBody,
    'http_code' => http_response_code() ?: 200,
];
echo json_encode($payload, JSON_THROW_ON_ERROR);