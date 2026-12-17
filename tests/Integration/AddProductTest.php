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

    public function test_failed_fetch_does_not_overwrite_existing_product_metadata(): void
    {
        $GLOBALS['YAAW_APIFY_HTTP_HANDLER'] = static function (): array {
            return ['body' => '', 'http_code' => 503, 'curl_error' => null];
        };

        $asin = 'B005ZAJTZ2';
        $db = $this->db();
        // seed.sql already has this ASIN (ProductID 1); give it real metadata first.
        self::assertTrue((bool) $db->query(
            "UPDATE Products SET ProductCode='EUR', ProductTitle='Real Title', ProductUrl='https://www.amazon.de/dp/$asin',
               ProductImage='https://example.com/real.jpg', LastUpdate=1700000000 WHERE ASIN='$asin' AND Region='de'"
        ));
        self::assertSame(1, $db->affected_rows);

        $fetched = getAmazonPrice('de', $asin);
        self::assertFalse($fetched);

        $outcome = yaaw_track_product($db, 2, 'de', $asin, 0.0, $fetched);
        self::assertTrue($outcome['ok']);
        self::assertTrue($outcome['price_pending']);

        $row = $db->query("SELECT ProductTitle, ProductUrl, ProductImage, ProductCode, LastUpdate FROM Products WHERE ASIN='$asin' LIMIT 1")->fetch_assoc();
        self::assertSame('Real Title', $row['ProductTitle']);
        self::assertSame("https://www.amazon.de/dp/$asin", $row['ProductUrl']);
        self::assertSame('https://example.com/real.jpg', $row['ProductImage']);
        self::assertSame('EUR', $row['ProductCode']);
        self::assertSame('1700000000', (string) $row['LastUpdate']);
    }

    public function test_successful_fetch_without_image_keeps_existing_image(): void
    {
        $asin = 'B07FCMBLV6';
        $db = $this->db();
        self::assertTrue((bool) $db->query(
            "INSERT INTO Products (ASIN, Region, ProductCode, ProductTitle, ProductUrl, ProductImage, LastUpdate)
             VALUES ('$asin', 'de', 'EUR', 'Old Title', 'https://www.amazon.de/dp/$asin', 'https://example.com/old.jpg', 1700000000)"
        ));

        $fetched = [
            'code' => 'EUR',
            'price' => '36.98',
            'image' => '',
            'url' => "https://www.amazon.de/dp/$asin",
            'title' => 'New Title',
        ];
        $outcome = yaaw_track_product($db, 3, 'de', $asin, 30.0, $fetched);
        self::assertTrue($outcome['ok']);
        self::assertFalse($outcome['price_pending']);

        $row = $db->query("SELECT ProductTitle, ProductImage, LastUpdate FROM Products WHERE ASIN='$asin' LIMIT 1")->fetch_assoc();
        self::assertSame('New Title', $row['ProductTitle']);
        self::assertSame('https://example.com/old.jpg', $row['ProductImage']);
        self::assertGreaterThan(1700000000, (int) $row['LastUpdate']);
    }
}
