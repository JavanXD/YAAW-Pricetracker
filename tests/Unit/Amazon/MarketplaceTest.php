<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

require_once dirname(__DIR__, 3) . '/core/functions/validation.php';
require_once dirname(__DIR__, 3) . '/core/functions/getAmazonRegion.php';

final class MarketplaceTest extends TestCase
{
    /**
     * @return iterable<string, array{0: string, 1: string, 2: string}>
     */
    public static function marketplaceUrls(): iterable
    {
        yield 'de EUR' => ['https://www.amazon.de/dp/B079QHMFWC/', 'de', 'EUR'];
        yield 'com USD' => ['https://www.amazon.com/dp/B005ZAJTZ2/', 'com', 'USD'];
        yield 'uk GBP' => ['https://www.amazon.co.uk/dp/B00GIYGF12/', 'uk', 'GBP'];
        yield 'jp JPY' => ['https://www.amazon.co.jp/dp/B00YETJZ1U/', 'jp', 'JPY'];
        yield 'fr EUR' => ['https://www.amazon.fr/dp/B079QHMFWC/', 'fr', 'EUR'];
        yield 'au AUD' => ['https://www.amazon.com.au/dp/B079QHMFWC/', 'au', 'AUD'];
    }

    /** @dataProvider marketplaceUrls */
    public function test_validate_url_region_and_currency(string $url, string $region, string $currency): void
    {
        self::assertNotNull(yaaw_validate_amazon_product_url($url));
        self::assertSame($region, getAmazonRegion($url));
        self::assertSame($currency, yaaw_region_default_currency($region));
    }

    public function test_com_au_not_matched_as_com(): void
    {
        $url = 'https://www.amazon.com.au/dp/B079QHMFWC/';
        self::assertSame('au', getAmazonRegion($url));
    }

    public function test_co_uk_tld_mapping(): void
    {
        self::assertSame('co.uk', yaaw_shop_region_to_tld('uk'));
    }
}