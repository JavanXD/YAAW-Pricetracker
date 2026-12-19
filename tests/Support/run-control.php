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
$GLOBALS['YAAW_TEST_HEADERS'] = [];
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

$emitPayload = static function (string $responseBody) use ($root): void {
    if ($GLOBALS['YAAW_RUN_CONTROL_EMITTED'] ?? false) {
        return;
    }
    $GLOBALS['YAAW_RUN_CONTROL_EMITTED'] = true;
    $code = isset($GLOBALS['YAAW_TEST_HTTP_CODE']) ? (int) $GLOBALS['YAAW_TEST_HTTP_CODE'] : http_response_code();
    if ($code === false || $code === 0) {
        $code = 200;
    }
    $payload = [
        'headers' => $GLOBALS['YAAW_TEST_HEADERS'] ?? [],
        'body' => $responseBody,
        'http_code' => $code,
    ];
    echo json_encode($payload, JSON_THROW_ON_ERROR);
};

$script = $argv[1];
$path = $root . '/core/control/' . basename($script);
if (!is_file($path)) {
    fwrite(STDERR, "missing control script: $path\n");
    exit(2);
}

chdir(dirname($path));

ob_start();
register_shutdown_function(static function () use ($emitPayload): void {
    if ($GLOBALS['YAAW_RUN_CONTROL_EMITTED'] ?? false) {
        return;
    }
    $responseBody = '';
    while (ob_get_level() > 0) {
        $responseBody .= (string) ob_get_contents();
        ob_end_clean();
    }
    $emitPayload($responseBody);
});

try {
    require $path;
} catch (Throwable $e) {
    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    fwrite(STDERR, $e->getMessage());
    exit(1);
}

$responseBody = ob_get_clean();
$emitPayload($responseBody);