<?php

declare(strict_types=1);

namespace Yaaw\Tests\Integration;

use Yaaw\Tests\Support\DatabaseTestCase;

require_once dirname(__DIR__, 2) . '/core/functions/productTrack.php';
require_once dirname(__DIR__, 2) . '/core/functions/getAmazonPrice.php';

final class AddProductTest extends DatabaseTestCase
{
    protected function tearDown(): void
    {
        $GLOBALS['YAAW_APIFY_HTTP_HANDLER'] = null;
        parent::tearDown();
    }

    public function test_invalid_asin_returns_input_error(): void
    {
        $outcome = yaaw_track_product(
            $this->db(),
            1,
            'de',
            'not-an-asin',
            9.99,
            false
        );

        self::assertFalse($outcome['ok']);
        self::assertSame('invalid_asin', $outcome['code']);
        self::assertStringContainsString('Ungültige', $outcome['error']);
    }

    public function test_valid_asin_saves_when_price_source_fails(): void
    {
        $GLOBALS['YAAW_APIFY_HTTP_HANDLER'] = static function (): array {
            return ['body' => '', 'http_code' => 503, 'curl_error' => null];
        };

        $asin = 'B079QHMFWC';
        $fetched = getAmazonPrice('de', $asin);
        self::assertFalse($fetched);

        $outcome = yaaw_track_product($this->db(), 1, 'de', $asin, 19.99, $fetched);
        self::assertTrue($outcome['ok']);
        self::assertTrue($outcome['price_pending']);

        $res = $this->db()->query("SELECT ProductID, ASIN, LastUpdate, ProductTitle FROM Products WHERE ASIN='$asin' LIMIT 1");
        self::assertNotFalse($res);
        $row = $res->fetch_assoc();
        self::assertSame($asin, $row['ASIN']);
        self::assertSame('0', (string) $row['LastUpdate']);

        $pid = (int) $row['ProductID'];
        $prices = $this->db()->query("SELECT COUNT(*) AS c FROM Prices WHERE ProductID=$pid")->fetch_assoc();
        self::assertSame('0', (string) $prices['c']);

        $tracks = $this->db()->query("SELECT PriceStarted FROM Tracks WHERE ProductID=$pid LIMIT 1")->fetch_assoc();
        self::assertSame('0', (string) $tracks['PriceStarted']);
    }

    public function test_valid_asin_saves_with_mocked_apify_price(): void
    {
        $asin = 'B079QHMFWC';
        $GLOBALS['YAAW_APIFY_HTTP_HANDLER'] = static function (string $url, array $headers, string $body) use ($asin): array {
            $payload = json_encode([
                [
                    'search_source' => "https://www.amazon.de/dp/$asin",
                    'title' => 'Test Product',
                    'product_url' => "https://www.amazon.de/dp/$asin",
                    'price_value' => 29.99,
                    'currency' => 'EUR',
                    'images' => ['https://example.com/img.jpg'],
                ],
            ], JSON_THROW_ON_ERROR);

            return ['body' => $payload, 'http_code' => 200, 'curl_error' => null];
        };

        $fetched = getAmazonPrice('de', $asin);
        self::assertIsArray($fetched);
        self::assertSame('29.99', $fetched['price']);

        $outcome = yaaw_track_product($this->db(), 1, 'de', $asin, 25.0, $fetched);
        self::assertTrue($outcome['ok']);
        self::assertFalse($outcome['price_pending']);

        $res = $this->db()->query("SELECT ProductID, LastUpdate FROM Products WHERE ASIN='$asin' LIMIT 1");
        $row = $res->fetch_assoc();
        $pid = (int) $row['ProductID'];
        self::assertGreaterThan(0, (int) $row['LastUpdate']);

        $prices = $this->db()->query("SELECT Price FROM Prices WHERE ProductID=$pid ORDER BY PriceID DESC LIMIT 1")->fetch_assoc();
        self::assertSame('29.99', $prices['Price']);
    }
}