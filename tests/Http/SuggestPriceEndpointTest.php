<?php

declare(strict_types=1);

namespace Yaaw\Tests\Http;

use Yaaw\Tests\Support\ControlRunner;
use Yaaw\Tests\Support\DatabaseTestCase;

final class SuggestPriceEndpointTest extends DatabaseTestCase
{
    protected function tearDown(): void
    {
        putenv('YAAW_TEST_APIFY');
        parent::tearDown();
    }

    public function test_returns_cached_price_without_second_apify_call(): void
    {
        putenv('YAAW_TEST_APIFY=success');
        $GLOBALS['YAAW_TEST_APIFY_PRODUCT'] = [
            'code' => 'EUR',
            'price' => '40.00',
            'image' => '',
            'url' => 'https://www.amazon.de/dp/B079QHMFWC/',
            'title' => 'Cached',
        ];

        $server = ['REQUEST_METHOD' => 'POST', 'CONTENT_TYPE' => 'application/json'];
        $body = ['product_url' => 'https://www.amazon.de/dp/B079QHMFWC/'];

        $first = ControlRunner::run('suggestProductPrice.php', $server, $body);
        $json1 = json_decode($first['body'], true, 512, JSON_THROW_ON_ERROR);
        self::assertTrue($json1['ok']);
        self::assertFalse($json1['cached']);

        putenv('YAAW_TEST_APIFY=fail');
        $second = ControlRunner::run('suggestProductPrice.php', $server, $body);
        $json2 = json_decode($second['body'], true, 512, JSON_THROW_ON_ERROR);
        self::assertTrue($json2['ok']);
        self::assertTrue($json2['cached']);
        self::assertArrayNotHasKey('asin', $json2);
        self::assertArrayNotHasKey('region', $json2);
        self::assertArrayNotHasKey('title', $json2);
        self::assertArrayNotHasKey('suggested_alarm', $json2);
    }

    public function test_missing_url_rejected(): void
    {
        $res = ControlRunner::run('suggestProductPrice.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
        ], []);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertFalse($json['ok']);
        self::assertSame('missing_product_url', $json['code']);
    }
}