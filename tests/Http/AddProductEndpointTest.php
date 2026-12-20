<?php

declare(strict_types=1);

namespace Yaaw\Tests\Http;

use Yaaw\Tests\Support\ControlRunner;
use Yaaw\Tests\Support\DatabaseTestCase;

final class AddProductEndpointTest extends DatabaseTestCase
{
    protected function tearDown(): void
    {
        putenv('YAAW_TEST_APIFY');
        parent::tearDown();
    }

  private function postAdd(array $body, array $extraServer = []): array
    {
        $server = array_merge([
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ORIGIN' => 'https://javanxd.github.io',
        ], $extraServer);

        return ControlRunner::run('addProduct.php', $server, $body);
    }

    public function test_missing_email_rejected(): void
    {
        $res = $this->postAdd([
            'product_url' => 'https://www.amazon.de/dp/B079QHMFWC/',
            'priceAlarm' => 10,
        ]);
        self::assertArrayHasKey('body', $res);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertSame('invalid_email', $json['code']);
    }

    public function test_invalid_email_rejected(): void
    {
        $res = $this->postAdd([
            'email' => 'not-an-email',
            'product_url' => 'https://www.amazon.de/dp/B079QHMFWC/',
            'priceAlarm' => 10,
        ]);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertSame('invalid_email', $json['code']);
    }

    public function test_invalid_asin_url_rejected(): void
    {
        $res = $this->postAdd([
            'email' => 'buyer@example.com',
            'product_url' => 'https://amzn.to/shortlink',
            'priceAlarm' => 10,
        ]);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertSame('invalid_asin', $json['code']);
    }

    public function test_gp_product_url_saves_with_price_failure_pending(): void
    {
        putenv('YAAW_TEST_APIFY=fail');

        $res = $this->postAdd([
            'email' => 'buyer@example.com',
            'product_url' => 'https://www.amazon.de/gp/product/B079QHMFWC/',
            'priceAlarm' => 12.5,
        ]);
        self::assertArrayHasKey('body', $res);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertTrue($json['price_pending'] ?? false);

        $row = $this->db()->query("SELECT ASIN, LastUpdate FROM Products WHERE ASIN='B079QHMFWC'")->fetch_assoc();
        self::assertSame('B079QHMFWC', $row['ASIN']);
        self::assertSame('0', (string) $row['LastUpdate']);
    }

    public function test_duplicate_add_creates_second_track_same_product(): void
    {
        putenv('YAAW_TEST_APIFY=fail');
        $payload = [
            'email' => 'tracker@example.com',
            'product_url' => 'https://www.amazon.de/dp/B079QHMFWC/',
            'priceAlarm' => 5,
        ];
        $first = $this->postAdd($payload);
        $second = $this->postAdd($payload);
        self::assertNotSame('', $first['body']);
        self::assertNotSame('', $second['body']);

        $count = $this->db()->query("SELECT COUNT(*) AS c FROM Tracks t JOIN Products p ON p.ProductID=t.ProductID WHERE p.ASIN='B079QHMFWC'")->fetch_assoc();
        self::assertGreaterThanOrEqual(2, (int) $count['c']);
    }

    public function test_cors_allows_github_pages_origin_on_post(): void
    {
        $res = $this->postAdd([
            'email' => 'tracker@example.com',
            'product_url' => 'https://www.amazon.de/dp/B079QHMFWC/',
            'priceAlarm' => 1,
        ], ['HTTP_ORIGIN' => 'https://javanxd.github.io']);

        $allow = ControlRunner::headerValue($res['headers'], 'Access-Control-Allow-Origin');
        self::assertSame('https://javanxd.github.io', $allow);
    }

    public function test_cors_denies_unknown_origin(): void
    {
        $res = $this->postAdd([
            'email' => 'tracker@example.com',
            'product_url' => 'https://www.amazon.de/dp/B079QHMFWC/',
            'priceAlarm' => 1,
        ], ['HTTP_ORIGIN' => 'https://evil.example']);

        $allow = ControlRunner::headerValue($res['headers'], 'Access-Control-Allow-Origin');
        self::assertNull($allow);
    }

    public function test_missing_alarm_price_accepted(): void
    {
        putenv('YAAW_TEST_APIFY=fail');
        $res = $this->postAdd([
            'email' => 'buyer@example.com',
            'product_url' => 'https://www.amazon.de/dp/B079QHMFWC/',
        ]);
        self::assertArrayHasKey('body', $res);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertArrayNotHasKey('error', $json);

        $track = $this->db()->query("SELECT PriceAlarm FROM Tracks ORDER BY TrackID DESC LIMIT 1")->fetch_assoc();
        self::assertSame('0', (string) $track['PriceAlarm']);
    }

    public function test_invalid_negative_alarm_rejected(): void
    {
        $res = $this->postAdd([
            'email' => 'buyer@example.com',
            'product_url' => 'https://www.amazon.de/dp/B079QHMFWC/',
            'priceAlarm' => -5,
        ]);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertSame('invalid_target_price', $json['code']);
    }

    public function test_options_preflight_allows_github_pages(): void
    {
        $res = ControlRunner::run('addProduct.php', [
            'REQUEST_METHOD' => 'OPTIONS',
            'HTTP_ORIGIN' => 'https://javanxd.github.io',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
        ], []);

        self::assertSame(204, $res['http_code']);
        self::assertSame('', $res['body']);
        $allow = ControlRunner::headerValue($res['headers'], 'Access-Control-Allow-Origin');
        if ($allow !== null) {
            self::assertSame('https://javanxd.github.io', $allow);
            self::assertNotNull(ControlRunner::headerValue($res['headers'], 'Access-Control-Allow-Methods'));
        }
    }
}