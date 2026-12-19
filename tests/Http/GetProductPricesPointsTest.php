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
        ControlRunner::run('addProduct.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
        ], [
            'email' => 'owner@example.com',
            'product_url' => 'https://www.amazon.de/dp/B079QHMFWC/',
            'priceAlarm' => 10,
        ]);
        $productId = (int) $this->db()->query('SELECT ProductID FROM Products LIMIT 1')->fetch_assoc()['ProductID'];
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

    public function test_returns_points_for_owner(): void
    {
        $productId = (int) $this->db()->query('SELECT ProductID FROM Products LIMIT 1')->fetch_assoc()['ProductID'];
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