<?php

declare(strict_types=1);

namespace Yaaw\Tests\Http;

use Yaaw\Tests\Support\ControlRunner;
use Yaaw\Tests\Support\DatabaseTestCase;

final class GetProductPricesIdorTest extends DatabaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        putenv('YAAW_TEST_APIFY=fail');
        $this->postAdd('owner@example.com', 'https://www.amazon.de/dp/B079QHMFWC/', 12);
        $this->postAdd('other@example.com', 'https://www.amazon.de/gp/product/B005ZAJTZ2/', 8);
    }

    protected function tearDown(): void
    {
        putenv('YAAW_TEST_APIFY');
        parent::tearDown();
    }

    private function postAdd(string $email, string $url, float $alarm): void
    {
        ControlRunner::run('addProduct.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
        ], [
            'email' => $email,
            'product_url' => $url,
            'priceAlarm' => $alarm,
        ]);
    }

    private function productIdForAsin(string $asin): int
    {
        $row = $this->db()->query("SELECT ProductID FROM Products WHERE ASIN='$asin'")->fetch_assoc();
        self::assertNotFalse($row);

        return (int) $row['ProductID'];
    }

    public function test_denies_price_history_without_active_track_for_email(): void
    {
        $foreignProductId = $this->productIdForAsin('B079QHMFWC');

        $res = ControlRunner::run('getProductPrices.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
        ], [
            'email' => 'other@example.com',
            'ProductID' => $foreignProductId,
        ]);

        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertSame('forbidden', $json['code']);
        self::assertSame('Keine Berechtigung für diese Anfrage.', $json['error']);
    }

    public function test_allows_price_history_for_owning_email(): void
    {
        $productId = $this->productIdForAsin('B079QHMFWC');

        $res = ControlRunner::run('getProductPrices.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
        ], [
            'email' => 'owner@example.com',
            'ProductID' => $productId,
        ]);

        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertArrayHasKey('cols', $json);
        self::assertArrayHasKey('rows', $json);
    }
}