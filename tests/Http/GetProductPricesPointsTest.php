<?php

declare(strict_types=1);

namespace Yaaw\Tests\Http;

use Yaaw\Tests\Support\ControlRunner;
use Yaaw\Tests\Support\DatabaseTestCase;

final class GetProductPricesPointsTest extends DatabaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        putenv('YAAW_TEST_APIFY=fail');
        $add = ControlRunner::run('addProduct.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
        ], [
            'email' => 'owner@example.com',
            'product_url' => 'https://www.amazon.de/dp/B079QHMFWC/',
            'priceAlarm' => 10,
        ]);
        $added = json_decode($add['body'], true);
        self::assertIsArray($added);
        self::assertArrayNotHasKey('error', $added, (string) ($added['error'] ?? $add['body']));

        $productId = $this->productIdForAsin('B079QHMFWC');
        $stmt = $this->db()->prepare('INSERT INTO Prices (ProductID, Price) VALUES (?, ?)');
        $p1 = '19.99';
        $stmt->bind_param('is', $productId, $p1);
        $stmt->execute();
        $p2 = '17.50';
        $stmt->bind_param('is', $productId, $p2);
        $stmt->execute();
        $stmt->close();
    }

    protected function tearDown(): void
    {
        putenv('YAAW_TEST_APIFY');
        parent::tearDown();
    }

    private function productIdForAsin(string $asin): int
    {
        $stmt = $this->db()->prepare('SELECT ProductID FROM Products WHERE ASIN = ? LIMIT 1');
        self::assertNotFalse($stmt);
        $stmt->bind_param('s', $asin);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        self::assertIsArray($row);

        return (int) $row['ProductID'];
    }

    public function test_returns_points_for_owner(): void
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
        self::assertIsArray($json['points'] ?? null);
        self::assertGreaterThanOrEqual(1, count($json['points']));
    }
}