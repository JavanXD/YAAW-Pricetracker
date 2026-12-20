<?php

declare(strict_types=1);

namespace Yaaw\Tests\Unit\Amazon;

use PHPUnit\Framework\TestCase;

final class ShareTextUrlTest extends TestCase
{
    public function test_extracts_url_from_german_share_text(): void
    {
        require_once dirname(__DIR__, 3) . '/core/functions/validation.php';
        $raw = 'Schau dir das an: https://www.amazon.de/dp/B079QHMFWC/ — toll';
        self::assertSame(
            'https://www.amazon.de/dp/B079QHMFWC/',
            yaaw_normalize_user_product_url($raw)
        );
    }

    public function test_validates_extracted_marketplace_url(): void
    {
        require_once dirname(__DIR__, 3) . '/core/functions/validation.php';
        $normalized = yaaw_normalize_user_product_url(
            'Check this out https://www.amazon.de/dp/B079QHMFWC/'
        );
        $validated = yaaw_validate_amazon_product_url($normalized);
        self::assertNotNull($validated);
        self::assertStringContainsString('amazon.de/dp/B079QHMFWC', $validated);
    }
}