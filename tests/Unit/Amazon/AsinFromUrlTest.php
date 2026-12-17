<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

require_once dirname(__DIR__, 3) . '/core/functions/getAmazonASIN.php';

final class AsinFromUrlTest extends TestCase
{
    /**
     * @return array<string, array{0: string, 1: string}>
     */
    public static function validUrlProvider(): array
    {
        return [
            'dp path' => ['https://www.amazon.de/dp/B079QHMFWC/', 'B079QHMFWC'],
            'dp with query' => ['https://www.amazon.de/dp/B079QHMFWC/ref=foo?th=1', 'B079QHMFWC'],
            'gp product' => ['https://www.amazon.de/gp/product/B079QHMFWC/', 'B079QHMFWC'],
            'gp aw d' => ['https://www.amazon.de/gp/aw/d/B079QHMFWC/', 'B079QHMFWC'],
            'com tld' => ['https://www.amazon.com/dp/B005ZAJTZ2', 'B005ZAJTZ2'],
        ];
    }

    /**
     * @dataProvider validUrlProvider
     */
    public function test_extracts_asin_from_common_amazon_urls(string $url, string $expectedAsin): void
    {
        $this->assertSame($expectedAsin, getAmazonASIN($url));
    }

    public function test_short_amzn_link_without_asin_returns_false(): void
    {
        $this->assertFalse(getAmazonASIN('https://amzn.to/3xyzAb1'));
    }

    public function test_empty_url_returns_false(): void
    {
        $this->assertFalse(getAmazonASIN(''));
    }
}