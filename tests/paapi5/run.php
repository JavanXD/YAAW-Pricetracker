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

// --- SigV4 signing key (AWS documentation test vector) ---
require_once $root . '/core/functions/paapi5/Signer.php';

$key = 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';
$signingKey = yaaw_paapi5_get_signature_key($key, '20120215', 'us-east-1', 'iam');
assert_same(
    '004aa806e13dae88b9032d9261bcb04c67d023afadd221e6b0d206e1760e0b5e',
    bin2hex($signingKey),
    'SigV4 derive signing key (AWS example secret, 20120215, us-east-1, iam)'
);

$headers = yaaw_paapi5_signed_headers(
    'webservices.amazon.de',
    'POST',
    '/paapi5/getitems',
    '{"ItemIds":["B000000000"],"Resources":["ItemInfo.Title"],"Marketplace":"www.amazon.de","PartnerType":"Associates","PartnerTag":"tag-21"}',
    'ProductAdvertisingAPI',
    'eu-west-1',
    'AKIAIOSFODNN7EXAMPLE',
    'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
    '20200615T120000Z',
    '20200615'
);
assert_true(
    is_array($headers) && str_contains($headers[4] ?? '', 'Signature='),
    'Signed headers include Authorization Signature'
);

// --- Parser ---
require_once $root . '/core/functions/paapi5/Parser.php';

$successItem = [
    'DetailPageURL' => 'https://www.amazon.de/dp/B079QHMFWC',
    'ItemInfo' => ['Title' => ['DisplayValue' => 'Fire TV Stick']],
    'Images' => ['Primary' => ['Large' => ['URL' => 'https://m.media-amazon.com/images/I/example.jpg']]],
    'OffersV2' => ['Listings' => [['Price' => ['Money' => ['Amount' => 49.99, 'Currency' => 'EUR']]]]],
];
$product = yaaw_paapi5_item_to_product($successItem);
assert_true(is_array($product), 'parse OffersV2 success');
assert_same('49.99', $product['price'] ?? '', 'OffersV2 price amount');
assert_same('EUR', $product['code'] ?? '', 'OffersV2 currency');

$legacyItem = $successItem;
unset($legacyItem['OffersV2']);
$legacyItem['Offers'] = ['Listings' => [['Price' => ['Amount' => 12.5, 'Currency' => 'EUR']]]];
$legacyProduct = yaaw_paapi5_item_to_product($legacyItem);
assert_same('12.50', $legacyProduct['price'] ?? '', 'fallback Offers.Listings price');

$noOffer = [
    'DetailPageURL' => 'https://www.amazon.de/dp/B000000000',
    'ItemInfo' => ['Title' => ['DisplayValue' => 'No stock']],
];
assert_true(yaaw_paapi5_item_to_product($noOffer) === false, 'no offer returns false');

// --- Client + getAmazonPrice with HTTP mock ---
if (!defined('AWS_PUBLIC_KEY')) {
    define('AWS_PUBLIC_KEY', 'AKIAIOSFODNN7EXAMPLE');
    define('AWS_PRIVATE_KEY', 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY');
    define('ASSOCIATE_TAG', 'yaaw-21');
}

require_once $root . '/core/functions/paapi5/Client.php';
require_once $root . '/core/functions/getAmazonPrice.php';

YaawPaapi5Client::setHttpHandler(static function (string $url, array $headers, string $payload): array {
    if (str_contains($payload, 'BROKENCURL')) {
        return ['body' => '', 'http_code' => 0, 'curl_error' => 'timeout'];
    }
    if (str_contains($payload, 'APIERROR1')) {
        return [
            'body' => json_encode(['Errors' => [['Code' => 'InvalidParameter', 'Message' => 'Bad ASIN']]]),
            'http_code' => 200,
            'curl_error' => null,
        ];
    }
    if (str_contains($payload, 'NOOFFER012')) {
        return [
            'body' => json_encode([
                'ItemsResult' => [
                    'Items' => [[
                        'DetailPageURL' => 'https://www.amazon.de/dp/NOOFFER012',
                        'ItemInfo' => ['Title' => ['DisplayValue' => 'Product']],
                    ]],
                ],
            ]),
            'http_code' => 200,
            'curl_error' => null,
        ];
    }
    return [
        'body' => json_encode([
            'ItemsResult' => [
                'Items' => [[
                    'DetailPageURL' => 'https://www.amazon.de/dp/B079QHMFWC',
                    'ItemInfo' => ['Title' => ['DisplayValue' => 'Mock Product']],
                    'OffersV2' => ['Listings' => [['Price' => ['Money' => ['Amount' => 19.99, 'Currency' => 'EUR']]]]],
                ]],
            ],
        ]),
        'http_code' => 200,
        'curl_error' => null,
    ];
});

$mocked = getAmazonPrice('de', 'B079QHMFWC');
assert_same('19.99', $mocked['price'] ?? '', 'getAmazonPrice mocked success');
assert_true(getAmazonPrice('de', 'BROKENCURL') === false, 'curl error returns false');
assert_true(getAmazonPrice('de', 'APIERROR1X') === false, 'API error JSON returns false');
assert_true(getAmazonPrice('de', 'NOOFFER012') === false, 'missing offer returns false');

require_once $root . '/core/functions/paapi5/Marketplace.php';
$de = yaaw_paapi5_marketplace_for_shop('de');
assert_same('webservices.amazon.de', $de['host'], 'DE host');
assert_same('eu-west-1', $de['aws_region'], 'DE AWS region');

YaawPaapi5Client::setHttpHandler(null);

if ($failures > 0) {
    fwrite(STDERR, "$failures test(s) failed.\n");
    exit(1);
}

echo "OK PA-API 5 tests passed\n";