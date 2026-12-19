<?php

declare(strict_types=1);

namespace Yaaw\Tests\Http;

use Yaaw\Tests\Support\ControlRunner;
use Yaaw\Tests\Support\DatabaseTestCase;

final class SsrfAddProductTest extends DatabaseTestCase
{
    private function postAdd(array $body): array
    {
        return ControlRunner::run('addProduct.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ORIGIN' => 'https://javanxd.github.io',
        ], $body);
    }

    public function test_metadata_url_rejected_as_invalid_asin(): void
    {
        $res = $this->postAdd([
            'email' => 'buyer@example.com',
            'product_url' => 'https://169.254.169.254/latest/meta-data/',
            'priceAlarm' => 10,
        ]);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertSame('invalid_asin', $json['code']);
    }

    public function test_non_post_method_rejected(): void
    {
        $res = ControlRunner::run('addProduct.php', [
            'REQUEST_METHOD' => 'GET',
            'CONTENT_TYPE' => 'application/json',
        ], [
            'email' => 'buyer@example.com',
            'product_url' => 'https://www.amazon.de/dp/B079QHMFWC/',
        ]);
        self::assertSame(405, $res['http_code']);
        $json = json_decode($res['body'], true);
        self::assertSame('method_not_allowed', $json['code']);
    }
}